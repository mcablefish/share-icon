# Project Guide

- My Music Vault is a static, framework-free music player. Netlify publishes `public/` as-is; there is no build command, backend, or package manager.
- `public/index.html` holds the library interface and link metadata. `public/assets/vault.css` styles the desktop and mobile layouts. Use plain HTML, CSS, and JavaScript with no external dependencies.
- `public/assets/vault.js` contains the original v2.1 player and library logic. Keep the `MattMusicVault` IndexedDB store names and version 1 backup format compatible with the original app. The browser stores each copy of the library on its current origin; no music or playlists are sent to Netlify.
- `public/assets/share.js` shares only the canonical production URL. Keep the canonical link in `public/index.html` in sync if the production domain changes.
- The supplied ICO is the favicon. Its largest frame is also used for the in-app mark and Apple touch icon.
