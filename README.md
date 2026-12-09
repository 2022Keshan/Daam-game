# Sri Lankan Dam

A mobile Sri Lankan Dam (Daam) checkers game built with Expo and React Native. Play locally with two players taking turns on one device.

## Run in Expo Go (Android or iOS)

1. Install [Node.js](https://nodejs.org/) and the Expo Go app on your phone.
2. Clone this repository and install dependencies:

   ```bash
   git clone https://github.com/2022Keshan/Daam-game.git
   cd Daam-game
   npm install
   ```

3. Start the development server:

   ```bash
   npx expo start
   ```

4. Scan the QR code shown in the terminal/browser with Expo Go. On iOS, scan it with the Camera app and open the link in Expo Go. Your phone and computer should be on the same Wi-Fi network. If the connection cannot reach your local network, run `npx expo start --tunnel` instead.

## Rules implemented

- 12 × 12 board with 30 pieces per player, set up across each player's first five rows on dark squares.
- Regular pieces move diagonally forward and capture an adjacent opponent by jumping to the empty square behind it.
- Reaching the opposite back row promotes a piece to Dama.
- Dama is a flying king: it moves any distance diagonally and can capture the first opposing piece along a diagonal, landing on any empty square beyond it.
- Captures are optional. Each turn is one move or capture.
- The game ends when the opponent has no pieces or no legal moves.

This is a local pass-and-play game; online multiplayer is not included.
