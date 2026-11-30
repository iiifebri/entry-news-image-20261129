// Render page.html -> entry.png (1024x1024) with playwright-core + headless shell.
// Deterministic: no Date/random, no network. Do NOT run by hand unless asked;
// the main agent runs this script.
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const require = createRequire(import.meta.url);
const home = os.homedir();

const { chromium } = require(
  path.join(home, 'workspace/makefun/shot-tools/node_modules/playwright-core'),
);

const dir = path.dirname(fileURLToPath(import.meta.url));

const browser = await chromium.launch({
  executablePath: path.join(
    home,
    '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  ),
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1'],
});

const page = await browser.newPage({
  viewport: { width: 1024, height: 1024 },
  deviceScaleFactor: 1,
});

await page.goto(pathToFileURL(path.join(dir, 'page.html')).href, { waitUntil: 'load' });
await page.screenshot({ path: path.join(dir, 'entry.png') });
await browser.close();
