# What The Feels: deploy guide

For Aditya. Work through this in order. Parts 1 to 4 put the website live at wtfeels.com. Part 5 covers the phone apps.

## What this is

What The Feels helps people find the word for what they're feeling and talk to themselves about it. One Expo codebase makes three things:

- The web app at wtfeels.com. People sign in or continue as a guest. A guest's entries stay in that browser.
- The iOS and Android apps, where an account is optional.
- Four public pages on the same site: /privacy, /terms, /support and /delete-account. The app stores need to reach these, so leave them open.

Entries are encrypted on the person's device before they're sent. The server can't read them, and neither can we. Read `docs/SECURITY.md` before changing anything in `src/crypto`, `src/data` or `supabase`.

## What you need from Sab

- Access to the DNS settings for wtfeels.com, and for themfeelz.com, which only needs to redirect
- The Supabase and Vercel accounts to use
- An Anthropic API key with a monthly spend limit
- An email sending service, such as Resend, and a real hello@wtfeels.com inbox
- The legal name and address of the company publishing this
- Apple Developer and Google Play access, for part 5

This project was first called Them Feelz. If you downloaded that version, delete it: the name, app ID and storage names have all changed.

## 1. Run it on your machine

You need Node 22 or newer.

```bash
unzip what-the-feels-v1.0.0-source.zip && cd what-the-feels
npm ci
npm run check        # type check and 51 tests
npm run web          # opens the app with no server and no sign-in
```

Put the code in a private GitHub repository before you go further, and tag the first commit `v1.0.0`. Later versions build on that tag, so V1 can always be recovered.

## 2. Supabase

1. Create a new project only for this app. Don't reuse the Hoppity one.
2. From the project folder:

```bash
npx supabase login
npx supabase link --project-ref YOUR_REF
npx supabase db push
npx supabase functions deploy companion delete-account
npx supabase secrets set ANTHROPIC_API_KEY=your-key
```

3. In Authentication, turn off every sign-in provider except Email and Google. For Google, create a Web application OAuth client in Google Cloud with `https://YOUR_REF.supabase.co/auth/v1/callback` as its authorized redirect URI, then paste its client ID and secret into Supabase. The secret goes nowhere else.
4. Under Authentication > Emails, paste `supabase/templates/code.html` into both the Magic link and the Confirm signup templates. Without this, Supabase sends links and the app has nowhere to use them.
5. Set the email code length to 6 and its expiry to 600 seconds.
6. Add the email service under the SMTP settings. Supabase's own sender only delivers to your team.
7. Set the Site URL to `https://wtfeels.com`, and add `https://wtfeels.com/**` and `http://localhost:8081/**` to the Redirect URLs. Google sign-in returns to these. Remove the localhost one at launch.

**Keep it invite-only for now.** Turn off "Allow new users to sign up", then add testers by hand under Authentication > Users, with their email marked as confirmed. Anyone else who tries to sign in sees "What The Feels is invite-only for now". They can still continue as a guest, which needs no invite. Before you turn sign-ups on for launch, tighten the email rate limits, because the sign-in form will then send email to any address. Don't switch on Supabase's CAPTCHA by itself: sign-in will fail until the app also sends a CAPTCHA token, which isn't built yet.

## 3. The website on Vercel

1. Import the GitHub repository into Vercel. `vercel.json` already sets the build, the security headers and the routes. Leave the framework as "Other".
2. Add these environment variables for Production. All of them are public values.

| Name | Value |
|---|---|
| EXPO_PUBLIC_SUPABASE_URL | https://YOUR_REF.supabase.co |
| EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY | the key starting sb_publishable_ |
| EXPO_PUBLIC_SITE_URL | https://wtfeels.com |
| EXPO_PUBLIC_SUPPORT_EMAIL | hello@wtfeels.com |
| SITE_COMPANY | legal name of the publisher |
| SITE_ADDRESS | registered address |

Never put the Anthropic key or a key starting sb_secret_ here. The build stops if it finds a secret Supabase key or no Supabase settings. A Production deploy also stops until SITE_COMPANY and SITE_ADDRESS are set, because the privacy policy and terms name the publisher. Preview deploys only warn.

3. Deploy.
4. Leave Vercel Web Analytics and Speed Insights off. We promise people there are no trackers.

Vercel's preview links can't use the AI companion or account deletion, because the server functions only answer wtfeels.com. To test there, add the preview address to the `ALLOWED_ORIGINS` secret in Supabase, separated by commas.

## 4. The domain

1. In Vercel, add `wtfeels.com` and `www.wtfeels.com` to the project. Make www redirect to the plain domain.
2. Add the DNS records Vercel shows you at the registrar.
3. Sab also owns themfeelz.com. Add it and its www version to the same project, set to redirect permanently to wtfeels.com.
4. Add the SPF, DKIM and DMARC records your email service gives you, so codes don't land in spam.

### Check it before telling anyone

- [ ] wtfeels.com/history in a private window shows the sign-in page
- [ ] A code arrives within a minute, and signing in works
- [ ] Continue with Google works, both with "Keep me signed in" on and off
- [ ] The recovery phrase is shown, and backup turns on
- [ ] Log a feeling, refresh, and you're still signed in with the entry there
- [ ] Sign in on a phone browser with the same email and the 12 words, and the entry appears
- [ ] Talk to the AI companion and get a reply
- [ ] In Supabase, the `records` table shows only scrambled text
- [ ] Signing out on one browser clears it
- [ ] /delete-account deletes a test account
- [ ] An email that wasn't invited is turned away
- [ ] The browser console is clean on desktop Chrome, desktop Safari, an iPhone and an Android phone

## 5. The phone apps

`com.wtfeels.app` is set for both stores in `app.json`. Confirm it with Sab, because it can't change after the first upload.

```bash
cp .env.example .env                        # fill in the same values
npx expo install --check
npx eas-cli init
npx eas-cli env:create                      # repeat for each EXPO_PUBLIC_ value
npx eas-cli build --profile development     # try it on real phones first
npx eas-cli build --profile production
```

Test these on real phones, since they can't be checked in a browser:

- [ ] Staying signed in after a force-quit
- [ ] A reminder arriving, and opening the right note when tapped
- [ ] Face or fingerprint lock, with passcode as the fallback
- [ ] The app switcher hiding the screen
- [ ] VoiceOver and TalkBack, and the largest text size
- [ ] Logging in airplane mode, then backing up once online

**The icon.** Both stores get the plain icon, the smiling wheel without letters, and it's already set. The WTF logo stays inside the app and on the website. Don't switch the phone icon back without checking with Sab. The reasoning is in the store checklist.

Then follow `docs/STORE-CHECKLIST.md` for the store forms.

## Good to know

- `COMPANION_MODEL` (default claude-sonnet-5-6) and `COMPANION_DAILY_LIMIT` (default 60 a day) are Supabase secrets.
- To change the words or questions, edit `src/wheel/feelings.json`, then run `npm run sync-feelings` and redeploy the companion. Never change an `id` once people have entries.
- If someone loses their 12 words and every signed-in device, nobody can recover their entries. Support should say so kindly and never ask for the phrase.
- A web build must never have `EXPO_PUBLIC_PREVIEW` set. That mode skips sign-in.

## What hasn't been tested yet

Everything so far ran against a simulated server. It hasn't yet run on a live Supabase project, with the real AI, on wtfeels.com or on a physical phone. Allow time for that first pass.
