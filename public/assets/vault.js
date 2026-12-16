let db,
  songs = [],
  lists = [],
  view = 'all',
  current = null,
  queue = [],
  sh = false,
  rep = 0,
  url;
const $ = id => document.getElementById(id);
const audio = $('audio'),
  pick = $('pick'),
  restorePick = $('restorePick');
function req(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function store(storeName, mode = 'readonly') {
  return db.transaction(storeName, mode).objectStore(storeName);
}
function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error || new Error('Browser storage could not save the change.'));
  });
}
async function put(storeName, value) {
  let transaction = db.transaction(storeName, 'readwrite');
  transaction.objectStore(storeName).put(value);
  return transactionDone(transaction);
}
async function del(storeName, id) {
  let transaction = db.transaction(storeName, 'readwrite');
  transaction.objectStore(storeName).delete(id);
  return transactionDone(transaction);
}
function msg(message) {
  $('status').textContent = message;
}
async function load() {
  songs = await req(store('songs').getAll());
  lists = await req(store('lists').getAll());
  render();
}
function button(label, fn) {
  let element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  const actionLabel = {
    '▶': 'Play track',
    '♥': 'Remove from favorites',
    '♡': 'Add to favorites',
    '+': 'Add to playlist',
    '↓': 'Download track',
    '↑': 'Move track up'
  }[label];
  if (actionLabel) element.setAttribute('aria-label', actionLabel);
  element.onclick = async () => {
    try {
      await fn();
    } catch (error) {
      msg(error.message);
    }
  };
  return element;
}
function visible() {
  let matchingSongs = view === 'all' ? songs : view === 'fav' ? songs.filter(song => song.fav) : view === 'recent' ? songs.filter(song => song.last) : (lists.find(playlist => playlist.id === view)?.ids || []).map(id => songs.find(song => song.id === id)).filter(Boolean);
  let query = $('search').value.toLowerCase();
  matchingSongs = matchingSongs.filter(song => (song.title + ' ' + song.artist + ' ' + (song.album || '')).toLowerCase().includes(query));
  let sortKey = $('sort').value;
  return view === 'all' || view === 'fav' ? matchingSongs.sort((left, right) => sortKey === 'added' || sortKey === 'plays' ? (right[sortKey] || 0) - (left[sortKey] || 0) : String(left[sortKey] || '').localeCompare(String(right[sortKey] || ''))) : view === 'recent' ? matchingSongs.sort((left, right) => right.last - left.last) : matchingSongs;
}
function render() {
  let nav = $('nav');
  const navScroll = nav.scrollLeft;
  nav.replaceChildren();
  for (let [id, name] of [['all', 'Music library'], ['fav', 'Favorites'], ['recent', 'Recently played'], ...lists.map(playlist => [playlist.id, playlist.name])]) {
    const entry = button(name, () => {
      view = id;
      render();
    });
    if (view === id) entry.setAttribute('aria-current', 'true');
    nav.append(entry);
  }
  let playlist = lists.find(playlist => playlist.id === view);
  $('heading').textContent = playlist?.name || {
    all: 'Music library',
    fav: 'Favorites',
    recent: 'Recently played'
  }[view];
  if (playlist) {
    nav.append(button('Rename playlist', async () => {
      let playlistName = prompt('Playlist name', playlist.name);
      if (playlistName) {
        playlist.name = playlistName;
        await put('lists', playlist);
        await load();
      }
    }), button('Delete playlist', async () => {
      if (confirm('Delete playlist only?')) {
        await del('lists', playlist.id);
        view = 'all';
        await load();
      }
    }), button('Export M3U', () => download(new Blob(['#EXTM3U\n' + playlist.ids.map(id => songs.find(song => song.id === id)?.filename || '').join('\n')], {
      type: 'text/plain'
    }), playlist.name + '.m3u')));
  }
  nav.scrollLeft = navScroll;
  let shownSongs = visible(),
    out = $('tracks');
  out.replaceChildren();
  const empty = $('emptyState');
  empty.hidden = shownSongs.length > 0;
  empty.textContent = !songs.length ? 'Your vault is empty. Add audio files to start listening.' : $('search').value.trim() ? 'No tracks match your search.' : view === 'fav' ? 'No favorites yet. Use the heart button on a track to save it here.' : view === 'recent' ? 'Tracks you play appear here.' : 'No tracks in this playlist yet.';
  msg(`${shownSongs.length} songs shown · ${songs.length} in library · ${(songs.reduce((totalBytes, song) => totalBytes + song.blob.size, 0) / 1048576).toFixed(1)} MB`);
  for (let song of shownSongs) {
    let row = document.createElement('div');
    row.className = 'track';
    let info = document.createElement('div');
    info.className = 'info';
    let title = document.createElement('strong');
    title.textContent = song.title;
    let sub = document.createElement('div');
    sub.textContent = song.artist + ' · ' + (song.plays || 0) + ' plays';
    info.append(title, sub);
    const actions = document.createElement('div');
    actions.className = 'toolbar track-actions';
    row.append(button('▶', () => {
      queue = shownSongs.map(track => track.id);
      return play(song.id);
    }), info, actions);
    actions.append(button(song.fav ? '♥' : '♡', async () => {
      song.fav = !song.fav;
      await put('songs', song);
      render();
    }), button('+', () => addTo(song)), button('Edit', async () => {
      let newTitle = prompt('Song title', song.title);
      if (newTitle === null) return;
      let ar = prompt('Artist', song.artist);
      if (ar === null) return;
      song.title = newTitle;
      song.artist = ar;
      await put('songs', song);
      render();
    }), button('↓', () => download(song.blob, song.filename)));
    if (playlist) {
      actions.append(button('↑', async () => {
        let index = playlist.ids.indexOf(song.id);
        if (index > 0) {
          [playlist.ids[index - 1], playlist.ids[index]] = [playlist.ids[index], playlist.ids[index - 1]];
          await put('lists', playlist);
          render();
        }
      }), button('Remove', async () => {
        playlist.ids = playlist.ids.filter(id => id !== song.id);
        await put('lists', playlist);
        render();
      }));
    } else actions.append(button('Delete', async () => {
      if (confirm('Permanently delete ' + song.title + '?')) {
        if (current === song.id) {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
          URL.revokeObjectURL(url);
          url = null;
          current = null;
          $('now').textContent = 'Nothing playing';
          $('player-status').textContent = '';
        }
        await del('songs', song.id);
        for (let playlist of lists) {
          playlist.ids = playlist.ids.filter(id => id !== song.id);
          await put('lists', playlist);
        }
        await load();
      }
    }));
    out.append(row);
  }
}
async function newList() {
  let playlistName = prompt('Playlist name');
  if (!playlistName) return;
  let playlist = {
    id: uid(),
    name: playlistName,
    ids: []
  };
  await put('lists', playlist);
  view = playlist.id;
  await load();
}
async function addTo(song) {
  if (!lists.length) {
    await newList();
    if (!lists.length) return;
  }
  let playlistChoice = prompt('Choose playlist number:\n' + lists.map((playlist, index) => `${index + 1}. ${playlist.name}`).join('\n'));
  let playlist = lists[Number(playlistChoice) - 1];
  if (playlist && !playlist.ids.includes(song.id)) {
    playlist.ids.push(song.id);
    await put('lists', playlist);
    render();
  }
}
const audioExt = /\.(mp3|wav|m4a|aac|flac|ogg|opus|webm|aiff|aif|wma|mp4|m4b)$/i;
let importing = false;
function uid() {
  return globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
}
function chooseFolder() {
  if (!('webkitdirectory' in $('folderPick'))) {
    $('progress').textContent = 'Folder selection is unavailable. Choose audio files instead.';
    pick.click();
    return;
  }
  $('folderPick').click();
}
async function importFiles(files) {
  if (importing) return;
  if (!db) {
    msg('Storage is not ready. Open in a supported browser and try again.');
    return;
  }
  importing = true;
  for (const id of ['filesBtn', 'folderBtn']) $(id).disabled = true;
  let count = 0,
    dupes = 0,
    skipped = 0,
    failed = 0;
  const all = Array.from(files);
  const seen = new Set(songs.map(song => song.filename + '|' + song.blob.size));
  try {
    for (let index = 0; index < all.length; index++) {
      let file = all[index];
      $('progress').textContent = `Checking ${index + 1} of ${all.length}: ${file.name}`;
      if (!audioExt.test(file.name) && !file.type.startsWith('audio/')) {
        skipped++;
        continue;
      }
      let key = file.name + '|' + file.size;
      if (seen.has(key)) {
        dupes++;
        continue;
      }
      try {
        let song = {
          id: uid(),
          title: file.name.replace(audioExt, ''),
          artist: 'Unknown artist',
          filename: file.name,
          blob: file,
          added: Date.now(),
          plays: 0
        };
        await put('songs', song);
        songs.push(song);
        seen.add(key);
        count++;
      } catch (error) {
        failed++;
        if (error.name === 'QuotaExceededError') {
          failed += all.length - index - 1;
          break;
        }
      }
    }
    await load();
    $('progress').textContent = `Imported ${count} • Duplicates ${dupes} • Non-audio ${skipped} • Failed or not processed ${failed}.` + (failed ? ' Check available storage or try a regular browser window.' : '');
    navigator.storage?.persist?.().catch(() => {});
  } finally {
    importing = false;
    for (const id of ['filesBtn', 'folderBtn']) $(id).disabled = false;
    pick.value = '';
    $('folderPick').value = '';
  }
}
async function play(id) {
  let song = songs.find(track => track.id === id);
  if (!song) return;
  if (url) URL.revokeObjectURL(url);
  const trackUrl = URL.createObjectURL(song.blob);
  url = trackUrl;
  $('player-status').textContent = '';
  audio.src = trackUrl;
  current = id;
  $('now').textContent = song.title + ' · ' + song.artist;
  try {
    await audio.play();
  } catch (error) {
    if (url === trackUrl) playbackError(error);
    return;
  }
  if (url !== trackUrl) return;
  if ('mediaSession' in navigator && 'MediaMetadata' in window) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title,
      artist: song.artist
    });
  }
  song.plays = (song.plays || 0) + 1;
  song.last = Date.now();
  await put('songs', song);
  render();
}
function playbackError(error) {
  if (error?.name === 'AbortError') return;
  $('player-status').textContent = error?.name === 'NotAllowedError'
    ? 'Tap Play in the audio controls to start listening.'
    : 'This file couldn’t be played in this browser. Try an MP3 or a different copy of the track.';
}
function toggleRepeat() {
  rep = (rep + 1) % 3;
  audio.loop = rep === 2;
  $('repeat').textContent = 'Repeat: ' + ['Off', 'All', 'One'][rep];
}
function step(direction) {
  if (!queue.length) queue = visible().map(song => song.id);
  if (!queue.length) return;
  let currentIndex = queue.indexOf(current);
  let nextIndex = sh ? Math.floor(Math.random() * queue.length) : (currentIndex + direction + queue.length) % queue.length;
  play(queue[nextIndex]).catch(error => msg(error.message));
}
if ('mediaSession' in navigator) {
  for (const [action, handler] of Object.entries({
    play: () => audio.play().catch(playbackError),
    pause: () => audio.pause(),
    nexttrack: () => step(1),
    previoustrack: () => step(-1)
  })) {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch (error) {}
  }
}
audio.onerror = () => playbackError(audio.error);
audio.onplaying = () => { $('player-status').textContent = ''; };
audio.onended = () => {
  if (rep === 1 || sh || queue.indexOf(current) < queue.length - 1) step(1);
};
function download(blob, name) {
  let objectUrl = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = objectUrl;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
}
function base64(blob) {
  return new Promise((resolve, reject) => {
    let reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
async function backup() {
  msg('Preparing backup…');
  let data = [];
  for (let song of songs) data.push({
    ...song,
    blob: await base64(song.blob)
  });
  download(new Blob([JSON.stringify({
    version: 1,
    songs: data,
    lists
  })], {
    type: 'application/json'
  }), 'MusicVault-backup.json');
  msg('Backup prepared. Keep it in a safe location.');
}
restorePick.onchange = async () => {
  const file = restorePick.files[0];
  if (!file) return;
  try {
    let backupData = JSON.parse(await file.text());
    if (backupData.version !== 1 || !Array.isArray(backupData.songs) || !Array.isArray(backupData.lists)) throw Error('Invalid backup');
    if (!confirm('Merge backup into library? Matching IDs will be replaced.')) return;
    for (let song of backupData.songs) {
      if (typeof song.blob !== 'string' || !song.blob.startsWith('data:')) throw Error('Invalid audio data');
      song.blob = await (await fetch(song.blob)).blob();
      await put('songs', song);
    }
    for (let playlist of backupData.lists) await put('lists', playlist);
    await load();
  } catch (error) {
    msg(error.message);
  } finally {
    restorePick.value = '';
  }
};
$('filesBtn').onclick = () => pick.click();
$('folderBtn').onclick = chooseFolder;
$('restoreBtn').onclick = () => restorePick.click();
pick.onchange = () => importFiles(pick.files).catch(error => msg(error.message));
$('folderPick').onchange = () => importFiles($('folderPick').files).catch(error => msg(error.message));
$('drop').ondragover = event => event.preventDefault();
$('drop').ondrop = event => {
  event.preventDefault();
  importFiles(event.dataTransfer.files).catch(error => msg(error.message));
};
$('search').oninput = render;
$('sort').onchange = render;
try {
  const request = indexedDB.open('MattMusicVault', 1);
  request.onupgradeneeded = () => {
    for (let storeName of ['songs', 'lists']) request.result.createObjectStore(storeName, {
      keyPath: 'id'
    });
  };
  request.onsuccess = () => {
    db = request.result;
    load().catch(error => msg(error.message));
  };
  request.onerror = () => msg('Browser storage is unavailable. Try opening the app outside private browsing.');
} catch {
  msg('Browser storage is unavailable. Try opening the app outside private browsing.');
}
