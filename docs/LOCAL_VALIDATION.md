# Local validation

From the repository root, install the declared dependencies with `npm install`, then run:

```sh
npm run typecheck
npm test -- --ci
npx expo-doctor
npx expo export --platform android
```

The repository currently has no ESLint configuration or lint dependency, so `npm run lint` is not configured. Do not claim lint validation until one is added and run. Expo SDK patch-version drift is not a reason to update Expo packages without separate approval. Expo Go testing: start with `npx expo start` and scan the QR code in Expo Go on Android or iOS.
