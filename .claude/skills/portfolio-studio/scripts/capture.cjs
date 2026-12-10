#!/usr/bin/env node
/**
 * Capture a page (or several) at standard viewports and measure its first screen.
 *
 * Usage:
 *   node capture.cjs <url-or-file> [more...] --out <dir> [options]
 *
 * Options:
 *   --out <dir>            where to write screenshots and metrics.json (default: ./captures)
 *   --viewports <list>     comma list of names or WxH (default: phone,tablet,laptop-short,laptop,desktop)
 *                          names: phone-small 360x740, phone 390x844, tablet 768x1024,
 *                          laptop-short 1280x600, laptop 1280x800, desktop 1440x900, wide 1920x1080
 *   --dark                 emulate prefers-color-scheme: dark
 *   --reduced-motion       emulate prefers-reduced-motion: reduce
 *   --no-full              skip full-page screenshots
 *   --video                also record an arrival + slow scroll video at laptop and phone size
 *   --wait <ms>            extra settle time after load (default 1200)
 *   --scale <n>            deviceScaleFactor for screenshots (default 1; use 2 for owner-facing shots)
 *
 * Needs Playwright with Chromium: `npm i -D playwright && npx playwright install chromium`
 * (a global Playwright is used if the project's own cannot launch; CHROMIUM_PATH overrides the binary).
 *
 * Why these numbers: first-screen words, type styles and controls turn "calm" vs "busy" into
 * something you can fix and re-measure; small targets and low contrast are the most common
 * accessibility misses on portfolios; horizontal overflow at 360-390px is the most common
 * phone bug.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const { execFileSync } = require('child_process');

/**
 * Playwright candidates in order: the nearest project install, then the global one. A project can
 * pin a Playwright whose browser was never downloaded while a global install matches the browser
 * that is there, so each candidate is tried until one actually launches.
 */
function playwrightCandidates() {
  const ids = ['playwright'];
  try {
    const globalRoot = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
    ids.push(path.join(globalRoot, 'playwright'));
  } catch { /* no npm on PATH: only the local install */ }
  return ids;
}

async function launchBrowser() {
  const errors = [];
  for (const id of playwrightCandidates()) {
    let chromium;
    try {
      ({ chromium } = require(id));
    } catch {
      continue;
    }
    try {
      return await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
    } catch (e) {
      errors.push(`${id}: ${String(e.message || e).split('\n')[0]}`);
    }
  }
  throw new Error(
    'Could not start Chromium through Playwright.\n' +
    (errors.length ? errors.join('\n') + '\n' : 'Playwright is not installed.\n') +
    'Fix: npm i -D playwright && npx playwright install chromium, or set CHROMIUM_PATH to a Chrome/Chromium binary.',
  );
}

const VIEWPORTS = {
  'phone-small': { width: 360, height: 740, mobile: true },
  phone: { width: 390, height: 844, mobile: true },
  tablet: { width: 768, height: 1024, mobile: true },
  'laptop-short': { width: 1280, height: 600 },
  laptop: { width: 1280, height: 800 },
  desktop: { width: 1440, height: 900 },
  wide: { width: 1920, height: 1080 },
};

function parseArgs(argv) {
  const opts = {
    targets: [],
    out: 'captures',
    viewports: ['phone', 'tablet', 'laptop-short', 'laptop', 'desktop'],
    dark: false,
    reducedMotion: false,
    full: true,
    video: false,
    wait: 1200,
    scale: 1,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
      return argv[++i];
    };
    if (a === '--out') opts.out = next();
    else if (a === '--viewports') opts.viewports = next().split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--dark') opts.dark = true;
    else if (a === '--reduced-motion') opts.reducedMotion = true;
    else if (a === '--no-full') opts.full = false;
    else if (a === '--video') opts.video = true;
    else if (a === '--wait') opts.wait = Number(next());
    else if (a === '--scale') opts.scale = Number(next());
    else if (a === '-h' || a === '--help') {
      console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 26).join('\n'));
      process.exit(0);
    } else if (a.startsWith('--')) throw new Error(`Unknown option ${a}`);
    else opts.targets.push(a);
  }
  if (!opts.targets.length) throw new Error('Give at least one URL or HTML file. --help for usage.');
  if (!Number.isFinite(opts.wait) || opts.wait < 0) throw new Error('--wait must be a number of ms');
  if (!Number.isFinite(opts.scale) || opts.scale <= 0) throw new Error('--scale must be positive');
  return opts;
}

