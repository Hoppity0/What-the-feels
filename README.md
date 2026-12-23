<<<<<<< HEAD
# What The Feels

Version 1.0.0. See `CHANGELOG.md`.

A private app for finding the word for what you feel, and talking to yourself about it. iOS, Android and the signed-in web app at wtfeels.com, from one Expo (React Native) codebase, with Supabase for optional encrypted backup and a small relay for the optional AI companion.

## See it running

```bash
npm install
npm run dev           # press w for the browser, or scan the code with Expo Go
```

It works straight away without a server: everything stays on the device. To switch on accounts, backup and the companion, follow `docs/DEPLOY.md`.

Face ID, the app-switcher blur and reminders need a real build rather than Expo Go: `npx eas-cli build --profile development`.

## Where things are

| Path | What it does |
|---|---|
| `src/wheel/feelings.json` | All 147 feelings, their meanings, questions, tappable answers and synonyms. Edit the words here |
| `src/wheel/layout.ts`, `Wheel.tsx` | The wheel's geometry and drawing |
| `src/crypto/vault.ts` | Encryption and the recovery phrase |
| `src/data/core.ts`, `sync.ts` | Entries, notes, account and backup |
| `src/ai/` | Companion client, and the on-device check that shows helplines |
| `src/screens/`, `src/ui/` | Screens and shared components |
| `supabase/` | Database, access rules, AI relay (`functions/companion`), account deletion |
| `site/` | The public pages: privacy policy, terms, help and web account deletion |
| `scripts/build-web.mjs`, `vercel.json` | Builds and configures the website |
| `src/ui/Logo.tsx`, `assets/` | The logo. `Mark` has the WTF letters, `Face` is for small sizes |
| `docs/` | `DEPLOY.md`, `STORE-CHECKLIST.md`, `SECURITY.md` |

## Writing for this app

- Describe a feeling from the inside, with an everyday example. Never pass a verdict on the person.
- Ask short questions someone could answer while upset. Every answer is optional.
- The app speaks in Figtree. People's own words are always set in Newsreader.

After editing feelings run `npm run sync-feelings`. Before every release run `npm run check`.
Never change a feeling's `id` once people have used the app: their past entries point to it.
=======
# What-the-feels
>>>>>>> 5371fba623a9e5cf6ef97f21b89d84e1e238023e
