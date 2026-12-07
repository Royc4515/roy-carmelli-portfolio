import { bio } from '../data/bio';

/**
 * Copy and settings for the EEG Tug of War page at /eeg. A team project: the page says "we"
 * throughout and credits the three of us evenly.
 * Every claim here is backed by github.com/yehogits/EEGgames (tug_of_war/README.md).
 */

export const EEG_PATH = '/eeg';
/** The page ground (--x-bg, oklch(12.5% 0.008 150)) in hex, for the browser bar's theme-color. */
export const EEG_THEME_COLOR = '#050705';
export const EEG_REPO = 'https://github.com/yehogits/EEGgames';

export const EEG_PAGE = {
  /** <title> and og:title. */
  title: `EEG Tug of War - an EEG game for training focus | ${bio.name}`,
  /** Meta and OG description: short enough (~160 characters) to show whole in a search result. */
  description:
    'Tug of war with your brain: an EEG neurofeedback game for training focus, built in one day by a team of 3 at Bar-Ilan. Play the browser version.',
  /** The share card: the hero scene, cut to the 1.91:1 that social apps show uncropped. A new
   *  picture gets a new file name, since those apps cache by URL. */
  image: { path: '/assets/eeg/og-eeg.jpg', width: 1200, height: 630, type: 'image/jpeg', alt: 'EEG Tug of War: Pixel Roy and a robot pulling a rope in a pixel-art forest' },
} as const;

export interface ProfileLink {
  label: 'LinkedIn' | 'GitHub' | 'Portfolio';
  /** An absolute URL, or a path on this site (opened in the same tab). */
  href: string;
}

export interface TeamMember {
  name: string;
  /** What this member led; everything else the team built and decided together. */
  role: string;
  /** Public profiles, the main one first (it is also the member's url in the JSON-LD). */
  links: readonly ProfileLink[];
}

/**
 * Credit order as agreed with the team. Roy's card carries his GitHub and the way back to his
 * portfolio too, at his request (Dec 2026): this page lives on his site.
 */
export const TEAM: readonly TeamMember[] = [
  { name: 'Peleg Abraham-Oz', role: 'Led how we measure focus, and the equation', links: [{ label: 'LinkedIn', href: 'https://www.linkedin.com/in/peleg-abraham-oz' }] },
  // No personal link until he says he wants one (Roy, Dec 2026); Peleg's LinkedIn is there by request.
  { name: 'Yehonatan Erez', role: 'Built the engine and the game itself', links: [] },
  {
    name: bio.name,
    role: 'Led real-EEG analysis from open datasets, and the interface',
    links: [
      { label: 'LinkedIn', href: bio.linkedin },
      { label: 'GitHub', href: bio.github },
      { label: 'Portfolio', href: '/' },
    ],
  },
];

export interface VideoChapter {
  label: string;
  /** Seconds into the video. */
  at: number;
}

/**
 * The demo: our desktop game recorded start to finish with its built-in simulated signal (`--sim`),
 * since we have no footage with the headset on. Calibration is sped up 10x, the rounds 2-3x; the
 * corner badge and the first caption say so. The sound is the game's own intro, then a synthesized bed.
 * Chapter times match the cuts in the file, so re-check them whenever the video is re-cut.
 */
export const EEG_VIDEO = {
  src: '/assets/eeg/tug-of-war-demo.mp4',
  /** A frame of the video itself (0:27, mid-round, plots and level showing), so the engineering is
   *  on screen before anyone presses play. The video's own 1150x760, so the box does not letterbox it. */
  poster: { path: '/assets/eeg/demo-poster-game.jpg', width: 1150, height: 760 },
  captions: '/assets/eeg/tug-of-war-demo.en.vtt',
  /** For the page's JSON-LD (ISO 8601). */
  duration: 'PT43S',
  uploadDate: '2026-12-07',
  name: 'EEG Tug of War: the desktop game, start to finish',
  description:
    'Our EEG Tug of War desktop game recorded with its built-in simulated signal: signal check, muscle and rest calibration, a won round with a muscle freeze, and a lost round.',
  chapters: [
    { label: 'Intro', at: 0 },
    { label: 'Calibration', at: 6.55 },
    { label: 'Focus', at: 18.73 },
    { label: 'Muscle freeze', at: 21.2 },
    { label: 'Win and loss', at: 31.28 },
  ] as readonly VideoChapter[],
} as const;

/** The index of the chapter playing at `time` (chapters are in order, the first at 0). */
export function chapterAt(time: number): number {
  let current = 0;
  EEG_VIDEO.chapters.forEach((chapter, i) => {
    if (time >= chapter.at) current = i;
  });
  return current;
}

/** Sprite sheet facts, from `POSES` in tug_of_war/tug_retro.py (sizes in sprite pixels). */
export interface SpriteInfo {
  file: string;
  w: number;
  h: number;
  /** Scale to forest pixels: the source images were cut at different pixel densities. */
  size: number;
  /** x of the body's centre over the feet. */
  anchor: number;
  /** Where the rope is held. */
  hand: readonly [number, number];
}

const sprite = (name: string, w: number, h: number, size: number, anchor: number, hand: [number, number]): SpriteInfo => ({
  file: `/assets/eeg/${name}.png`,
  w,
  h,
  size,
  anchor,
  hand,
});

export const SPRITES = {
  'roy-pull-1': sprite('roy-pull-1', 79, 112, 0.8, 40, [68, 53]),
  'roy-pull-2': sprite('roy-pull-2', 79, 112, 0.8, 40, [70, 52]),
  'roy-win-1': sprite('roy-win-1', 52, 92, 1, 28, [28, 50]),
  'roy-down': sprite('roy-down', 46, 88, 0.97, 23, [31, 59]),
  'robot-pull-1': sprite('robot-pull-1', 107, 133, 0.73, 55, [99, 68]),
  'robot-pull-2': sprite('robot-pull-2', 98, 135, 0.73, 50, [91, 68]),
  'robot-win': sprite('robot-win', 105, 143, 0.73, 54, [80, 100]),
  'robot-lose': sprite('robot-lose', 100, 136, 0.73, 54, [54, 100]),
} as const;

/**
 * The arena in forest pixels: forest.png is 330x154 and, as in the real game, its top 30 rows
 * (canopy) are cut to keep the scene short; a strip of dirt is added under the grass.
 */
export const ARENA = {
  w: 330,
  forestH: 124,
  h: 130,
  /** Where feet stand: the grass line (row 139 of forest.png, minus the 30 cut rows), plus 1. */
  ground: 110,
  center: 165,
  /** Feet of the two players at rope 0, placed so the rope's middle (the flag) is on the centre line. */
  robotX: 100,
  royX: 220,
  /** How far the line-up slides at rope = +-1: the losing side's feet reach the centre line. */
  shift: 65,
} as const;