function resolveViewport(name) {
  if (VIEWPORTS[name]) return { name, ...VIEWPORTS[name] };
  const m = /^(\d+)x(\d+)$/.exec(name);
  if (!m) throw new Error(`Unknown viewport "${name}". Use a name (${Object.keys(VIEWPORTS).join(', ')}) or WxH.`);
  const width = Number(m[1]);
  return { name, width, height: Number(m[2]), mobile: width < 800 };
}

function toUrl(target) {
  if (/^https?:\/\//i.test(target) || target.startsWith('file://')) return target;
  const abs = path.resolve(target);
  if (!fs.existsSync(abs)) throw new Error(`Not a URL and no such file: ${target}`);
  return 'file://' + abs;
}

function slug(target) {
  const s = target.replace(/^https?:\/\//i, '').replace(/^file:\/\//, '').replace(/\.html?$/i, '');
  return s.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(-60) || 'page';
}

/** Runs in the page. Everything inside must be self-contained. */
function measure() {
  const vw = innerWidth;
  const vh = innerHeight;
  const visible = el => {
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
    }
    return true;
  };
  const inFirstScreen = r => r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
  const skip = el => el.closest('script,style,noscript,template,[data-review-chrome]');

  // Colour helpers for contrast.
  const parse = c => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return null;
    const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const blend = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  });
  // Walk up to find the background behind an element. Images and gradients make it unknowable.
  const backgroundOf = el => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) {
        layers.push(c);
        if (c.a >= 1) break;
      }
    }
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) bg = blend(layers[i], bg);
    return bg;
  };

  const styles = new Set();
  const families = new Set();
  // Font stacks used by Hebrew/Arabic text, so we can check the fonts really contain those letters.
  const RTL_CHARS = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\uFB1D-\uFDFF\uFE70-\uFEFF]/;
  const rtlStacks = new Map(); // stack -> { sample, weight }
  let words = 0;
  const lowContrast = [];
  let contrastUnknown = 0;
  const seenForContrast = new Set();

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.textContent.replace(/\s+/g, ' ').trim();
    const el = node.parentElement;
    if (!text || !el || skip(el) || !visible(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const cs = getComputedStyle(el);

    // Contrast is checked for the whole page, once per element.
    if (!seenForContrast.has(el)) {
      seenForContrast.add(el);
      const fg = parse(cs.color);
      const bg = backgroundOf(el);
      if (!fg || !bg) contrastUnknown++;
      else {
        const solid = blend({ ...fg, a: fg.a * Number(cs.opacity || 1) }, bg);
        const l1 = lum(solid), l2 = lum(bg);
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        const size = parseFloat(cs.fontSize);
        const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
        const need = large ? 3 : 4.5;
        if (ratio < need) {
          const where = el.tagName.toLowerCase() + (el.className && typeof el.className === 'string'
            ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
          lowContrast.push({ text: text.slice(0, 50), where, ratio: Math.round(ratio * 100) / 100, need });
        }
      }
    }

    if (RTL_CHARS.test(text) && !rtlStacks.has(cs.fontFamily)) {
      rtlStacks.set(cs.fontFamily, { sample: (text.match(/[\u0590-\u06FF\uFB1D-\uFEFF]+/) || [text])[0].slice(0, 12), weight: cs.fontWeight });
    }

    if (!inFirstScreen(r)) continue;
    words += text.split(' ').filter(w => /[\p{L}\p{N}]/u.test(w)).length;
    const family = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    families.add(family);
    styles.add(`${family} ${cs.fontSize} ${cs.fontWeight}`);
  }

  const controls = [...document.querySelectorAll(
    'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])',
  )].filter(el => !el.disabled && !skip(el) && visible(el));
  const firstScreenControls = controls.filter(el => inFirstScreen(el.getBoundingClientRect()));
  // Links inside running text are exempt from target size (WCAG 2.5.8), so only count the rest.
  const inlineTextLink = el => el.tagName === 'A' && getComputedStyle(el).display === 'inline' && !!el.closest('p, li, dd, td');
  const smallTargets = controls
    .filter(el => !inlineTextLink(el))
    .map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width > 1 && r.height > 1 && (r.width < 44 || r.height < 44))
    .map(({ el, r }) => ({
      label: (el.getAttribute('aria-label') || el.textContent || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 40),
      size: `${Math.round(r.width)}x${Math.round(r.height)}`,
    }));

  // A font without the glyphs falls back, letter by letter, to whatever system font has them.
  // So draw the sample in the font and in a font name that cannot exist, with the same fallback:
  // equal widths mean the font is not drawing these letters (or never loaded).
  const fontsMissingRtlGlyphs = [];
  const ctx = document.createElement('canvas').getContext('2d');
  if (ctx) {
    const generic = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', '-apple-system']);
    const width = (font, s) => { ctx.font = font; return ctx.measureText(s).width; };
    for (const [stack, { sample, weight }] of rtlStacks) {
      const first = stack.split(',')[0].trim();
      if (generic.has(first.replace(/["']/g, '').toLowerCase())) continue;
      const real = width(`${weight} 40px ${first}, sans-serif`, sample);
      const none = width(`${weight} 40px "__no_such_font__", sans-serif`, sample);
      if (Math.abs(real - none) < 0.01) fontsMissingRtlGlyphs.push({ font: first.replace(/["']/g, ''), sample, fallsBackTo: stack });
    }
  }

  const doc = document.documentElement;
  return {
    language: {
      htmlLang: doc.getAttribute('lang'),
      htmlDir: doc.getAttribute('dir') || getComputedStyle(doc).direction,
      hasRtlText: rtlStacks.size > 0,
      fontsMissingRtlGlyphs,
    },
    firstScreen: {
      words,
      typeStyles: styles.size,
      typeStyleList: [...styles].sort(),
      fontFamilies: [...families].sort(),
      controls: firstScreenControls.length,
    },
    pageHeight: doc.scrollHeight,
    horizontalOverflow: Math.max(0, doc.scrollWidth - doc.clientWidth),
    h1Count: document.querySelectorAll('h1').length,
    imagesWithoutAlt: [...document.images].filter(i => !i.hasAttribute('alt')).length,
    smallTargets: { count: smallTargets.length, examples: smallTargets.slice(0, 8) },
    lowContrast: { count: lowContrast.length, examples: lowContrast.slice(0, 8), unknownBehindImages: contrastUnknown },
  };
}

async function settle(page, wait) {
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await page.waitForTimeout(wait);
}

/** Scroll to the bottom in steps so lazy images and scroll reveals fire, then back to the top. */
async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(innerHeight * 0.7));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      scrollTo(0, y);
      await new Promise(r => setTimeout(r, 120));
    }
    scrollTo(0, 0);
  });
  await page.waitForTimeout(400);
}

async function newContext(browser, vp, opts, extra = {}) {
  return browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: opts.scale,
    isMobile: !!vp.mobile,
    hasTouch: !!vp.mobile,
    colorScheme: opts.dark ? 'dark' : 'light',
    reducedMotion: opts.reducedMotion ? 'reduce' : 'no-preference',
    ...extra,
  });
}

async function captureOne(browser, target, vp, opts, dir) {
  const context = await newContext(browser, vp, opts);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.message || e)));
  await page.goto(toUrl(target), { waitUntil: 'load', timeout: 60000 });
  await settle(page, opts.wait);
  const first = path.join(dir, `${vp.name}-first.png`);
  await page.screenshot({ path: first });
  const metrics = await page.evaluate(measure);
  let full = null;
  if (opts.full) {
    await scrollThrough(page);
    full = path.join(dir, `${vp.name}-full.png`);
    await page.screenshot({ path: full, fullPage: true });
  }
  await context.close();
  return { viewport: `${vp.width}x${vp.height}`, screenshots: { first, full }, pageErrors: errors, ...metrics };
}

