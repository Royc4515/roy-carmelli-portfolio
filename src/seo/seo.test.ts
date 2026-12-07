import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { bio } from '../data/bio';
import { projects } from '../data/projects';
import { splitTitle } from '../components/QuestCard';
import { OG_IMAGE, SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from './site';
import { IDS, leadSentence, projectAnchor, structuredData, structuredDataScript } from './structuredData';
import { SITEMAP_PATHS, llmsTxt, sitemapXml } from './crawlerFiles';

const read = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8');

/** index.html, parsed, so the assertions see attribute values with entities decoded. */
function head(): Document {
  return new DOMParser().parseFromString(read('index.html'), 'text/html');
}

const meta = (doc: Document, selector: string) => doc.querySelector(selector)?.getAttribute('content');

type Node = Record<string, unknown>;
const graph = () => structuredData({ dateModified: '2026-10-09' })['@graph'] as Node[];
const byType = (type: string) => graph().filter(n => n['@type'] === type);

describe('index.html boot card (shown while the JavaScript loads)', () => {
  it('carries the name, role, availability and resume from src/data/bio.ts', () => {
    const boot = head().getElementById('boot')!;
    expect(boot).not.toBeNull();
    const lines = [...boot.querySelectorAll('p')].map(p => p.textContent);
    expect(lines).toEqual(expect.arrayContaining([bio.name, bio.role, bio.availability]));
    const resume = boot.querySelector('a')!;
    expect(resume.getAttribute('href')).toBe(bio.resume.href);
    expect(resume.getAttribute('download')).toBe(bio.resume.fileName);
  });

  it('stays out of search snippets, steps aside without JavaScript, and is removed by the app', () => {
    const doc = head();
    expect(doc.getElementById('boot')!.hasAttribute('data-nosnippet')).toBe(true);
    expect(doc.querySelector('head noscript')?.textContent).toContain('#boot');
    // It sits before #root, so the app's markup never ends up inside it.
    expect(doc.getElementById('boot')!.nextElementSibling?.id).toBe('root');
    expect(read('src/main.tsx')).toContain("document.getElementById('boot')?.remove()");
  });

  it('has no em dash and never says combat medic', () => {
    const text = head().getElementById('boot')!.textContent ?? '';
    expect(text).not.toMatch(/\u2014|combat medic/i);
  });
});

describe('index.html head', () => {
  it('matches src/seo/site.ts (title, description, canonical)', () => {
    const doc = head();
    expect(doc.title).toBe(SITE_TITLE);
    expect(meta(doc, 'meta[name="description"]')).toBe(SITE_DESCRIPTION);
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${SITE_URL}/`);
    expect(doc.documentElement.lang).toBe('en');
  });

  it('has matching Open Graph and Twitter cards with the share image', () => {
    const doc = head();
    expect(meta(doc, 'meta[property="og:title"]')).toBe(SITE_TITLE);
    expect(meta(doc, 'meta[property="og:description"]')).toBe(SITE_DESCRIPTION);
    expect(meta(doc, 'meta[property="og:url"]')).toBe(`${SITE_URL}/`);
    expect(meta(doc, 'meta[property="og:image"]')).toBe(OG_IMAGE.url);
    expect(meta(doc, 'meta[property="og:image:alt"]')).toBe(OG_IMAGE.alt);
    expect(meta(doc, 'meta[property="og:image:width"]')).toBe(String(OG_IMAGE.width));
    expect(meta(doc, 'meta[property="og:image:height"]')).toBe(String(OG_IMAGE.height));
    expect(meta(doc, 'meta[name="twitter:card"]')).toBe('summary_large_image');
    expect(meta(doc, 'meta[name="twitter:title"]')).toBe(SITE_TITLE);
    expect(meta(doc, 'meta[name="twitter:description"]')).toBe(SITE_DESCRIPTION);
    expect(meta(doc, 'meta[name="twitter:image"]')).toBe(OG_IMAGE.url);
  });

  it('carries no hand-written JSON-LD (the build generates it from src/data)', () => {
    expect(head().querySelector('script[type="application/ld+json"]')).toBeNull();
  });

  it('uses the agreed degree wording and keeps the description short enough to show whole', () => {
    expect(SITE_DESCRIPTION).toContain('Computer Science & Neuroscience');
    expect(SITE_DESCRIPTION.length).toBeLessThanOrEqual(170);
    expect(SITE_TITLE).toContain(bio.nameHe);
  });
});

describe('structured data', () => {
  it('is one graph: WebSite, ProfilePage, Person and a node per project', () => {
    expect(byType('WebSite')).toHaveLength(1);
    expect(byType('ProfilePage')).toHaveLength(1);
    expect(byType('Person')).toHaveLength(1);
    const projectNodes = graph().filter(n => n['@type'] === 'SoftwareSourceCode' || n['@type'] === 'CreativeWork');
    expect(projectNodes.map(n => n['@id'])).toEqual(projects.map(p => IDS.project(p.id)));
  });

  it('describes the Person with both names and the LinkedIn and GitHub profiles', () => {
    const [person] = byType('Person');
    expect(person.name).toBe('Roy Carmelli');
    expect(person.alternateName).toBe('רועי כרמלי');
    expect(person.sameAs).toEqual(expect.arrayContaining(['https://linkedin.com/in/roy-carmelli', 'https://github.com/Royc4515']));
    expect(person.description).toContain('Computer Science & Neuroscience');
  });

  it('points every reference at a node in the graph', () => {
    const ids = new Set(graph().map(n => n['@id']));
    const refs = JSON.stringify(graph()).match(/"@id":"[^"]+"/g)!.map(r => r.slice('"@id":"'.length, -1));
    for (const ref of refs) expect(ids, ref).toContain(ref);
  });

  it('gives a public repo a SoftwareSourceCode node and a private one a CreativeWork', () => {
    for (const p of projects) {
      const node = graph().find(n => n['@id'] === IDS.project(p.id))!;
      expect(node['@type']).toBe(p.github ? 'SoftwareSourceCode' : 'CreativeWork');
      if (p.github) expect(node.codeRepository).toBe(p.github);
      expect(node.description).toBe(leadSentence(p.description));
    }
  });

  it('names Roy a contributor on team projects and the creator on solo ones', () => {
    for (const p of projects) {
      const node = graph().find(n => n['@id'] === IDS.project(p.id))!;
      if (p.teamSize) expect(node).toMatchObject({ contributor: { '@id': IDS.person } });
      else expect(node).toMatchObject({ creator: { '@id': IDS.person } });
    }
  });

  it('never leaks the phone number or the city, and has no em or en dashes', () => {
    const json = JSON.stringify(structuredData());
    expect(json.replace(/\D/g, '')).not.toContain(bio.phone.replace(/\D/g, '').slice(-9));
    expect(json).not.toMatch(/givat\s*shmuel|גבעת שמואל/i);
    expect(json).not.toMatch(/[–—]/);
    expect(json).not.toMatch(/combat medic/i);
  });

  it('cannot close its script element early', () => {
    const script = structuredDataScript({ name: '</script><script>alert(1)</script>' });
    expect(script.match(/<\/script>/g)).toHaveLength(1);
    expect(JSON.parse(script.replace(/^<script[^>]*>|<\/script>$/g, ''))).toEqual({
      name: '</script><script>alert(1)</script>',
    });
  });
});

describe('project copy', () => {
  it('opens every description with one quotable sentence that names the project', () => {
    for (const p of projects) {
      const lead = leadSentence(p.description);
      expect(lead, p.id).toMatch(/\.$/);
      expect(lead.length, p.id).toBeLessThanOrEqual(260);
      expect(lead.toLowerCase(), p.id).toContain(splitTitle(p.title).name.toLowerCase());
      expect(lead, p.id).toMatch(/ is (a|an|this) /);
    }
  });

  it('keeps teamSize in step with the "team of N" wording', () => {
    for (const p of projects) {
      const says = p.description.match(/team[ -]of[ -](\d+)/i);
      expect(says ? Number(says[1]) : undefined, p.id).toBe(p.teamSize);
    }
  });
});

describe('crawler files', () => {
  it('lists the page and the CV in the sitemap, with lastmod when known', () => {
    const xml = sitemapXml({ '/': '2026-10-09' });
    for (const path of SITEMAP_PATHS) expect(xml).toContain(`<loc>${SITE_URL}${path}</loc>`);
    expect(xml).toContain('<lastmod>2026-10-09</lastmod>');
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
    expect(new DOMParser().parseFromString(xml, 'application/xml').querySelector('parsererror')).toBeNull();
  });

  it('writes an llms.txt with every project, the profiles and no private details', () => {
    const txt = llmsTxt();
    expect(txt.startsWith(`# ${bio.name} (${bio.nameHe})`)).toBe(true);
    for (const p of projects) expect(txt).toContain(`[${p.title}](${projectAnchor(p)})`);
    expect(txt).toContain(bio.linkedin);
    expect(txt).toContain(bio.github);
    expect(txt.replace(/\D/g, '')).not.toContain(bio.phone.replace(/\D/g, '').slice(-9));
    expect(txt).not.toMatch(/[–—]/);
  });

  it('robots.txt welcomes search engines and AI crawlers and points at the sitemap', () => {
    const robots = read('public/robots.txt');
    for (const bot of ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'Bingbot', 'Googlebot', 'OAI-SearchBot']) {
      expect(robots).toMatch(new RegExp(`^User-agent: ${bot}$`, 'm'));
    }
    expect(robots).not.toMatch(/^Disallow: \/\s*$/m);
    expect(robots).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  });
});

