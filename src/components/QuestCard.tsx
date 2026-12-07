import { Fragment, useState, type CSSProperties } from 'react';
import type { Project } from '../types/index';
import { PRIVATE_REPO_NOTE } from '../data/projects';
import PixelPanel from './PixelPanel';
import PixelIcon from './PixelIcon';
import ItemSprite, { itemForProject, type ItemScale } from './ItemSprite';
import { Button } from './ui/Button';
import { Chip, ChipList } from './ui/Chip';
import { cx } from './ui/cx';
import '../sections/Projects.css';

/** A real product screenshot shown in a pixel monitor bezel instead of an item. */
export interface QuestScreenshot {
  src: string;
  srcSet: string;
  sizes: string;
  width: number;
  height: number;
  alt: string;
}

/** Screenshots by project id. Every other project shows its inventory item. */
export const QUEST_SCREENSHOTS: Readonly<Record<string, QuestScreenshot>> = {
  'ai-sidebar': {
    src: '/assets/projects/aside-1280.webp',
    srcSet: '/assets/projects/aside-640.webp 640w, /assets/projects/aside-1280.webp 1280w',
    // Short laptop screens: 5/12 of the card · lg: 7/12 of the card minus the backdrop
    // margins · md: full card · mobile: full width.
    sizes:
      '(min-width: 1024px) and (max-height: 960px) 400px, (min-width: 1024px) 540px, (min-width: 768px) 656px, calc(100vw - 80px)',
    width: 1280,
    height: 720,
    alt: 'Aside landing page: "Every AI model. One sidebar." beside a preview of the sidebar open next to a web page.',
  },
  'nechita-raka': {
    src: '/assets/projects/nechita-raka-1280.webp',
    srcSet: '/assets/projects/nechita-raka-640.webp 640w, /assets/projects/nechita-raka-1280.webp 1280w',
    // A standard main card: one of the two columns under the feature card from 768px, full
    // width on phones.
    sizes: '(min-width: 1024px) 540px, (min-width: 768px) 50vw, calc(100vw - 80px)',
    width: 1280,
    height: 720,
    alt: 'Nechita Raka home page in Hebrew: the parachute mascot, a search box, the guides, links and calendar tabs, and the academic-year timeline showing week 1 of semester A.',
  },
  'leet-for-berger': {
    src: '/assets/projects/leet-for-berger-1280.webp',
    srcSet: '/assets/projects/leet-for-berger-640.webp 640w, /assets/projects/leet-for-berger-1280.webp 1280w',
    // A standard main card, like Nechita Raka's.
    sizes: '(min-width: 1024px) 540px, (min-width: 768px) 50vw, calc(100vw - 80px)',
    width: 1280,
    height: 720,
    alt: 'Leet-For-Berger problem map: 26 topics and 225 problems laid out in six tiers, from Arrays & Hashing to Advanced Graphs, with the next problem on the learning path.',
  },
};

/**
 * Screenshots for side quests, shown inside the quest log. A side card has no visual band (its
 * rows line up across the side list through subgrid), so the shot waits in "Details"; with the
 * log closed the lazy image is `display: none` and never downloads.
 */
export const QUEST_LOG_SCREENSHOTS: Readonly<Record<string, QuestScreenshot>> = {
  'wolt-clone': {
    src: '/assets/projects/wolt-clone-1280.webp',
    srcSet: '/assets/projects/wolt-clone-640.webp 640w, /assets/projects/wolt-clone-1280.webp 1280w',
    // Short laptop screens: one full-width card per row · lg: a third of the 1120px list ·
    // from 640px: half the list · phones: full width.
    sizes:
      '(min-width: 1024px) and (max-height: 960px) 640px, (min-width: 1024px) 320px, (min-width: 640px) 45vw, calc(100vw - 80px)',
    width: 1280,
    height: 880,
    alt: 'Wolt Clone home page in dark theme: food category tiles, a Promoted row and an All Restaurants row of restaurant cards with delivery fees, times and ratings.',
  },
};

export type QuestCardLayout = 'feature' | 'standard';

export interface QuestCardProps {
  project: Project;
  /**
   * `feature`: the lead main quest; visual left (7/12) and text right (5/12) from 1024px.
   * `standard` (default): visual on top. Side quests ignore it.
   * On short laptop screens every card is one full-width row, visual 5/12 and text 7/12
   * (see Projects.css).
   */
  layout?: QuestCardLayout;
  className?: string;
}