async function recordVideo(browser, target, vp, opts, dir) {
  const tmp = fs.mkdtempSync(path.join(dir, '.video-'));
  const context = await newContext(browser, vp, { ...opts, scale: 1 }, {
    recordVideo: { dir: tmp, size: { width: vp.width, height: vp.height } },
  });
  const page = await context.newPage();
  await page.goto(toUrl(target), { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(3500); // arrival: entrance motion and settling on tape
  await page.evaluate(async () => {
    const end = document.documentElement.scrollHeight - innerHeight;
    for (let y = 0; y <= end; y += 40) {
      scrollTo(0, y);
      await new Promise(r => setTimeout(r, 100)); // ~400px per second, a reading pace
    }
  });
  await page.waitForTimeout(800);
  const video = page.video();
  await context.close();
  const out = path.join(dir, `${vp.name}-tour.webm`);
  if (video) fs.renameSync(await video.path(), out);
  fs.rmSync(tmp, { recursive: true, force: true });
  return out;
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  const viewports = opts.viewports.map(resolveViewport);
  fs.mkdirSync(opts.out, { recursive: true });
  const browser = await launchBrowser();
  const report = { capturedAt: new Date().toISOString(), options: { dark: opts.dark, reducedMotion: opts.reducedMotion }, pages: {} };
  try {
    for (const target of opts.targets) {
      const dir = opts.targets.length > 1 ? path.join(opts.out, slug(target)) : opts.out;
      fs.mkdirSync(dir, { recursive: true });
      const entry = { target, viewports: {} };
      for (const vp of viewports) {
        try {
          entry.viewports[vp.name] = await captureOne(browser, target, vp, opts, dir);
        } catch (e) {
          entry.viewports[vp.name] = { error: String(e.message || e) };
        }
      }
      if (opts.video) {
        entry.videos = [];
        for (const name of ['laptop', 'phone']) {
          try {
            entry.videos.push(await recordVideo(browser, target, resolveViewport(name), opts, dir));
          } catch (e) {
            entry.videos.push({ error: String(e.message || e) });
          }
        }
      }
      report.pages[target] = entry;
    }
  } finally {
    await browser.close();
  }
  // Merge into an earlier metrics.json in the same folder, so re-capturing one page after a fix
  // doesn't erase the numbers of the pages that weren't re-captured.
  const file = path.join(opts.out, 'metrics.json');
  let merged = report;
  if (fs.existsSync(file)) {
    try {
      const prev = JSON.parse(fs.readFileSync(file, 'utf8'));
      const pages = { ...(prev.pages || {}) };
      for (const [target, entry] of Object.entries(report.pages)) {
        pages[target] = { ...entry, viewports: { ...((pages[target] || {}).viewports || {}), ...entry.viewports } };
      }
      merged = { ...report, pages };
    } catch { /* unreadable old file: replace it */ }
  }
  fs.writeFileSync(file, JSON.stringify(merged, null, 2));

  // A compact table so the numbers are readable without opening the JSON.
  for (const [target, entry] of Object.entries(report.pages)) {
    console.log(`\n${target}`);
    console.log('viewport       words  styles  controls  height  overflow  small<44  lowContrast  errors');
    for (const [name, m] of Object.entries(entry.viewports)) {
      if (m.error) { console.log(`${name.padEnd(14)} ERROR ${m.error}`); continue; }
      console.log(
        `${name.padEnd(14)} ${String(m.firstScreen.words).padStart(5)}  ${String(m.firstScreen.typeStyles).padStart(6)}  ` +
        `${String(m.firstScreen.controls).padStart(8)}  ${String(m.pageHeight).padStart(6)}  ${String(m.horizontalOverflow).padStart(8)}  ` +
        `${String(m.smallTargets.count).padStart(8)}  ${String(m.lowContrast.count).padStart(11)}  ${String(m.pageErrors.length).padStart(6)}`,
      );
    }
  }
  for (const [target, entry] of Object.entries(report.pages)) {
    const m = Object.values(entry.viewports).find(v => !v.error);
    if (!m || !m.language.hasRtlText) continue;
    const l = m.language;
    console.log(`\n${target}: lang=${l.htmlLang} dir=${l.htmlDir}` +
      (l.fontsMissingRtlGlyphs.length ? `; fonts WITHOUT Hebrew/Arabic glyphs: ${l.fontsMissingRtlGlyphs.map(f => f.font).join(', ')}` : '; RTL fonts have their glyphs'));
  }
  console.log(`\nWrote ${file}`);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
