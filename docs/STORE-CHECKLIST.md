# Store checklist

Rules checked on 22 December 2026. Both stores change them often, so read the linked pages again before you submit.

## What's already handled

| Rule | Where |
|---|---|
| Usable without an account (Apple 5.1.1(v)) | "Use it without an account" on the first screen |
| Delete account in the app (Apple 5.1.1(v), Google User Data) | You > Delete my account |
| Delete account on the web (Google) | wtfeels.com/delete-account |
| Say who gets data, including third-party AI, and ask first (Apple 5.1.2(i)) | Companion consent screen |
| Report AI replies in the app (Google AI-Generated Content, Apple 1.2) | "Report this reply" |
| Remind people to see a doctor (Apple 1.4.1) | You > About, and the terms |
| Privacy policy in the app and listing | You > Privacy policy |
| No Sign in with Apple needed (Apple 4.8) | Only our own email sign-in is used. Adding Google sign-in would change this |
| Few permissions | Notifications, asked at first reminder, and Face ID. No microphone, camera, location, contacts or ad ID |

## Apple: App Store Connect

- **Links.** Privacy policy: https://wtfeels.com/privacy. Support: https://wtfeels.com/support.
- **App Privacy.** Email address and User ID: linked to the user, app functionality. Other User Content: for companion messages, app functionality, not linked. People may discuss health there, so consider declaring Health too. No tracking. `app.json` must match what you choose.
- **Age rating.** Answer the questionnaire honestly, including the AI chat and mental-wellbeing questions, then set the higher 18+ age to match the app.
- **Encryption.** The app uses its own standard encryption, so answer yes to using encryption and work through Apple's export questions. `ITSAppUsesNonExemptEncryption` is deliberately not set for you.
- **Review account.** Create one in Supabase with a password (Authentication > Users). Sign in once yourself, set up its backup, log a few entries, then give Apple the email, password **and the 12-word phrase**. Tell them to tap "I set a password, use that".
- **Review notes.** Explain that the companion is optional and off by default, how reports are handled, and that helplines are in You > Talk to someone now.
- **Category.** Health & Fitness or Lifestyle. Don't claim to treat, diagnose or manage any condition.

- **Icon.** Use the plain icon, without letters. It's already set in `app.json`. Apple's guideline 2.3.8 wants icons, names and screenshots to suit a 4+ audience even when the app is rated higher, and "WTF" could be read as breaking that. Keep WTF out of the store screenshots too, which means leaving out the splash, welcome and web sign-in screens.

## Google: Play Console

- **Icon.** The same plain icon, for the same reason. Use `no-letters-app-icon.png` for the listing.

- **Data safety.** Collected: email address and user ID (account management), and the content of companion messages (optional, app functionality, deletion on request for account data). Read Google's current wording on end-to-end encrypted data to decide how to list the backup. Encrypted in transit: yes. Deletion URL: https://wtfeels.com/delete-account.
- **Health apps declaration.** Every app must complete it. Mental wellbeing belongs there.
- **Target audience.** 18 and over.
- **AI-generated content.** Keep a record of your safety testing.
- **New personal developer accounts** have extra testing requirements before release. An organisation account is the better fit.

## Decisions for you

- [ ] Which company publishes it. Set `SITE_COMPANY` and `SITE_ADDRESS`
- [ ] The bundle ID and package name
- [ ] Lawyer's review of the privacy policy and terms. The drafts describe how the code behaves, but they aren't legal advice
- [ ] Someone who reads `reply_reports` and the support inbox, and how fast they answer
- [ ] Check the helpline numbers in `src/ai/safety.ts` again, and add countries you launch in
- [ ] Reserve the name What The Feels in App Store Connect and Play Console early. Sab's first look suggests it's free. A formal trademark search is still to do

## Why 18+

India's data protection law treats everyone under 18 as a child and requires verifiable parental consent before processing their data. Those duties take effect in May 2027. Opening the app to teenagers needs a parental consent flow and a different safety design for the companion, so it's a separate project.

## Sources

- Apple: https://developer.apple.com/app-store/review/guidelines/
- Google account deletion: https://support.google.com/googleplay/android-developer/answer/13327111
- Google AI content: https://support.google.com/googleplay/android-developer/answer/13985936
- Anthropic data retention: https://privacy.claude.com/en/articles/7996866