const questTitleId = (project: Project) => `quest-${project.id}-title`;
const questLogId = (project: Project) => `quest-${project.id}-log`;

/** Accessible names for the external links: visible label first, then the project. */
export function liveLabel(title: string): string {
  return `Live demo: ${title} (opens in a new tab)`;
}

export function codeLabel(title: string): string {
  return `Code on GitHub: ${title} (opens in a new tab)`;
}

/**
 * Splits "Aside - AI Sidebar" into a name and a subtitle so a long pixel title never breaks
 * mid-phrase. Titles without " - " have no subtitle.
 */
export function splitTitle(title: string): { name: string; subtitle?: string } {
  const at = title.indexOf(' - ');
  if (at <= 0) return { name: title };
  const subtitle = title.slice(at + 3).trim();
  return subtitle ? { name: title.slice(0, at), subtitle } : { name: title };
}

/**
 * "Java game · 2025", with the last word held to the year so it never wraps alone. A kind
 * joined by " + " ("Website + engine") is one unit instead: its words hold together, so no
 * line ends on a dangling "+", and a narrow card breaks before the dot.
 */
export function metaLine({ kind, year }: Pick<Project, 'kind' | 'year'>): string {
  if (kind.includes(' + ')) return `${kind.replace(/ \+ /g, '\u00a0+\u00a0')} ·\u00a0${year}`;
  return `${kind}\u00a0·\u00a0${year}`;
}

type Surface = 'paper' | 'wood';

export { PRIVATE_REPO_NOTE };

/** Tech chips shown before the `+N` chip, on every quest card. */
const CHIP_MAX = 4;

/**
 * The `+N` chip's character count ("+10" is 3) for Projects.css, which reserves exactly that
 * room on the chip before it so the two wrap together and the `+N` never takes a row alone.
 */
function chipListStyle(tech: readonly string[]): CSSProperties | undefined {
  const more = tech.length - CHIP_MAX;
  return more > 0 ? ({ '--chip-more-chars': String(more).length + 1 } as CSSProperties) : undefined;
}

const SLOT_SIZE: Record<ItemScale, 'sm' | 'md' | 'lg' | 'xl'> = { 1: 'sm', 2: 'md', 4: 'lg', 6: 'xl' };

/** An inventory item in its inset plate (surface-sunken well with a 2px border-subtle line). */
export function ItemSlot({ project, scale, className }: { project: Project; scale: ItemScale; className?: string }) {
  const item = itemForProject(project.id);
  if (!item) return null;
  return (
    <span className={cx('item-slot', `item-slot--${SLOT_SIZE[scale]}`, className)}>
      <ItemSprite name={item} scale={scale} className="item-slot__sprite" />
    </span>
  );
}

function TierTag({ tier, surface }: { tier: 'main' | 'side'; surface: Surface }) {
  return (
    <span className={cx('quest-tag text-label', surface === 'paper' ? 'quest-tag--paper' : 'quest-tag--wood')}>
      <PixelIcon name="star" size={12} />
      <span className="quest-tag__label">{tier === 'main' ? 'Main quest' : 'Side quest'}</span>
    </span>
  );
}

function StatusChip({ surface }: { surface: Surface }) {
  return (
    <Chip tone="accent" surface={surface === 'paper' ? 'paper' : 'dark'} className="gap-2 uppercase">
      <span className="size-2 flex-none bg-accent" aria-hidden="true" />
      In development
    </Chip>
  );
}

function QuestMeta({ project, surface }: { project: Project; surface: Surface }) {
  return (
    <p className={cx('text-hud uppercase', surface === 'paper' ? 'text-ink-muted' : 'text-fg-subtle')}>
      {metaLine(project)}
    </p>
  );
}

/**
 * The pixel title (an H4: Projects puts the tier headings at H3), with anything after " - "
 * as a Plex subtitle line. The accessible name stays the full title (a visually hidden " - "
 * joins the two).
 */
