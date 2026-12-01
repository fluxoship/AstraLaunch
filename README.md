# AstraLaunch

Browser games in one portal. React + Vite, Firebase (Auth + Firestore), deployed on Cloudflare Pages.

- Guests play immediately. Progress, playtime and saves live in `localStorage`.
- Sign up and sign in with just a **username and password** (Google is optional). No email field and no verification. Usernames are mapped to a synthetic address (`username@zyrlaunch.local`, a domain kept from the ZyrLaunch days so existing accounts still sign in) for Firebase Auth, and `usernames/{lowercase}` keeps them unique. Guest progress is merged into Cloud Firestore on sign-in.
- Games: Minecraft (Eaglercraft launcher), Astra Strike (3D shooter), Road Escape, Drift Hunters, Slope Rush, Neon Snake, Reflex Test.
- Flow: library card, then a details page (`/game/:id`) with artwork, controls and stats, then the game (`/play/:id`).
- Achievements (`/achievements`) and an Updates log (`/updates`). Achievements are saved to `users/{uid}/private/achievements` for signed-in players and to localStorage for guests.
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
3. **Authentication > Settings > Authorized domains**: add your Pages domain (for example `astralaunch.pages.dev`) (and `localhost` for dev).
4. **Firestore Database**: create a database, then paste `firestore.rules` into the **Rules** tab and publish.
   No composite indexes are required.

Web API keys are identifiers, not secrets. Access control is enforced by the Firestore rules.

## Deploy on Cloudflare Pages

1. Push this repo to `main` on your GitHub repository.
2. Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git.
3. Build command `npm run build`, output directory `dist`.
4. Add the `VITE_FIREBASE_*` variables (and `NODE_VERSION=20`) under Settings > Environment variables, for Production and Preview.
   Vite inlines them at build time, so redeploy after changing them.

Routing uses clean URLs (`/play/neon-snake`) through the History API. Cloudflare Pages serves `index.html` for unknown paths, so no `_redirects` file is needed. Do not add a `public/404.html` (it turns off that fallback) or a catch-all `/* /index.html 200` redirect (it would hide static pages).

### Custom static pages

Put a standalone page at `public/<name>/index.html` and it is served at `/<name>`. Links to it are not intercepted by the app router, and `vite dev` / `vite preview` serve it the same way. Names that match an app route (`game`, `play`, `achievements`, `updates`, `leaderboards`, `friends`, `profile`, `feedback`, `settings`, `hub`) are reserved. Anything else that does not exist shows the Lost in Space page.

Old hash links such as `/#/play/zyr-strike` are converted to `/play/astra-strike` on load.

## Data model

| Path | Purpose |
| --- | --- |
| `usernames/{lowercase}` | `{ uid }` uniqueness registry |
| `users/{uid}` | public profile: `username`, `totalPlaytime`, `totalScore` |
| `users/{uid}/private/progress` | `playtime`, `saves`, `best` maps |
| `users/{uid}/private/achievements` | `unlocked` map (id to time) and event `flags` |
| `leaderboards/{gameId}/scores/{uid}` | best score per player |
| `friendships/{uidA_uidB}` | pair doc: `members`, `from`, `to`, `status` |
| `chats/global/messages`, `chats/{friendshipId}/messages` | chat messages |

## Adding a game

Add cover art at `public/games/<id>.webp` (900x1200) and create `src/games/MyGame.jsx` (default export taking `{ api }` with `loadSave`, `saveGame`, `submitScore`, `getBest`), then register it in `src/games/index.js` with `art: '/games/<id>.webp'`. Achievement goals live in `src/lib/achievements.js`; release notes in `src/lib/changelog.js`. Scores are higher-is-better integers.

## Notes

- There is no password reset: accounts have no email. Google sign-in is the recovery-friendly option.

- Leaderboard scores are submitted by the client. For competitive integrity you would validate them server-side (Cloud Functions).
- Usernames are permanent once claimed.
- Astra Strike needs a mouse and keyboard.
