# Extension shell design

The extension is a thin adapter around existing Agent 1 modules. The content script creates one host element and closed-over Shadow Root, then mounts the overlay bundle. Message types shared with the service worker are validated before network use. The service worker reads the user-configured backend origin from extension storage. Microphone interaction is delegated to an extension-origin iframe to avoid depending on page-origin permissions.

This design is deferred until the joint integration phase. The Agent 1 pass creates only the package scaffold.
