# Extension shell requirements

## User stories

1. As a Chrome reader, I can invoke Paper Clippy on arbitrary pages without host styles breaking it.
2. As a reader, I can grant microphone access in a valid extension context and keep provider keys on the server.
3. As a judge, I can load the unpacked extension and point it at a local or deployed backend.

## Acceptance criteria

- Manifest V3 content code mounts the existing web overlay in a Shadow Root.
- An extension-page iframe owns microphone UI where required by Chrome permissions.
- A service worker proxies configured backend requests and contains no provider secrets.
- The options page validates and stores the backend URL.
- Smoke checks cover normal pages, restrictive host CSS, and PDF reading mode.
