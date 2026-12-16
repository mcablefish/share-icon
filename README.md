# My Music Vault

My Music Vault is a free, browser-based player for the music files you already own. It supports file and folder imports, playlists, favorites, and library backups. **Share app** sends the website link, not the sender's music or playlists.

## Phones, tablets, and computers

Open the same site address in a modern browser. Use **Choose audio files** to import tracks from your device. If your browser doesn't support choosing a folder, the app opens the file picker instead. Playback depends on the browser and audio format; MP3 is a good first choice if a track doesn't play.

Each device and browser has its own library. To move music and playlists, use **Backup library** on the first device, transfer the downloaded JSON file to the other device, then use **Restore** there. This is a manual transfer, not automatic sync.

## Run locally

There are no dependencies or build steps. With Python 3 installed, serve the site from the project root:

```sh
python3 -m http.server 8000 --directory public
```

Open `http://localhost:8000/` and import an audio file. Netlify serves the same `public/` directory in production. The share dialog uses the production URL defined in the page's canonical link.

## Your music stays local

The app uses plain HTML, CSS, JavaScript, browser audio playback, and the original vault's IndexedDB storage. It does not upload files or use an account or server-side database. Each browser profile and site address has its own library. To move an existing library to the website, use **Backup library** in the original vault and **Restore** on the website. Backup files include your music; keep them somewhere safe.
Optimized deploy.
 Public repository deploy.
