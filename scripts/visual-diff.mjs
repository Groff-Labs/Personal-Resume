/**
 * Pixel-compare two static builds of the site, in a real browser.
 *
 *   node scripts/visual-diff.mjs <baseline-out> <candidate-out> [report-dir] [--max-diff-pixels=N]
 *
 * Both arguments are `next build` output directories (`frontend/out`). The
 * script serves each on a local port, screenshots the full page at desktop and
 * mobile widths in light and dark, plus the viewport with the chat panel open,
 * and counts differing pixels. It exits 1 if any view differs, and writes a
 * side-by-side PNG of each differing view to the report directory.
 *
 * Written for the Tailwind 3 to 4 migration (Dec 2026). That change is
 * visual-regression work with no test that can see it, and its first pass looked
 * fine at a glance while the page was 78px shorter on desktop, because v3 let a
 * responsive text size override `leading-*` and v4 does not. Reach for this for
 * any change that should not alter the rendered page: a CSS toolchain bump, a
 * framer-motion major, a refactor of shared classes.
 *
 * Build both sides the same way, or the comparison is meaningless. In
 * particular, build both with NEXT_PUBLIC_CHAT_ENABLED=1 or both without (the build reads
 * that name; deploy-site.yml maps the CHAT_ENABLED variable onto it). The chat
 * section and launcher only exist in builds where it is set.
 *
 * Animations are the usual source of false positives. The script asks for
 * reduced motion (framer-motion), switches off CSS animations and transitions,
 * hides the caret, scrolls the whole page once so every in-view animation has
 * run, and waits before each shot. Run it with the same build on both sides to
 * see the noise floor, which should be SAME everywhere. If a view still differs, look at the PNG
 * before believing it.
 *
 * --max-diff-pixels allows N visibly-different pixels per view; the default is 0.
 * The Tailwind 4 migration needed 20, for one known difference: v4 maps
 * `focus:outline-none` to `focus:outline-hidden`, which drops v3's invisible 2px
 * outline (and keeps one in forced-colors mode, which is the accessibility
 * point). Chrome antialiases the chat textarea's rounded corners slightly
 * differently with and without it: 18 corner pixels on desktop, 8 on mobile.
 * Raise it for a reason like that one, not to make a run pass.
 *
 * Uses the same soft `playwright-core` resolution as mobile-check.mjs, and for
 * the same reasons; see that file.
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';

const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const [baseDir, candDir, reportDir = 'visual-diff-report'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const maxDiffPixels = Number((flags.find((f) => f.startsWith('--max-diff-pixels=')) ?? '=0').split('=')[1]);
if (!baseDir || !candDir) {
  console.error('usage: node scripts/visual-diff.mjs <baseline-out> <candidate-out> [report-dir]');
  process.exit(2);
}

async function loadChromium() {
  for (const mod of ['playwright-core', 'playwright']) {
    try { return (await import(mod)).chromium; } catch { /* try the next */ }
  }
  for (const mod of ['playwright-core', 'playwright']) {
    try { return createRequire(new URL('../frontend/package.json', import.meta.url))(mod).chromium; } catch { /* not there either */ }
  }
  return null;
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.txt': 'text/plain' };

/** A static server with the one rewrite CloudFront does: /foo/ to /foo/index.html. */
function serve(root) {
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = join(root, path);
    try {
      if ((await stat(file)).isFile()) {
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
        return res.end(await readFile(file));
      }
    } catch { /* fall through to 404 */ }
    res.writeHead(404).end();
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

const VIEWS = [
  { name: 'desktop-light', width: 1440, height: 900, theme: 'light' },
  { name: 'desktop-dark', width: 1440, height: 900, theme: 'dark' },
  { name: 'mobile-light', width: 390, height: 844, theme: 'light' },
  { name: 'mobile-dark', width: 390, height: 844, theme: 'dark' },
  { name: 'desktop-chat-open', width: 1440, height: 900, theme: 'light', chat: true },
  { name: 'mobile-chat-open', width: 390, height: 844, theme: 'light', chat: true },
];

async function shoot(browser, url, view) {
  const ctx = await browser.newContext({ viewport: { width: view.width, height: view.height }, reducedMotion: 'reduce', colorScheme: view.theme });
  // Never fire real analytics from a comparison run; see mobile-check.mjs.
  await ctx.addInitScript(() => { window.plausible = Object.assign(() => {}, { q: [] }); });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'load' });
  // Freeze what reduced motion does not: Tailwind's animate-ping (the hero
  // status dot) and animate-pulse (the chat panel) are CSS animations that run
  // regardless, and the focused chat input blinks a caret. Without this, two
  // screenshots of the SAME build differ by up to 0.16%.
  await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }' });
  await page.evaluate((t) => document.documentElement.classList.toggle('dark', t === 'dark'), view.theme);
  // Section headings fade in on whileInView (once). Scrolling past one faster
  // than its IntersectionObserver fires leaves it at opacity 0 for good, which
  // made the same build differ from itself by 0.17% on mobile. Half-viewport
  // steps, slowly, twice.
  await page.evaluate(async () => {
    const step = Math.floor(window.innerHeight / 2);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < document.body.scrollHeight; y += step) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);
  if (view.chat) {
    const opened = await page.evaluate(() => {
      const b = document.querySelector('button[aria-label*="Ask the assistant"]');
      if (b) b.click();
      return Boolean(b);
    });
    if (!opened) { await ctx.close(); return null; }
    await page.waitForTimeout(800);
  }
  // Take shots until two in a row match, so a frame caught mid-render (a lazy
  // image decoding, a late layout pass) cannot fail the run. Without this, the
  // same build compared with itself failed about one run in three on mobile.
  let png = await page.screenshot({ fullPage: !view.chat });
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(400);
    const next = await page.screenshot({ fullPage: !view.chat });
    if (next.equals(png)) break;
    png = next;
  }
  await ctx.close();
  return png;
}

