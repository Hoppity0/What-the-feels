// Switches the phone icon. `npm run icon -- plain` drops the letters, `npm run icon -- wtf` brings them back.
import { readFileSync, writeFileSync } from 'node:fs';
const end = { plain: '-no-letters', wtf: '' }[process.argv[2]];
if (end === undefined) { console.error('Use: npm run icon -- plain   or   npm run icon -- wtf'); process.exit(1); }
const app = JSON.parse(readFileSync('app.json', 'utf8'));
app.expo.icon = `./assets/icon${end}.png`;
app.expo.ios.icon = { light: `./assets/icon${end}.png`, dark: `./assets/icon${end}-dark.png` };
app.expo.android.adaptiveIcon.foregroundImage = `./assets/adaptive-foreground${end}.png`;
writeFileSync('app.json', JSON.stringify(app, null, 2) + '\n');
console.log(`The phone icon is now ${app.expo.icon}`);