function QuestTitle({
  id,
  title,
  nameClass,
  subtitleClass,
  className,
}: {
  id: string;
  title: string;
  nameClass: string;
  subtitleClass: string;
  className?: string;
}) {
  const { name, subtitle } = splitTitle(title);
  return (
    <h4 id={id} className={cx('[overflow-wrap:break-word]', className)}>
      <span className={cx('block', nameClass)}>{name}</span>
      {subtitle && (
        <>
          {/* The spaces live outside the hidden span so name computation keeps them. */}{' '}
          <span className="sr-only">-</span>{' '}
          <span className={cx('quest-subtitle mt-1 block font-sans font-semibold', subtitleClass)}>
            {subtitle}
          </span>
        </>
      )}
    </h4>
  );
}

/** The screenshot in a monitor: 4px ink screen frame inside a 4px wood casing with a chin. */
function Monitor({ shot }: { shot: QuestScreenshot }) {
  return (
    <div className="quest-monitor">
      <img
        src={shot.src}
        srcSet={shot.srcSet}
        sizes={shot.sizes}
        width={shot.width}
        height={shot.height}
        alt={shot.alt}
        loading="lazy"
        decoding="async"
        className="block h-auto w-full"
      />
    </div>
  );
}

/**
 * Dotted backdrop holding the screenshot (feature) or the item at x6 (standard). Below 1600px
 * Projects.css draws the item at x4 in a shorter band (still an integer scale of the SVG),
 * except on short laptop screens, where the backdrop is the card's tall left well (x6).
 */
function QuestVisual({ project, layout }: { project: Project; layout: QuestCardLayout }) {
  const shot = QUEST_SCREENSHOTS[project.id];
  return (
    <div
      className={cx(
        'quest-visual relative grid place-items-center overflow-hidden bg-bg px-dots',
        shot ? 'quest-visual--screen' : 'quest-visual--item',
        layout === 'feature' && 'quest-visual--feature',
      )}
    >
      {shot ? <Monitor shot={shot} /> : <ItemSlot project={project} scale={6} className="relative" />}
    </div>
  );
}

/**
 * Live · Code · Details (the quest log toggle). Main quests keep them on one row; side quests (too narrow for
 * three arcade buttons) put the links on one row and the quest log on the next, the same in
 * every card so the rows line up (`stacked`). Projects.css also stacks the two side-by-side
 * main quests between 768 and 1023px. Below 640px every card uses two equal columns: Live ·
 * Code with Details on the row under them (`quest-actions--pair`), or Code · Details.
 */
function QuestActions({
  project,
  open,
  onToggle,
  stacked,
}: {
  project: Project;
  open: boolean;
  onToggle: () => void;
  stacked: boolean;
}) {
  const links = (
    <>
      {project.page && (
        // A page on this site: same tab.
        <Button href={project.page} size="sm" aria-label={`Play and read more: ${project.title}`}>
          Play
        </Button>
      )}
      {project.live && (
        <Button
          href={project.live}
          external
          size="sm"
          trailingIcon={<PixelIcon name="external" size={12} />}
          aria-label={liveLabel(project.title)}
        >
          Live
        </Button>
      )}
      {project.github ? (
        <Button
          href={project.github}
          external
          variant="secondary"
          size="sm"
          leadingIcon={<PixelIcon name="code" size={12} />}
          aria-label={codeLabel(project.title)}
        >
          Code
        </Button>
      ) : (
        // A main quest with no Code button read as hiding something; say why it is missing.
        <p className="quest-private text-hud uppercase">{PRIVATE_REPO_NOTE}</p>
      )}
    </>
  );
  const log = (
    <Button
      variant="ghost"
      aria-expanded={open}
      aria-controls={questLogId(project)}
      aria-label={`Details: ${project.title}`}
      onClick={onToggle}
      trailingIcon={<PixelIcon name="chevron" size={12} className="quest-log-chevron" />}
      className="quest-log-toggle"
    >
      Details
    </Button>
  );
  // The links wrapper is `display: contents` when everything shares one row.
  return (
    <div
      className={cx(
        'quest-actions',
        stacked && 'quest-actions--stacked',
        (project.live || project.page) && project.github && 'quest-actions--pair',
      )}
    >
      <div className="quest-actions__links">{links}</div>
      {log}
    </div>
  );
}

/** A paragraph of the quest log holds at most this many characters (about four lines). */
const LOG_PARAGRAPH_MAX = 360;

/**
 * Splits a project description into short paragraphs: the opening sentence alone (it is the
 * quotable "<Name> is a ..." line), then the rest in groups of whole sentences. A description
 * used to render as one block of up to 2,000 characters, which nobody reads.
 * A sentence ends at ". " before a capital, so "chrome.storage.local" and "e.g. this" stay whole.
 * Joining the parts with a space gives back the original text.
 */
