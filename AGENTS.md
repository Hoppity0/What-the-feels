# Notes for coding agents

- Read `docs/SECURITY.md` before touching `src/crypto`, `src/data` or `supabase`. The house rules there are not optional.
- Expo changes every release. Check the docs for the SDK version in `package.json` before using an Expo API.
- Navigation is React Navigation in `App.tsx`. There is no Expo Router here.
- `ios/` and `android/` are generated. Configure them in `app.json`.
- Read "Writing for this app" in `README.md` before changing any words people see.
- Run `npm run check` before calling anything done.