describe('prerender entry', () => {
  const realMatchMedia = window.matchMedia;
  beforeAll(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }));
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    window.matchMedia = realMatchMedia;
  });

  // The live page is option F (src/options/f): a stop per main project, then the rest.
  it('renders the whole page to static HTML: one h1, every section and project', async () => {
    const { render } = await import('../entry-server');
    const html = render();
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    for (const id of ['main', 'more', 'about', 'skills', 'contact']) expect(html).toContain(`id="${id}"`);
    for (const p of projects) {
      if (p.tier === 'main') expect(html).toContain(`id="project-${p.id}"`);
      expect(html).toContain(splitTitle(p.title).name.replace(/&/g, '&amp;'));
    }
  });
});

describe('/eeg page (dist/eeg.html)', () => {
  it('rewrites the home head into the project page head', async () => {
    const { EEG_HEAD, rewriteHead } = await import('./eegPage');
    const doc = new DOMParser().parseFromString(rewriteHead(read('index.html'), EEG_HEAD), 'text/html');
    expect(doc.title).toBe(EEG_HEAD.title);
    expect(meta(doc, 'meta[name="description"]')).toBe(EEG_HEAD.description);
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${SITE_URL}/eeg`);
    expect(meta(doc, 'meta[property="og:url"]')).toBe(`${SITE_URL}/eeg`);
    expect(meta(doc, 'meta[property="og:type"]')).toBe('website');
    expect(meta(doc, 'meta[property="og:image"]')).toBe(EEG_HEAD.image.url);
    expect(meta(doc, 'meta[name="twitter:title"]')).toBe(EEG_HEAD.title);
    expect(doc.querySelector('meta[property^="profile:"]')).toBeNull();
    // The dark page must not flash the home page's blue browser bar while it loads.
    expect(meta(doc, 'meta[name="theme-color"]')).toBe(EEG_HEAD.themeColor);
    expect(EEG_HEAD.themeColor).toMatch(/^#[0-9a-f]{6}$/);
    // The home page's pixel font is not preloaded here; the page's own fonts still are.
    const preloads = [...doc.querySelectorAll('link[rel="preload"][as="font"]')].map(l => l.getAttribute('href'));
    expect(preloads).not.toContain('/fonts/press-start-2p-latin-400.woff2');
    expect(preloads).toContain('/fonts/ibm-plex-mono-latin-500.woff2');
    // The boot card is the project's, crediting the whole team, not Roy's job card.
    const boot = doc.getElementById('boot')!;
    expect(boot.hasAttribute('data-nosnippet')).toBe(true);
    expect(boot.textContent).toContain('EEG Tug of War');
    expect(boot.textContent).not.toMatch(/resume|Full-Stack/i);
    for (const name of ['Peleg Abraham-Oz', 'Yehonatan Erez', 'Roy Carmelli']) {
      expect(boot.textContent).toContain(name);
      expect(meta(doc, 'meta[name="author"]')).toContain(name);
    }
    expect(boot.nextElementSibling?.id).toBe('root');
    expect(EEG_HEAD.description.length).toBeLessThanOrEqual(170);
    expect(`${EEG_HEAD.title} ${EEG_HEAD.description}`).not.toMatch(/[–—]/);
  });

  it('fails loudly when the template lost a tag it rewrites', async () => {
    const { EEG_HEAD, rewriteHead } = await import('./eegPage');
    expect(() => rewriteHead(read('index.html').replace(/<link rel="canonical"[^>]*>/, ''), EEG_HEAD)).toThrow(/canonical/);
  });

  it('has JSON-LD for the page and the project whose references all resolve', async () => {
    const { eegStructuredData } = await import('./eegPage');
    const nodes = eegStructuredData({ dateModified: '2026-12-07' })['@graph'] as Node[];
    const ids = new Set(nodes.map(n => n['@id']).filter(Boolean));
    const refs = JSON.stringify(nodes).match(/"@id":"[^"]+"/g)!.map(r => r.slice('"@id":"'.length, -1));
    for (const ref of refs) expect(ids, ref).toContain(ref);
    const project = nodes.find(n => n['@id'] === IDS.project('eeg-tug-of-war'))!;
    expect(project).toMatchObject({ '@type': 'SoftwareSourceCode', url: `${SITE_URL}/eeg`, codeRepository: 'https://github.com/yehogits/EEGgames' });
    expect(project.contributor).toHaveLength(3);
    const video = nodes.find(n => n['@type'] === 'VideoObject')!;
    expect(video).toMatchObject({ contentUrl: `${SITE_URL}/assets/eeg/tug-of-war-demo.mp4`, duration: 'PT43S' });
    expect(JSON.stringify(nodes)).not.toMatch(/[–—]|combat medic/i);
  });

  it('is in the sitemap and llms.txt, and its project card links it', () => {
    expect(SITEMAP_PATHS).toContain('/eeg');
    expect(sitemapXml()).toContain(`<loc>${SITE_URL}/eeg</loc>`);
    expect(llmsTxt()).toContain(`[page](${SITE_URL}/eeg)`);
    expect(projects.find(p => p.id === 'eeg-tug-of-war')).toMatchObject({ page: '/eeg', teamSize: 3 });
  });

  it('prerenders with one h1 and the playable game', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
    const { renderEeg } = await import('../entry-server');
    const html = renderEeg();
    vi.unstubAllGlobals();
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    // The headline is split into word spans for its entrance; read it as text.
    expect(html.replace(/<[^>]+>/g, '')).toContain('Tug of war with your brain');
    expect(html).toContain('role="meter"');
  });
});
