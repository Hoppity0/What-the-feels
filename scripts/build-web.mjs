// Builds the website for wtfeels.com: the signed-in web app at /, plus the public policy pages.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
const env = process.env;
const stop = (m) => { console.error(`\nNot built: ${m}\n`); process.exit(1); };

const url = env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
if (!/^https:\/\/[a-z0-9.-]+$/i.test(url) || /YOUR-PROJECT/i.test(url)) stop('set EXPO_PUBLIC_SUPABASE_URL. Without it the site would open with no sign-in.');
if (!key || key.includes('...')) stop('set EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
if (key.startsWith('sb_secret_')) stop('that is a SECRET key and would be public on the site. Use the publishable one, and replace the secret key now if it was shared.');
if (env.EXPO_PUBLIC_PREVIEW === '1') stop('unset EXPO_PUBLIC_PREVIEW. The preview build has no sign-in.');
env.EXPO_PUBLIC_SITE_URL ||= 'https://wtfeels.com';
env.EXPO_PUBLIC_SUPPORT_EMAIL ||= 'hello@wtfeels.com';
const missing = ['SITE_COMPANY', 'SITE_ADDRESS'].filter((k) => !env[k]?.trim());
if (missing.length) {
  const m = `${missing.join(' and ')} not set. The privacy policy and terms must say who publishes this.`;
  if (env.VERCEL_ENV === 'production') stop(m);
  console.warn(`Warning: ${m} A production deploy will stop here.`);
}

rmSync('dist', { recursive: true, force: true });
execSync('npx expo export --platform web --output-dir dist --clear', { stdio: 'inherit', env });

// Some hosts skip any folder called node_modules, and the fonts would vanish with it.
const js = 'dist/_expo/static/js/web';
if (existsSync('dist/assets/node_modules')) {
  renameSync('dist/assets/node_modules', 'dist/assets/lib');
  for (const f of readdirSync(js)) writeFileSync(`${js}/${f}`, readFileSync(`${js}/${f}`, 'utf8').replaceAll('/assets/node_modules/', '/assets/lib/'));
}

// The app page. Its policy lets it load only its own files and talk only to our own backend.
const policy = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data: blob:",
  `connect-src 'self' ${url}`, "manifest-src 'self'", "form-action 'self'", "base-uri 'none'",
].join('; ');
const page = readFileSync('dist/index.html', 'utf8')
  .replace(/<meta charset="utf-8"\s*\/?>/, '') // browsers only look for it near the top, so it goes back in first
  .replace(/<title>.*?<\/title>/s, '')
  .replace(/<head>/, `<head>
    <meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="${policy}">
    <title>What The Feels</title>
    <meta name="description" content="Find the word for what you're feeling, and talk to yourself about it. Private by design.">
    <meta name="theme-color" media="(prefers-color-scheme: light)" content="#FFFFFF"><meta name="theme-color" media="(prefers-color-scheme: dark)" content="#121216">
    <meta name="robots" content="noindex">
    <link rel="icon" type="image/png" href="/favicon.png"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icon.png">`)
  .replace(/<link rel="icon" href="\/favicon\.ico"\s*\/?>/, '')
  .replace('</style>', 'html,body{background:#fff}@media(prefers-color-scheme:dark){html,body{background:#121216}}</style>');
writeFileSync('dist/index.html', page);
if (/<script(?![^>]*\bsrc=)[^>]*>[^<]/.test(page)) stop('the page has an inline script, which its own security policy would block.');

// The public pages, which the app stores need to reach without signing in.
cpSync('site', 'dist', { recursive: true });
const publicPolicy = policy.replace(" 'unsafe-inline'", '');
for (const f of readdirSync('site').filter((n) => n.endsWith('.html'))) {
  writeFileSync(`dist/${f}`, readFileSync(`site/${f}`, 'utf8').replace('<meta charset="utf-8">', () => `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${publicPolicy}">`));
}
writeFileSync('dist/robots.txt', 'User-agent: *\nAllow: /\n');
writeFileSync('dist/config.js', readFileSync('site/config.js', 'utf8').replace(/window\.SITE = \{.*?\};/s, () => `window.SITE = ${JSON.stringify({
  supabaseUrl: url, publishableKey: key, company: env.SITE_COMPANY || 'What The Feels', address: env.SITE_ADDRESS || '',
  email: env.EXPO_PUBLIC_SUPPORT_EMAIL, updated: '22 December 2026',
})};`));
mkdirSync('dist/fonts', { recursive: true });
for (const [w, n] of [[500, 'Medium'], [700, 'Bold'], [800, 'ExtraBold']]) {
  cpSync(`node_modules/@expo-google-fonts/figtree/${w}${n}/Figtree_${w}${n}.ttf`, `dist/fonts/figtree-${w}.ttf`);
}
cpSync('assets/icon.png', 'dist/icon.png');
cpSync('assets/favicon.png', 'dist/favicon.png');
writeFileSync('dist/manifest.webmanifest', JSON.stringify({
  name: 'What The Feels', short_name: 'What The Feels', start_url: '/', display: 'standalone', background_color: '#FFFFFF', theme_color: '#FFFFFF',
  icons: [{ src: '/icon.png', sizes: '1024x1024', type: 'image/png' }],
}));
console.log('\nBuilt into dist/. The app is at /, and /privacy, /terms, /support and /delete-account are public.');
