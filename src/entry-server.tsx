import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import LiveSite from './options/f/LiveSite';
import EegPage from './eeg/EegPage';
import { AppProviders } from './AppProviders';

/**
 * Build-time entry (scripts/seo/prerender.mjs): renders the page to static HTML so crawlers
 * that never run JavaScript (Bing's first pass, GPTBot, ClaudeBot, PerplexityBot) read the
 * same content visitors do. Same tree as main.tsx at "/" (option F), minus the analytics beacon.
 */
export function render(): string {
  return renderToString(
    <StrictMode>
      <AppProviders>
        <LiveSite />
      </AppProviders>
    </StrictMode>,
  );
}

/** /eeg, written to dist/eeg.html (vercel.json rewrites /eeg to it). Same tree as main.tsx there. */
export function renderEeg(): string {
  return renderToString(
    <StrictMode>
      <AppProviders>
        <EegPage />
      </AppProviders>
    </StrictMode>,
  );
}

export { structuredData, structuredDataScript } from './seo/structuredData';
export { EEG_HEAD, eegStructuredData, rewriteHead } from './seo/eegPage';
export { EEG_PATH } from './eeg/content';
export { sitemapXml, llmsTxt, SITEMAP_PATHS } from './seo/crawlerFiles';
export { SITE_TITLE, SITE_DESCRIPTION, SITE_URL, OG_IMAGE } from './seo/site';
export { PRERENDERED_ATTR } from './seo/prerenderMarker';
