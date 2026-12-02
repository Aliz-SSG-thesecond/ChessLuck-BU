# ChessLuck

ChessLuck is a multiplayer chess-inspired web app with an experimental twist: players do not always have the same luck. Inspired by a friend’s idea that traditional chess gives both sides equal chance, this project explores a version of chess where each side can have different probabilities, chance, and advantages—more like a real-world fight.

## Overview

- **Frontend**: built using AI-assisted design and implementation.
- **Backend**: implemented manually using Node.js, Express, MongoDB, and authentication.
- **Realtime**: uses WebSockets for live game interaction and chat.
- **Game logic**: powered by `chess.js` and `chessboard.js`.

## Key Features

- User registration, login, and session management
- Web-based chess gameplay with live multiplayer support
- Chatroom and friend management features
- Deck/selection logic for varied gameplay chances
- AI support used in the frontend development process

## Tech Stack

- Node.js
- Express
- MongoDB / Mongoose
- Passport.js (local authentication)
- Socket.IO
- EJS templates
- `chess.js` and `chessboard.js`
- `dotenv`, `connect-mongo` (Mongo-backed sessions)

## Repository Structure

- `app.js` / `server.js` - main application and server startup
- `src/` - backend source code
  - `config/` - app configuration
  - `controllers/` - request handlers
  - `middlewares/` - authentication and validation
  - `models/` - Mongoose schemas and game models
  - `routes/` - Express routing
  - `services/` - business logic utilities
  - `utils/` - helper modules
- `public/` - static assets
  - `js/` - frontend scripts including chess UI logic
- `src/views/` - EJS server-rendered pages

## Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/Aliz-SSG-thesecond/ChessLuck-BU.git
   cd Chessluck
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file with your environment settings (MongoDB URI, session secret, email settings, etc.).
4. Start the app in development:
   ```bash
   npm run dev
   ```
5. Or start normally:
   ```bash
   npm start
   ```

## Environment Variables

Create a `.env` file in the project root and add the values your app needs, for example:

```bash
PORT=5000
DATABASE_LOCAL=mongodb://localhost:27017/chessluck
SESSION_SECRET=your_session_secret
# Set to true only when serving over HTTPS
SESSION_COOKIE_SECURE=false
Gmail_Email=your_email@example.com
Gmail_Password=your_email_app_password
```

Notes:

- `SESSION_SECRET` and `DATABASE_LOCAL` are required at startup.
- Email verification is enforced at login. Signing up sends a verification link;
  unverified accounts cannot log in until they visit `/auth/verify/<token>`.
  If email is not configured, use the resend form (`POST /auth/verify/resend`).
- Sessions are stored in MongoDB via `connect-mongo` (shared with Socket.IO).
- All state-changing form posts require the `_csrf` token rendered by the views.
- The browser loads a custom chess rules engine (`public/js/chess.js`), while the
  server validates moves with the npm `chess.js` package. The two are kept in
  sync through server-authoritative moves; this duplication is intentional for now.

## Tests

Run the unit tests (no database required):

```bash
npm test
```

## Contributing

If you want to help improve ChessLuck, feel free to add issues or send a pull request. The project is in early development, so changes to game balance, socket handling, and UI are especially welcome.

## Notes

- The current version is a work in progress.
- Backend and game logic are hand-coded; WebSocket code was initially assisted by AI but will be improved with deeper manual implementation later.
- The idea is intentionally experimental: chess with uneven luck and advantage, rather than the equal-opportunity style of classic chess.

## Future Improvements

- Strengthen WebSocket stability and connection handling
- Add clearer rules for luck/advantage effects
- Improve UI/UX and game feedback
- Implement more robust testing and validation
- Expand matchmaking and friend gameplay support

## Author

Created by **Aliz-SSG-thesecond**.

> ChessLuck is built to experiment with fairness, chance, and game design in a familiar chess format.
