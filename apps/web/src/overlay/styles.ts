export const overlayCss = `
:host { all: initial; color-scheme: light; }
*, *::before, *::after { box-sizing: border-box; }
button, input, textarea { font: inherit; }
button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 3px solid #6750a4; outline-offset: 2px; }
.clippy-overlay { position: fixed; z-index: 2147483000; width: min(390px, calc(100vw - 24px)); color: #202124; font: 14px/1.45 Inter, ui-sans-serif, system-ui, sans-serif; filter: drop-shadow(0 16px 34px rgba(33,30,24,.25)); }
.clippy-toolbar { min-height: 72px; display: grid; grid-template-columns: 72px 1fr 42px; align-items: center; gap: 8px; padding: 8px; border: 1px solid #c9bea8; border-radius: 22px 22px 0 0; background: #fffdf7; }
.clippy-overlay.is-collapsed { width: 130px; }
.clippy-overlay.is-collapsed .clippy-toolbar { grid-template-columns: 72px 42px; border-radius: 40px; }
.clippy-overlay.is-collapsed .clippy-toolbar > div { display: none; }
.clippy-state-label { display: block; color: #6f6555; text-transform: capitalize; font-size: 12px; }
.clippy-drag-handle, .clippy-collapse { border: 0; background: transparent; color: inherit; cursor: pointer; min-width: 40px; min-height: 40px; }
.clippy-drag-handle { touch-action: none; padding: 0; }
.clippy-collapse { border-radius: 50%; background: #efe8d8; font-size: 24px; }
.clippy-panel { max-height: min(680px, calc(100vh - 110px)); overflow: auto; border: 1px solid #c9bea8; border-top: 0; border-radius: 0 0 22px 22px; background: #fffdf7; }
.clippy-character { width: 68px; height: 68px; overflow: visible; }
.clippy-wire { fill: none; stroke: #6c737f; stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }
.clippy-shadow { fill: none; stroke: rgba(0,0,0,.13); stroke-width: 5; stroke-linecap: round; }
.clippy-face { fill: #fff; stroke: #30343b; stroke-width: 2; }
.clippy-face circle { fill: #30343b; stroke: none; }
.clippy-brow, .clippy-mouth { fill: none; stroke: #30343b; stroke-width: 2.4; stroke-linecap: round; }
.clippy-wave { fill: none; stroke: #6750a4; stroke-width: 3; stroke-linecap: round; animation: clippy-pulse 1s ease-in-out infinite; }
.clippy-dots { fill: #6750a4; animation: clippy-bob 1.1s ease-in-out infinite; }
.clippy-character--talking .clippy-mouth { animation: clippy-talk .45s ease-in-out infinite alternate; }
.clippy-character--idle .clippy-eye { transform-origin: center; animation: clippy-blink 5s infinite; }
@keyframes clippy-blink { 0%, 46%, 50%, 100% { transform: scaleY(1); } 48% { transform: scaleY(.08); } }
@keyframes clippy-talk { to { transform: scaleY(.55); transform-origin: 63px 67px; } }
@keyframes clippy-pulse { 50% { opacity: .35; } }
@keyframes clippy-bob { 50% { transform: translateY(-3px); } }
.capture-summary { display: grid; gap: 6px; margin: 14px 14px 6px; padding: 12px; border-radius: 14px; background: #f1eadb; }
.capture-summary q { max-height: 64px; overflow: hidden; color: #413a31; }
.capture-summary small { color: #716655; }
.generation-status { margin: 8px 16px; color: #6750a4; font-size: 12px; font-weight: 700; text-transform: capitalize; }
.chat-panel { padding: 0 14px 14px; }
.chat-actions { display: flex; justify-content: space-between; align-items: center; color: #716655; font-size: 12px; }
.chat-actions button { min-height: 40px; border: 0; background: transparent; color: #4f3f84; cursor: pointer; }
.chat-transcript { display: grid; gap: 10px; max-height: 300px; margin: 8px 0 14px; padding: 0; overflow: auto; list-style: none; }
.chat-message { width: 88%; padding: 10px 12px; border-radius: 14px; background: #efe8d8; }
.chat-message--user { justify-self: end; background: #6750a4; color: #fff; }
.chat-message--system { width: 100%; background: #f7f3e9; color: #5e5548; }
.chat-message[data-status="error"] { border: 2px solid #a13939; }
.message-speaker { display: block; margin-bottom: 3px; font-size: 11px; font-weight: 800; letter-spacing: .05em; text-transform: uppercase; }
.chat-message p { margin: 0; white-space: pre-wrap; }
.lesson-card h3 { margin: 4px 0; }
.lesson-mode-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 10px 0; }
.lesson-mode-tabs button, .chat-composer button, .chat-message button { min-height: 40px; border: 1px solid #8c7db8; border-radius: 10px; background: #fff; color: #3e3267; cursor: pointer; }
.lesson-mode-tabs button[aria-pressed="true"] { background: #3e3267; color: #fff; font-weight: 800; }
.renderer-placeholder { min-height: 86px; display: grid; place-items: center; padding: 12px; border: 2px dashed #b7aa91; border-radius: 12px; background: #fffdf7; text-align: center; }
.chat-composer label { display: block; margin-bottom: 5px; font-weight: 750; }
.composer-row { display: grid; grid-template-columns: 1fr auto auto; gap: 6px; align-items: end; }
.composer-row textarea { width: 100%; resize: vertical; min-height: 58px; padding: 9px; border: 1px solid #b7aa91; border-radius: 10px; }
.composer-row > button { padding: 0 12px; background: #6750a4; color: #fff; }
.voice-control { position: relative; }
.mic-button { width: 44px; height: 44px; border: 0 !important; border-radius: 50% !important; background: #efe8d8 !important; color: #6750a4 !important; }
.mic-button.is-listening { background: #9e3030 !important; color: #fff !important; }
.listening-label, .voice-error { display: block; position: absolute; right: 0; bottom: 48px; width: 220px; padding: 8px; border-radius: 8px; background: #292620; color: #fff; font-size: 12px; }
.cancel-response { width: 100%; margin-top: 6px; }
.reduce-motion * { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; scroll-behavior: auto !important; } }
`;
