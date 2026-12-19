# Architecture Guidelines

## Modules

> Note: `src/` is the TypeScript source compiled to `dist/` for `index.html`. This list uses the
> legacy root filenames; the actual modules are `src/app.ts` and `src/lib/*.ts`. The root
> `app.js`, `lib/`, and `assets/` are the legacy vanilla-JS runtime used by e2e.

- `src/app.ts` — wires all modules together, DOM element cache, init, event handlers, exports for testing
- `constants.js` — shared enums (`COLOR`, `TURN`, `CHESS_MSG`, `INPUT_EVENT_TYPE`, `MARKER_TYPE`, `MARKER_COLOR`, `CHESS_VARIANTS`) and helpers (`normalizeColor`, `colorFromTurn`, `turnFromColor`, `resultForWinner`)
- `game-state.js` — wraps `chess.js` `Chess` class; manages FEN/PGN, turn, game over, clock time, move sequence
- `board-ui.js` — cm-chessboard initialization, move input handling, markers/highlights, last move, check highlight
- `network.js` — Free4Talk protocol: send/receive chess messages (MOVE, GAME_STATE, GAME_OVER, DRAW_OFFER, RESIGN, NEW_GAME, CLOCK_STATE, SYNC_REQUEST/RESPONSE, CHAT, ACK), sequence tracking, clock sync
- `chat.js` — ChatManager: input/send/display chat messages
- `move-list.js` — MoveListManager: render move list, navigate to move index, show/hide panel
- `clock.js` — Clock: countdown, increment, pause/resume, tick, time loss; `formatTime`, `parseTimeControl` helpers
- `sound.js` — SoundManager singleton: move/capture/check/game-over sounds, mute toggle
- `assets/free4talk-client.js` — Free4TalkClient: postMessage wrapper, ME/PARTICIPANT_LIST/DISPLAY_MODE/READY/MESSAGE events, broadcast, sendMessage, createProfileIframe

## Roles & Colors

- OWNER → White, GUEST → Black
- Owner is the authoritative game state source
- Color assigned via `Free4TalkClient.ROLE.OWNER`/`GUEST`

## Message Protocol (via postMessage)

- `READY` App → Free4Talk
- `ME` Free4Talk → App (user id, role)
- `PARTICIPANT_LIST` Free4Talk → App
- `DISPLAY_MODE` Free4Talk → App (NORMAL/MINIMIZED)
- `MESSAGE` both directions (chess game data)

## Chess Message Types

GAME_STATE, MOVE, GAME_OVER, DRAW_OFFER, DRAW_RESPONSE, RESIGN, SYNC_REQUEST, SYNC_RESPONSE, ACK, CHAT, CLOCK_STATE, NEW_GAME

## Free4Talk Integration

- App loads inside an iframe on free4talk.com
- Communicates with parent via `window.postMessage`
- Dev origin: `http://localhost:6969`; production origin: `https://www.free4talk.com`
- Call `Free4TalkClient.sendReady()` after setup
- Subscribe with `Free4TalkClient.on('event', cb)`
- Broadcast chess messages with `Free4TalkClient.broadcast(data, { protocol: 'TCP' })`

## DOM

- All UI in `index.html` (no separate CSS file; styles inline in `<style>`)
- Element IDs: `status`, `turn`, `pgn`, `fen`, `drawBtn`, `resignBtn`, `newGameBtn`, `rematchBtn`, `pgnExportBtn`, `chatInput`, `sendChatBtn`, `timeControl`, `chessVariant`, `boardContainer`, `clockWhite`, `clockBlack`, `moveListDiv`, `moveListPanel`, `chatContainer`, `chatMessages`
- `window.navigateToMove` global exposed by `move-list.js` for onclick handlers

## Browser Support

- Chrome/Edge 80+, Firefox 75+, Safari 14+
- Mobile browsers (iOS Safari, Chrome Android)
- Requires ES Modules support

## Publishing

1. Create GitHub repo, push to `main`
2. Enable GitHub Pages (source: main / root)
3. Email free4talk.help@gmail.com with app details
4. App available at `https://<user>.github.io/f4t-chess`

## Libraries

- `chess.js` (CDN) — game logic, move validation, FEN/PGN
- `cm-chessboard` (CDN) — SVG board rendering, move input
- Free4Talk Client (custom) — postMessage wrapper
- Sound effects from `https://cdn.jsdelivr.net/npm/sound-effects@1.0.0/`