/**
 * Counts pixels that differ at all, and those that differ visibly: an RGB
 * channel sum over 24, out of 765. Below that is colour-space rounding, not a
 * change anyone can see. The Tailwind 4 migration left exactly this: v4 mixes
 * opacity modifiers (`bg-emerald-500/5`) in oklab where v3 used rgba, which
 * moves those pixels by 1 to 3 levels. A view whose differences are all below the
 * threshold passes and says so.
 */
async function compare(browser, a, b) {
  const page = await browser.newPage();
  const r = await page.evaluate(async ([a, b]) => {
    const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = s; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    const w = Math.max(ia.width, ib.width), h = Math.max(ia.height, ib.height);
    const px = (img) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h).data; };
    const da = px(ia), db = px(ib); let any = 0, visible = 0, max = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      if (d > 0) any++; if (d > 24) visible++; if (d > max) max = d;
    }
    const c = document.createElement('canvas'); c.width = w * 2 + 20; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#f0f'; x.fillRect(0, 0, c.width, h); x.drawImage(ia, 0, 0); x.drawImage(ib, w + 20, 0);
    return { sizeA: [ia.width, ia.height], sizeB: [ib.width, ib.height], any, visible, max, total: w * h, sideBySide: visible ? c.toDataURL('image/png') : null };
  }, ['data:image/png;base64,' + a.toString('base64'), 'data:image/png;base64,' + b.toString('base64')]);
  await page.close();
  return r;
}

const chromium = await loadChromium();
if (!chromium) { console.log('skipped: no playwright-core (npm ci in frontend/)'); process.exit(0); }
let browser;
try { browser = await chromium.launch({ channel: 'chrome' }); } catch (e) { console.log('skipped: could not launch Chrome: ' + e.message.split('\n')[0]); process.exit(0); }

const [sa, sb] = await Promise.all([serve(resolve(baseDir)), serve(resolve(candDir))]);
const urlA = 'http://127.0.0.1:' + sa.address().port + '/';
const urlB = 'http://127.0.0.1:' + sb.address().port + '/';
let failed = 0;
try {
  for (const view of VIEWS) {
    const [a, b] = [await shoot(browser, urlA, view), await shoot(browser, urlB, view)];
    if (!a || !b) { console.log('  skip  ' + view.name + ' (no chat launcher: build both sides with NEXT_PUBLIC_CHAT_ENABLED=1)'); continue; }
    const r = await compare(browser, a, b);
    const sameSize = r.sizeA.join() === r.sizeB.join();
    const pass = sameSize && r.visible <= maxDiffPixels;
    const pct = (n) => (100 * n / r.total).toFixed(3) + '%';
    const label = !pass ? '\x1b[31mDIFF\x1b[0m' : r.any ? '\x1b[32m~ OK\x1b[0m' : '\x1b[32mSAME\x1b[0m';
    const within = pass && r.visible ? ', ' + r.visible + ' visibly different pixels, within --max-diff-pixels=' + maxDiffPixels : '';
    const detail = !sameSize ? ' vs ' + r.sizeB.join('x') + ' (page size changed)'
      : r.visible && !pass ? ', ' + r.visible + ' pixels (' + pct(r.visible) + ') differ visibly'
      : within ? within
      : r.any ? ', ' + pct(r.any) + ' differ by at most ' + r.max + '/765 (rounding)' : '';
    console.log('  ' + label + '  ' + view.name.padEnd(18) + ' ' + r.sizeA.join('x') + detail);
    if (r.visible && r.sideBySide) {
      await mkdir(reportDir, { recursive: true });
      await writeFile(join(reportDir, view.name + '.png'), Buffer.from(r.sideBySide.split(',')[1], 'base64'));
    }
    if (!pass) failed++;
  }
} finally {
  await browser.close(); sa.close(); sb.close();
}
if (failed) { console.log('\n' + failed + ' view(s) differ; side-by-side PNGs (baseline left) in ' + reportDir + '/'); process.exit(1); }
console.log('\nno visible differences beyond the allowance');
