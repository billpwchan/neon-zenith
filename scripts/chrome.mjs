// A Chrome or Chromium binary: CHROME_PATH, else the newest one in Playwright's cache on macOS, else (undefined) whatever
// `npx playwright-core install chromium` put in place
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const cache = join(homedir(), 'Library/Caches/ms-playwright');
const kept = (existsSync(cache) ? readdirSync(cache) : []).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => b.split('-')[1] - a.split('-')[1])
  .map((d) => join(cache, d, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'));
export const CHROME = process.env.CHROME_PATH || kept.find((f) => existsSync(f));
