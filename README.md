# Free4Talk Chess App

A real-time multiplayer chess game for the Free4Talk External App Store. Test Update

## Structure

```
├── index.html              # Main app entry point (required)
├── icon.png                # 48×48 PNG icon (required)
├── app.js                  # Chess game logic
├── assets/
│   └── free4talk-client.js # Free4Talk communication wrapper
├── package.json
├── README.md
└── docs/
```

## Features

- **Real-time multiplayer** via Free4Talk's `postMessage` protocol
- **Legal move validation** using chess.js
- **Beautiful SVG board** using cm-chessboard (zero dependencies)
- **Game actions**: Resign, Offer Draw, Accept/Decline Draw
- **Automatic state sync** between Owner (White) and Guest (Black)
- **Responsive design** works on mobile and desktop
- **Dark mode support**

## Local Development

```bash
# From project root
npm run dev
# Serves at http://localhost:3456
```

## Testing with Free4Talk Developer Mode

1. Start the dev server: `npm run dev`
2. Open a Free4Talk room (e.g., `https://www.free4talk.com/room/abcde`)
3. Enable Developer Mode by adding `?app-store-dev=true`:
   ```
   https://www.free4talk.com/room/abcde?app-store-dev=true
   ```
4. In the room, open **App Store** → **Add New App**
5. Enter your local URL: `http://localhost:3456`
6. Test with a friend by sharing the room link

## Publishing to Free4Talk App Store

### 1. Create GitHub Repository

```bash
git init
git add .
git commit -m "Initial chess app for Free4Talk"
git branch -M main
git remote add origin https://github.com/aurthoo/f4t-chess.git
git push -u origin main
```

### 2. Enable GitHub Pages

1. Go to `https://github.com/aurthoo/f4t-chess/settings/pages`
2. Source: "Deploy from a branch"
3. Branch: `main` / Folder: `/ (root)`
4. Save

Your app will be available at: `https://aurthoo.github.io/f4t-chess/`

### 3. Submit Publishing Request

Email: `free4talk.help@gmail.com`

Subject: `Request to Publish an External App on Free4Talk`

```
App Name: Chess
App Description: Real-time multiplayer chess with draw offers, resign, and legal move validation.

GitHub Username: aurthoo
GitHub Repository: f4t-chess
App Path: (root)

Contact Email: admin@hasib.dev
```

## Architecture

### Free4Talk Protocol Integration

The app uses `window.postMessage` to communicate with Free4Talk:

| Command            | Direction       | Purpose                         |
| ------------------ | --------------- | ------------------------------- |
| `READY`            | App → Free4Talk | App initialized                 |
| `ME`               | Free4Talk → App | Current user info (id, role)    |
| `PARTICIPANT_LIST` | Free4Talk → App | All participants in session     |
| `DISPLAY_MODE`     | Free4Talk → App | NORMAL or MINIMIZED             |
| `MESSAGE`          | Both            | Chess moves & game events (TCP) |

### Chess Message Types

```typescript
// Sent via Free4Talk MESSAGE (TCP protocol)
{
  type: ("GAME_STATE", fen, turn, pgn);
} // Full state sync
{
  type: ("MOVE", from, to, promotion, san);
} // Move played
{
  type: ("GAME_OVER", result, reason);
} // Game ended
{
  type: "DRAW_OFFER";
} // Request draw
{
  type: ("DRAW_RESPONSE", accept);
} // Accept/decline draw
{
  type: "RESIGN";
} // Resign game
{
  type: "SYNC_REQUEST";
} // Request state
{
  type: ("SYNC_RESPONSE", fen, turn, pgn);
} // State response
```

### Role-Based Color Assignment

- **OWNER** (creates session) → Plays **White**
- **GUEST** (joins session) → Plays **Black**

The Owner is the authoritative game state source and sends initial `GAME_STATE` on `READY`.

## Libraries Used

| Library                                                  | Purpose                              | License |
| -------------------------------------------------------- | ------------------------------------ | ------- |
| [chess.js](https://github.com/jhlywa/chess.js)           | Game logic, move validation, FEN/PGN | MIT     |
| [cm-chessboard](https://github.com/shaack/cm-chessboard) | SVG board rendering, move input      | MIT     |
| Free4Talk Client                                         | Custom postMessage wrapper           | MIT     |

All loaded via CDN (jsDelivr) - no build step required.

## Browser Support

- Chrome/Edge 80+
- Firefox 75+
- Safari 14+
- Mobile browsers (iOS Safari, Chrome Android)

Requires ES Modules support.

## License

MIT
