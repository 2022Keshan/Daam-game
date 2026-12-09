# Sri Lanka Checkers

Expo and React Native pass-and-play implementation of the approved Sri Lanka Checkers rules.

## Run with Expo Go

```sh
npm install
npx expo start
```

Scan the QR code using Expo Go on Android. On iOS, scan it with Camera and open in Expo Go. If local network discovery is blocked, start with `npx expo start --tunnel`.

## Rules engine

The pure TypeScript engine is in `src/core/`. It owns the 12×12 board, coordinate convention, legal moves, compulsory capture and complete capture chains, flying kings, delayed captured-piece removal, promotion, win/draw status, immutable undo, and serialization. `App.js` uses the engine API and includes local two-player play, undo, new game, and capture-chain destination selection.

See `docs/GAME_RULES.md` and `docs/BOARD_COORDINATES.md` for the approved rules and coordinates.

## Checks

`npm run typecheck` and `npm test -- --ci` are configured. See `docs/LOCAL_VALIDATION.md` for the validation commands. Checks were not run as part of this repository update.
