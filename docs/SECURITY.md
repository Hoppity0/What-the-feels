# How privacy works, and where it stops

## The design

- A random 256-bit **data key** is made on the phone and kept in the iOS Keychain or Android Keystore, readable only while the phone is unlocked and never included in backups.
- Every entry and note is sealed with XChaCha20-Poly1305 before it's written to disk. Text is padded so its size says little. Each sealed record is tied to its own id.
- With an account, the data key is sealed with a key derived from a **12-word recovery phrase** (BIP-39, 128 bits, HKDF-SHA-256) and stored on the server in that form.
- The libraries are `@noble/ciphers`, `@noble/hashes` and `@scure/bip39`.

## What the server can see

Email, name and photo link for people who use Google, sign-in times, number and rough size of records, when each last changed, which were deleted, and today's companion message count. Hosting logs include IP addresses. It can't see feelings, dates of feelings, notes, reminders or journals.

## Limits to be honest about

- **The companion isn't end-to-end encrypted.** An AI has to read a message to answer it. Conversations pass through the relay to Anthropic. That's why it's off by default and asks first. Never describe the whole app as "end-to-end encrypted" without that exception.
- **A lost phone and a lost phrase means lost data.** That's the cost of not being able to read it.
- **Someone who can unlock the phone can open the app,** unless app lock is on.
- **App lock is a screen, not a second key.** It stops a person holding the phone, not a forensic tool on a jailbroken phone.
- **"Save a copy" makes a readable file.** The app warns about this.
- **The web app is a little weaker than the phone apps.** Browsers have no keychain. Keys are sealed with a non-extractable WebCrypto key in IndexedDB, so they can't be copied off the device, but malicious code running on the page could still use them. The strict content security policy is there to prevent that, so don't add third-party scripts. A website can also be changed by whoever controls the hosting, so protect the Vercel, GitHub and domain accounts with two-factor sign-in.
- **A malicious server could withhold or replay old records.** It couldn't read or forge them.

Have an independent security review done before launch. The code is tested, but it hasn't been audited.

## House rules

Never put someone's words in a web address. Pass them between screens with `handoff` in `src/nav.ts`. No analytics, ad or crash-reporting SDKs, on the web either. Never log request bodies in the relay. Never add a support feature that asks for the recovery phrase.
