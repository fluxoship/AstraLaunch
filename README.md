# ZyrLaunch

Browser games and utilities in one portal. React + Vite, Firebase (Auth + Firestore), deployed on Cloudflare Pages.

- Guests play immediately. Progress, playtime and saves live in `localStorage`.
- Sign up and sign in with just a **username and password** (Google is optional). No email field and no verification. Usernames are mapped to a synthetic address (`username@zyrlaunch.local`) for Firebase Auth, and `usernames/{lowercase}` keeps them unique. Guest progress is merged into Cloud Firestore on sign-in.
- Games: Minecraft (voxel sandbox with a version chooser), Zyr Strike (3D shooter), Neon Snake, Memory Match, Reflex Test. Utilities: Focus Timer, Calculator.
- Flow: Hub card, then a details page (`#/game/:id`) with artwork, controls, your stats and a neon green Launch button, then the game (`#/play/:id`).
- Playtime, cloud saves, per-game and overall leaderboards, friend requests, global and private chat.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in your Firebase web app values
npm run dev
```

Without valid `VITE_FIREBASE_*` values the app still runs in guest mode and shows a configuration banner.

## Firebase setup

1. Create a project, add a **Web app**, and copy its config into `.env.local`.
2. **Authentication > Sign-in method**: enable **Email/Password** (it powers username sign-in; users never see an email) and, optionally, **Google**.
3. **Authentication > Settings > Authorized domains**: add `zyrlaunch.pages.dev` (and `localhost` for dev).
4. **Firestore Database**: create a database, then paste `firestore.rules` into the **Rules** tab and publish.
   No composite indexes are required.

Web API keys are identifiers, not secrets. Access control is enforced by the Firestore rules.

## Deploy on Cloudflare Pages

1. Push this repo to `main` on `fluxoship/ZyrLaunch`.
2. Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git.
3. Build command `npm run build`, output directory `dist`.
4. Add the `VITE_FIREBASE_*` variables (and `NODE_VERSION=20`) under Settings > Environment variables, for Production and Preview.
   Vite inlines them at build time, so redeploy after changing them.

Routing uses the URL hash (`#/play/neon-snake`), so no redirect rules are needed.

## Data model

| Path | Purpose |
| --- | --- |
| `usernames/{lowercase}` | `{ uid }` uniqueness registry |
| `users/{uid}` | public profile: `username`, `totalPlaytime`, `totalScore` |
| `users/{uid}/private/progress` | `playtime`, `saves`, `best` maps |
| `leaderboards/{gameId}/scores/{uid}` | best score per player |
| `friendships/{uidA_uidB}` | pair doc: `members`, `from`, `to`, `status` |
| `chats/global/messages`, `chats/{friendshipId}/messages` | chat messages |

## Adding a game

Create `src/games/MyGame.jsx` (default export taking `{ api }` with `loadSave`, `saveGame`, `submitScore`, `getBest`), then register it in `src/games/index.js`. Scores are higher-is-better integers.

## Minecraft versions

Chosen on the details page or from the in-game pause menu (stored on the device). Classic 0.30: creative, instant break, flight. Alpha 1.1.2: neon-green grass and fog, timed breaking. Beta 1.7.3: classic palette, no sprint. Release 1.8.9: sprint, sword with block-hit, PvP training bots. Release 1.21: expanded palette, day and night lighting. The world is a seeded terrain plus your edits, saved through `api.saveGame` (capped at 8000 edited blocks so the progress document stays small). All textures are generated in code; no Mojang assets are used.

## Notes

- There is no password reset: accounts have no email. Google sign-in is the recovery-friendly option.

- Leaderboard scores are submitted by the client. For competitive integrity you would validate them server-side (Cloud Functions).
- Usernames are permanent once claimed.
- Zyr Strike needs a mouse and keyboard.
