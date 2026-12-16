const shareDialog = document.querySelector('#share-dialog');
const shareLink = document.querySelector('#share-link');
const shareStatus = document.querySelector('#share-status');
const nativeShare = document.querySelector('#native-share');
const shareButton = document.querySelector('#share-app');
const closeShareButton = document.querySelector('#close-share');
const supportsModal = typeof shareDialog.showModal === 'function';

shareLink.value = document.querySelector('link[rel="canonical"]').href;
nativeShare.hidden = typeof navigator.share !== 'function';

shareButton.addEventListener('click', () => {
  shareStatus.textContent = '';
  if (supportsModal) {
    shareDialog.showModal();
  } else {
    shareDialog.classList.add('share-fallback');
    shareDialog.setAttribute('open', '');
    closeShareButton.focus();
  }
});

function closeShare() {
  if (supportsModal) {
    shareDialog.close();
  } else {
    shareDialog.classList.remove('share-fallback');
    shareDialog.removeAttribute('open');
  }
  shareButton.focus();
}

closeShareButton.addEventListener('click', closeShare);
shareDialog.addEventListener('keydown', event => {
  if (!supportsModal && event.key === 'Escape') closeShare();
});

document.querySelector('#copy-link').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(shareLink.value);
    shareStatus.textContent = 'Link copied.';
  } catch {
    shareLink.focus();
    shareLink.select();
    shareStatus.textContent = 'Automatic copying is unavailable. Copy the selected link manually.';
  }
});

nativeShare.addEventListener('click', async () => {
  shareStatus.textContent = '';
  try {
    await navigator.share({ title: 'My Music Vault', url: shareLink.value });
  } catch (error) {
    if (error.name !== 'AbortError') shareStatus.textContent = 'Sharing is unavailable here. Use Copy link instead.';
  }
});
