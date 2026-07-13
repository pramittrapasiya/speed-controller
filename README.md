# YouTube Speed Master

A production-ready Chrome Extension for precise playback speed control on **YouTube videos**, **YouTube Shorts**, and **Instagram Reels**. Built with Manifest V3, vanilla JavaScript, HTML, CSS, and Chrome Extension APIs only — no frameworks, no dependencies.

---

## Features

- ✅ Works on `https://*.youtube.com/*` and `https://*.instagram.com/*`
- ✅ **15 preset speeds** via popup: `0.25x`, `0.5x`, `0.75x`, `1x`, `1.25x`, `1.5x`, `1.75x`, `2x`, `2.5x`, `3x`, `4x`, `5x`, `8x`, `10x`, `16x`
- ✅ **Custom speed input** — enter any value from `0.1x` up to your configured maximum
- ✅ **Keyboard shortcuts** — increase, decrease, or reset speed without touching the mouse
- ✅ **Floating toast overlay** — shows current speed on screen whenever it changes
- ✅ **Auto restore** — remembers and restores your last speed after page refresh or SPA navigation
- ✅ **Mouse wheel control** — hold `Shift` and scroll over the video to adjust speed
- ✅ **Middle-click toggle** — middle-click the video to switch between `1x` and your previous speed
- ✅ **Double-click overlay to reset** — double-click the floating toast to snap back to `1x`
- ✅ **Multi-tab support** — speed state stored centrally in `chrome.storage.local` and applied per tab
- ✅ **SPA navigation support** — detects YouTube and Instagram route changes and re-applies speed automatically
- ✅ **Smart video detection** — picks the most visible, playing video on the page with a bounded retry loop
- ✅ **Options page** — configure defaults, max speed, step size, and toggle features without touching code

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Alt + ]` | Increase speed by the configured step (default `0.25x`) |
| `Alt + [` | Decrease speed by the configured step (default `0.25x`) |
| `Alt + 0` | Reset speed to `1x` |
| `Alt + Shift + ]` | Increase speed by `1x` |
| `Alt + Shift + [` | Decrease speed by `1x` |

> Shortcuts fire only on supported pages and are ignored when focus is inside an input, textarea, select, or contenteditable element. They can be disabled from the Options page.

---

## Bonus Controls

| Control | Action |
| --- | --- |
| `Shift` + mouse wheel over video | Adjust speed up or down by the configured step |
| Middle-click the video | Toggle between `1x` and the previous speed |
| Double-click the floating overlay | Reset speed to `1x` |

---

## Installation

1. Download or clone this repository.
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked**.
5. Select the `speed-controller` folder.
6. Open YouTube, YouTube Shorts, or Instagram Reels and use the popup or keyboard shortcuts.

---

## Options Page

Open the Options page via the **Options** button at the bottom of the popup.

| Setting | Description | Default |
| --- | --- | --- |
| Default playback speed | Speed applied when defaults are restored | `1x` |
| Maximum allowed speed | Upper limit enforced by popup, shortcuts, and input | `16x` |
| Step increment | Amount added or removed by shortcuts and scroll wheel | `0.25x` |
| Keyboard shortcuts | Enable or disable all keyboard shortcuts | On |
| Floating overlay | Enable or disable the on-screen speed toast | On |
| Auto restore speed | Re-apply last speed after refresh or navigation | On |

---

## Folder Structure

```text
speed-controller/
  manifest.json       — Extension manifest (Manifest V3)
  background.js       — Service worker: sets missing defaults on install
  content.js          — Core logic: video detection, speed control, events, overlay
  popup.html          — Popup UI markup
  popup.css           — Popup UI styles
  popup.js            — Popup logic: presets, custom input, status display
  options.html        — Options page markup
  options.css         — Options page styles
  options.js          — Options logic: read/write settings via chrome.storage.local
  icons/
    icon16.png
    icon32.png
    icon48.png
    icon128.png
  README.md
```

---

## Storage

All preferences and playback state are stored in `chrome.storage.local`.

| Key | Type | Description |
| --- | --- | --- |
| `defaultSpeed` | number | Speed used when defaults are restored |
| `maxSpeed` | number | Highest speed allowed across all controls |
| `stepIncrement` | number | Increment used by shortcuts and scroll wheel |
| `keyboardShortcutsEnabled` | boolean | Toggles keyboard shortcut handling |
| `floatingOverlayEnabled` | boolean | Toggles the floating speed toast |
| `autoRestoreEnabled` | boolean | Toggles automatic speed restore on navigation |
| `lastSpeed` | number | Most recently set playback speed |
| `previousSpeed` | number | Speed before the last change; used for middle-click toggling |

---

## How It Works

### `background.js`
A Manifest V3 service worker that runs once on install. It checks `chrome.storage.local` for missing settings and writes only the missing keys with their defaults, so existing user preferences are never overwritten.

### `content.js`
The core of the extension. It runs on every supported YouTube and Instagram page and:
- Injects a fixed-position floating toast overlay (via an inline `<style>`) to display speed changes.
- Scans the page for `<video>` elements and picks the best one using a visibility scoring algorithm (visible area ratio + playing bonus + source bonus).
- Applies the stored speed immediately, then retries with a bounded `setInterval` loop (up to 60 attempts × 250 ms = 15 s) if no video is found yet.
- Listens for YouTube's `yt-navigate-finish` event, `popstate`, patches to `history.pushState`/`replaceState`, and a 1-second poll to re-apply speed after SPA route changes.
- Handles `keydown`, `wheel`, and `mousedown` events for interactive speed control.
- Reacts to `chrome.storage.onChanged` so Options page changes take effect immediately without a page reload.
- Responds to popup messages: `GET_STATUS`, `SET_SPEED`, and `RESET_SPEED`.

### `popup.js`
Queries the active tab, verifies it matches a supported site pattern, and communicates with `content.js` via `chrome.tabs.sendMessage`. Renders 15 preset speed buttons dynamically, accepts custom speed input, and falls back gracefully to stored values when no video is available.

### `options.js`
Reads current settings from `chrome.storage.local` into the form on load, validates and clamps values on save, and writes them back. The content script picks up changes via `chrome.storage.onChanged` with no page reload needed.

---

## Tech Stack

- **Manifest V3** Chrome Extension APIs
- **Vanilla JavaScript** (ES2020+, IIFE in content script for isolation)
- **HTML5** + **CSS3**
- **`chrome.storage.local`** for persistence
- **`chrome.tabs`**, **`chrome.runtime`**, **`chrome.scripting`** APIs
- No build step · No bundler · No external dependencies

---

## Future Improvements

- Add per-channel speed profiles.
- Add optional on-video mini controls.
- Add import and export for settings.
- Add a visual speed history.
- Add optional per-tab speed instead of shared global last speed.
- Add support for more video platforms.