export function descriptionParagraphs(description: string): string[] {
  const sentences = description.trim().split(/(?<=[.!?])\s+(?=[A-Z])/);
  const [lead, ...rest] = sentences;
  const paragraphs: string[] = lead ? [lead] : [];
  let current = '';
  for (const sentence of rest) {
    if (current && current.length + 1 + sentence.length > LOG_PARAGRAPH_MAX) {
      paragraphs.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) paragraphs.push(current);
  return paragraphs;
}

function QuestLog({ project, open, surface }: { project: Project; open: boolean; surface: Surface }) {
  const shot = QUEST_LOG_SCREENSHOTS[project.id];
  const paragraphs = descriptionParagraphs(project.description);
  return (
    <div
      id={questLogId(project)}
      hidden={!open}
      className={cx('quest-log', surface === 'paper' ? 'quest-log--paper' : 'quest-log--wood')}
    >
      {shot && (
        <img
          src={shot.src}
          srcSet={shot.srcSet}
          sizes={shot.sizes}
          width={shot.width}
          height={shot.height}
          alt={shot.alt}
          loading="lazy"
          decoding="async"
          className="quest-log__shot mb-4 block h-auto w-full"
        />
      )}
      <div className="quest-log__text text-body">
        {paragraphs.map((text, i) => (
          <Fragment key={text.slice(0, 32)}>
            {/* The space keeps the log's text equal to the description (tests, copy-paste). */}
            {i > 0 && ' '}
            <p className={i === 0 ? 'font-semibold' : undefined}>{text}</p>
          </Fragment>
        ))}
      </div>
      {/* The card shows CHIP_MAX chips and a `+N`; the full stack lives here, readable on touch too. */}
      <p className="quest-log__tech mt-3 max-w-[68ch] text-hud">
        <span className="uppercase">Built with:</span> {project.tech.join(' · ')}
      </p>
    </div>
  );
}

/**
 * A project as a quest card (SPEC §4 Projects). Main quests are parchment cards with a
 * visual (screenshot or item showcase), highlights and the full action row; side quests are
 * compact wood cards with the item in a slot. Both end with a "Details" disclosure (the quest log) that
 * holds the full description.
 *
 * The card's parts are direct children of the article (a side quest's head and title sit in a
 * `display: contents` wrapper), so a parent grid can align them across cards with
 * `grid-rows-subgrid` (see Projects.css). On short laptop screens the same parts form one
 * full-width row per card: visual (or a side quest's head and title) on the left, text on the
 * right, in unchanged reading order.
 */
export default function QuestCard({ project, layout = 'standard', className }: QuestCardProps) {
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen(o => !o);
  const titleId = questTitleId(project);

  if (project.tier === 'main') {
    const body = (
      <>
        <div className="quest-row quest-row--meta">
          <TierTag tier="main" surface="paper" />
          <QuestMeta project={project} surface="paper" />
          {project.status === 'in-development' && <StatusChip surface="paper" />}
        </div>
        <QuestTitle
          id={titleId}
          title={project.title}
          className="quest-title text-ink"
          // Short laptop screens: the subtitle follows the name on its line (it wraps whole).
          nameClass={cx(
            layout === 'feature' ? 'text-display-m' : 'text-display-s lg:text-display-m',
            'short:inline',
          )}
          // On the type scale: body (16), then body-l (18) from md on the lead card, lg on the
          // others (semibold again there: body-l sets its own weight).
          subtitleClass={cx(
            'text-body text-ink-muted short:mt-0 short:ml-2 short:inline-block',
            layout === 'feature' ? 'md:text-body-l md:font-semibold' : 'lg:text-body-l lg:font-semibold',
          )}
        />
        <p className="quest-tagline text-body text-ink">{project.tagline}</p>
        {/* Below 640px only the lead card keeps its highlights (the quest log restates them). */}
        <ul
          role="list"
          className={cx('quest-highlights', layout !== 'feature' && 'quest-highlights--secondary')}
        >
          {(project.highlights ?? []).map(h => (
            <li key={h} className="flex gap-3 text-body text-ink">
              {/* One body line tall, so the bullet centres on the first line. */}
              <span className="flex h-[1.625rem] flex-none items-center text-ink-muted" aria-hidden="true">
                <PixelIcon name="play" size={12} />
              </span>
              <span>{h}</span>
            </li>
          ))}
        </ul>
        <ChipList
          items={project.tech}
          accentCount={0}
          max={CHIP_MAX}
          surface="paper"
          aria-label="Built with"
          className="quest-chips"
          style={chipListStyle(project.tech)}
        />
        <QuestActions project={project} open={open} onToggle={toggle} stacked={false} />
        {layout !== 'feature' && <QuestLog project={project} open={open} surface="paper" />}
      </>
    );

    return (
      <PixelPanel
        as="article"
        variant="paper"
        elevation={2}
        aria-labelledby={titleId}
        className={cx('quest-card quest-card--main', `quest-card--${layout}`, className)}
      >
        <QuestVisual project={project} layout={layout} />
        {layout === 'feature' ? (
          <>
            <div className="quest-body">{body}</div>
            {/* Outside the text column: from 1024px the open log spans the whole card under the
                screenshot (Projects.css), instead of stretching a 5/12 column to 1,000px. */}
            <QuestLog project={project} open={open} surface="paper" />
          </>
        ) : (
          body
        )}
      </PixelPanel>
    );
  }

  return (
    <PixelPanel
      as="article"
      variant="wood"
      elevation={1}
      aria-labelledby={titleId}
      className={cx('quest-card quest-card--side', className)}
    >
      {/* Head and title: `display: contents` (they are rows of the side list's subgrid)
          except on short laptop screens, where they form the card's left column. */}
      <div className="quest-id">
        <div className="quest-row quest-row--head">
          <ItemSlot project={project} scale={2} />
          {/* No min-w-0: the tag never shrinks, so on a narrow card this block wraps under the slot. */}
          <div className="flex flex-1 flex-col items-start gap-2">
            <TierTag tier="side" surface="wood" />
            <QuestMeta project={project} surface="wood" />
          </div>
        </div>
        <QuestTitle
          id={titleId}
          title={project.title}
          className="quest-title text-fg"
          nameClass="text-display-s"
          subtitleClass="text-body text-accent-fg"
        />
      </div>
      <div className="quest-tagline flex flex-col items-start gap-3">
        {project.status === 'in-development' && <StatusChip surface="wood" />}
        <p className="text-body text-fg">{project.tagline}</p>
      </div>
      <ChipList
        items={project.tech}
        accentCount={0}
        max={CHIP_MAX}
        aria-label="Built with"
        className="quest-chips"
        style={chipListStyle(project.tech)}
      />
      <QuestActions project={project} open={open} onToggle={toggle} stacked />
      <QuestLog project={project} open={open} surface="wood" />
    </PixelPanel>
  );
}

/**
 * One research log: a compact list row with the item (x1, x2 from 640px), kind · year, the
 * title, tagline and its Live and Code links. Render inside a `<ul>`. The parts are direct children of the
 * row so Projects.css can place them: below 640px the link is a 48px icon button beside the
 * meta line and title; from 640px it is a labelled button on the right.
 */
export function ResearchLogItem({ project }: { project: Project }) {
  return (
    <li className="research-log">
      <ItemSlot project={project} scale={1} className="research-log__item" />
      <p className="research-log__meta text-hud uppercase text-fg-subtle">{metaLine(project)}</p>
      <QuestTitle
        id={questTitleId(project)}
        title={project.title}
        className="research-log__title text-fg"
        nameClass="text-display-s"
        subtitleClass="text-body text-accent-fg"
      />
      <p className="research-log__tagline max-w-[68ch] text-body text-fg-muted">{project.tagline}</p>
      {(project.live || project.github) && (
        <div className="research-log__actions">
          {project.live && (
            <Button
              href={project.live}
              external
              size="sm"
              leadingIcon={<PixelIcon name="external" size={24} className="research-log__icon" />}
              aria-label={liveLabel(project.title)}
              className="research-log__action"
            >
              Live
            </Button>
          )}
          {project.github && (
            <Button
              href={project.github}
              external
              variant="secondary"
              size="sm"
              // 24px for the icon-only button, drawn at 12px next to the label (both integer scales).
              leadingIcon={<PixelIcon name="code" size={24} className="research-log__icon" />}
              aria-label={codeLabel(project.title)}
              className="research-log__action"
            >
              Code
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
