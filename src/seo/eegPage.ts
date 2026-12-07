import { bio } from '../data/bio';
import { projects } from '../data/projects';
import { EEG_PAGE, EEG_PATH, EEG_THEME_COLOR, EEG_VIDEO, TEAM } from '../eeg/content';
import type { Project } from '../types/index';
import { IDS, personNode, projectNode } from './structuredData';
import { siteUrl, SITE_URL } from './site';

/**
 * The /eeg page's own head and JSON-LD. The build (scripts/seo/prerender.mjs) writes it as
 * dist/eeg.html from the same index.html template as the home page, so only the tags that
 * describe a different page are swapped; icons, fonts, the theme script and the boot card stay.
 */

export function eegProject(): Project {
  const project = projects.find(p => p.page === EEG_PATH);
  if (!project) throw new Error(`no project in src/data/projects.ts has page "${EEG_PATH}"`);
  return project;
}

export interface PageHead {
  title: string;
  description: string;
  /** Absolute canonical URL. */
  url: string;
  image: { url: string; width: number; height: number; type: string; alt: string };
  /** The browser bar colour before the app runs; the template's is the home page's sky. */
  themeColor?: string;
  /** Font preloads in the template that this page never uses (each must be there, or the build fails). */
  dropPreloads?: readonly string[];
  /** Replaces the meta author (the template's is Roy alone). */
  author?: string;
  /** The page's own boot card body (the template's is Roy's job card), shown if the app is slow or fails. */
  boot?: string;
}

export const EEG_HEAD: PageHead = {
  title: EEG_PAGE.title,
  description: EEG_PAGE.description,
  url: siteUrl(EEG_PATH),
  image: { url: siteUrl(EEG_PAGE.image.path), width: EEG_PAGE.image.width, height: EEG_PAGE.image.height, type: EEG_PAGE.image.type, alt: EEG_PAGE.image.alt },
  themeColor: EEG_THEME_COLOR,
  // The pixel font is the home page's; /eeg would download it for nothing.
  dropPreloads: ['/fonts/press-start-2p-latin-400.woff2'],
  author: teamNames(),
  // A team page: Roy's job card here broke the even credit, and its pixel title used the dropped font.
  boot: [
    `<p class="boot-role" style="font-size: 24px">EEG Tug of War</p>`,
    `<p>A neurofeedback game by ${teamNames()}.</p>`,
    `<a href="${EEG_VIDEO.src}">Watch the demo video</a>`,
    '<p class="boot-note">Loading the page...</p>',
  ].join('\n      '),
};

/** "A, B and C", in the team's own order. */
function teamNames(): string {
  const names = TEAM.map(m => m.name);
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function replaceOne(html: string, pattern: RegExp, replacement: string, what: string): string {
  const matches = html.match(new RegExp(pattern.source, 'g'));
  if (matches?.length !== 1) throw new Error(`page head: expected exactly one ${what}, found ${matches?.length ?? 0}`);
  return html.replace(pattern, replacement);
}

/** Swaps one `<meta name|property="key" content="...">` value. */
function setMeta(html: string, key: string, value: string): string {
  const pattern = new RegExp(`(<meta (?:name|property)="${key.replace(/[.:]/g, '\\$&')}" content=")[^"]*(")`);
  return replaceOne(html, pattern, `$1${escapeAttr(value)}$2`, `${key} meta tag`);
}

/**
 * index.html's head rewritten for another page of the site. Fails loudly (and with it the build)
 * if a tag it expects is missing or doubled, so the template and this list cannot drift apart.
 */
export function rewriteHead(html: string, head: PageHead): string {
  let out = replaceOne(html, /<title>[^<]*<\/title>/, `<title>${escapeAttr(head.title)}</title>`, '<title>');
  out = replaceOne(out, /(<link rel="canonical" href=")[^"]*(")/, `$1${escapeAttr(head.url)}$2`, 'canonical link');
  out = setMeta(out, 'description', head.description);
  // A project page, not a profile: the profile:* tags belong to the home page only.
  out = setMeta(out, 'og:type', 'website');
  out = out.replace(/\s*<meta property="profile:[^"]+" content="[^"]*" \/>/g, '');
  if (head.themeColor) out = setMeta(out, 'theme-color', head.themeColor);
  for (const href of head.dropPreloads ?? []) {
    const pattern = new RegExp(`\\s*<link rel="preload" as="font"[^>]*href="${href.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}"[^>]*>`);
    out = replaceOne(out, pattern, '', `preload of ${href}`);
  }
  if (head.author) out = setMeta(out, 'author', head.author);
  if (head.boot) {
    out = replaceOne(out, /(<div id="boot" data-nosnippet>)[\s\S]*?(<\/div>)/, `$1\n      ${head.boot}\n    $2`, 'boot card');
  }
  for (const [key, value] of [
    ['og:url', head.url],
    ['og:title', head.title],
    ['og:description', head.description],
    ['og:image', head.image.url],
    ['og:image:width', String(head.image.width)],
    ['og:image:height', String(head.image.height)],
    ['og:image:type', head.image.type],
    ['og:image:alt', head.image.alt],
    ['twitter:title', head.title],
    ['twitter:description', head.description],
    ['twitter:image', head.image.url],
    ['twitter:image:alt', head.image.alt],
  ] as const) {
    out = setMeta(out, key, value);
  }
  return out;
}

const PAGE_ID = `${siteUrl(EEG_PATH)}#page`;

/** JSON-LD for /eeg: the page, the project it is about, and the team who built it. */
export function eegStructuredData({ dateModified }: { dateModified?: string } = {}): Record<string, unknown> {
  const project = eegProject();
  const node = projectNode(project);
  // Every member by name, Roy by his Person node, so the team credit is the same in the data.
  const team = TEAM.map(member => (member.name === bio.name ? { '@id': IDS.person } : { '@type': 'Person', name: member.name, ...(member.links[0] && { url: member.links[0].href }) }));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': IDS.website, url: `${SITE_URL}/`, name: bio.name, inLanguage: 'en' },
      {
        '@type': 'WebPage',
        '@id': PAGE_ID,
        url: EEG_HEAD.url,
        name: EEG_HEAD.title,
        description: EEG_HEAD.description,
        inLanguage: 'en',
        isPartOf: { '@id': IDS.website },
        about: { '@id': node['@id'] },
        primaryImageOfPage: { '@type': 'ImageObject', url: EEG_HEAD.image.url, width: EEG_HEAD.image.width, height: EEG_HEAD.image.height },
        ...(dateModified && { dateModified }),
        breadcrumb: {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: bio.name, item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'EEG Tug of War', item: EEG_HEAD.url },
          ],
        },
      },
      personNode(),
      { ...node, contributor: team, image: EEG_HEAD.image.url, isPartOf: { '@id': PAGE_ID } },
      {
        '@type': 'VideoObject',
        '@id': `${PAGE_ID.replace('#page', '')}#video`,
        name: EEG_VIDEO.name,
        description: EEG_VIDEO.description,
        thumbnailUrl: siteUrl(EEG_VIDEO.poster.path),
        contentUrl: siteUrl(EEG_VIDEO.src),
        uploadDate: EEG_VIDEO.uploadDate,
        duration: EEG_VIDEO.duration,
        inLanguage: 'en',
        about: { '@id': node['@id'] },
        isPartOf: { '@id': PAGE_ID },
      },
    ],
  };
}
