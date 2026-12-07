import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import '@fontsource-variable/bricolage-grotesque/wdth.css';
import { OptionShell } from '../options/shared/OptionShell';
import { ArrowUpRight, Github } from '../options/shared/icons';
import { mainProjects } from '../options/shared/content';
import { chapterAt, EEG_PAGE, EEG_REPO, EEG_THEME_COLOR, EEG_VIDEO, TEAM } from './content';
import { Devices } from './Devices';
import { holdHandlers, prefersReducedMotion, useReveal } from './motion';
import { HeroScene } from './HeroScene';
import { Scope, type ScopeMode } from './Scope';
import { TugOfWar } from './TugOfWar';
import '../options/f/f.css';
import './eeg.css';

/** The home page's Work section: the first project's station. */
const WORK_HREF = `/#project-${mainProjects[0].id}`;


function ExternalIcon() {
  return (
    <>
      <ArrowUpRight className="eeg-btn__icon" />
      <span className="opt-sr"> (opens in a new tab)</span>
    </>
  );
}

function Logo() {
  return (
    <svg className="eeg-logo" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 12h4l2-6 4 13 3-9 2 4h5" />
    </svg>
  );
}

/* ── Hero ─────────────────────────────────────────────────────────────────── */

function Hero() {
  const host = useRef<HTMLElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const mood = useRef<HTMLSpanElement>(null);
  const [holding, setHolding] = useState(false);
  const hold = holdHandlers(setHolding, holding);

  // Pressing on the scene itself focuses too, but not the copy (a long press there selects text);
  // the release can land anywhere, so it is heard on window.
  const onFieldDown = (e: ReactPointerEvent) => {
    if ((e.target as Element).closest('a, button, .eeg-hero__inner')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setHolding(true);
  };
  useEffect(() => {
    if (!holding) return;
    const off = () => setHolding(false);
    window.addEventListener('pointerup', off);
    window.addEventListener('pointercancel', off);
    window.addEventListener('blur', off);
    return () => {
      window.removeEventListener('pointerup', off);
      window.removeEventListener('pointercancel', off);
      window.removeEventListener('blur', off);
    };
  }, [holding]);

  return (
    <section id="top" className="eeg-hero" ref={host} data-holding={holding ? '' : undefined} onPointerDown={onFieldDown} aria-labelledby="eeg-title">
      <HeroScene holding={holding} host={host} readout={readout} mood={mood} />
      <div className="eeg-hero__inner">
        <p className="eeg-eyebrow eeg-rise" style={{ '--w': 0 } as CSSProperties}>A neurofeedback game, built in one day</p>
        <h1 className="eeg-h1 eeg-rise" id="eeg-title" style={{ '--w': 1 } as CSSProperties}>
          <span className="eeg-h1__line">Tug of war</span> <span className="eeg-h1__line eeg-h1__soft">with your brain.</span>
        </h1>
        <div className="eeg-hero__side eeg-rise" style={{ '--w': 2 } as CSSProperties}>
          <p className="eeg-lede">
            Focus, and the rope comes your way. Drift, and the robot takes it. With the headset on, your brainwaves
            are the controller.
          </p>
          <div className="eeg-cta">
            <a className="eeg-btn eeg-btn--primary" href="#game">Play now, no headset needed</a>
            <a className="eeg-link" href="#demo">Watch the desktop game <span aria-hidden="true">&rarr;</span></a>
          </div>
        </div>
      </div>
      <div className="eeg-hold-bar eeg-rise" style={{ '--w': 3 } as CSSProperties}>
        <button type="button" className="eeg-pad" aria-pressed={holding} {...hold}>
          <span className="eeg-pad__ring" aria-hidden="true" />
          Hold to focus
        </button>
        <p className="eeg-readout">
          <span className="eeg-readout__k">Focus score (demo)</span>
          <span className="eeg-readout__row">
            <span className="eeg-readout__v" ref={readout}>-0.35</span>
            {/* Live, so a screen reader hears the hold work; it changes only at the threshold, never per frame. */}
            <span className="eeg-readout__s" ref={mood} aria-live="polite">Drifting</span>
          </span>
        </p>
      </div>
    </section>
  );
}

/* ── The spec strip: what it runs on, in plain words ─────────────────────── */

// What the steps below do not already say: who, where, on what. The signal itself is How it works.
const SPECS = [
  { k: 'Built', v: "In one day, by three of us, at Bar-Ilan's BCI workshop" },
  { k: 'Hardware', v: 'OpenBCI Ganglion board, forehead EEG' },
  { k: 'Software', v: 'Python, NumPy, SciPy and PyQt6 over Lab Streaming Layer' },
  { k: 'Opponent', v: 'A robot that gets stronger over 10 levels' },
] as const;

function Specs() {
  return (
    <section className="eeg-specs" aria-label="Specs">
      <dl className="eeg-specs__list">
        {SPECS.map(spec => (
          <div key={spec.k} className="eeg-spec">
            <dt className="eeg-spec__k">{spec.k}</dt>
            <dd className="eeg-spec__v">{spec.v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ── Why: a statement that lights up as it is read ───────────────────────── */

const WHY =
  'Focus is hard to hold and harder to see. Breathing apps and heart-rate trackers work through the body. We wanted feedback from the brain itself: a live score you can watch move, and try to push up.';

function ScrollWords({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = text.split(' ');
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const spans = Array.from(el.querySelectorAll<HTMLElement>('.eeg-sw'));
    let raf = 0;
    let lit = -1;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // From the paragraph's top at 90% of the screen to its bottom at 80%: the whole sentence is lit
      // as soon as all of it is in view, not only once it has nearly left.
      const p = Math.max(0, Math.min(1, (vh * 0.9 - r.top) / (r.height + vh * 0.1)));
      const next = Math.round(p * spans.length);
      if (next === lit) return;
      lit = next;
      spans.forEach((s, i) => s.toggleAttribute('data-lit', i < next));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    el.dataset.scroll = '';
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <p className="eeg-statement" ref={ref}>
      {words.map((word, i) => (
        <span key={i}>
          <span className="eeg-sw">{word}</span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}

/* ── How it works: a sticky instrument that follows the steps ────────────── */

const STEPS: readonly { mode: ScopeMode; n: string; title: string; text: string; labels: readonly [string, number][] }[] = [
  {
    mode: 'read',
    n: '01',
    title: 'Read',
    text: 'Two electrodes on your forehead stream your brainwaves to the game through an OpenBCI Ganglion board.',
    labels: [['Electrode 1', 0.34], ['Electrode 2', 0.72]],
  },
  {
    mode: 'score',
    n: '02',
    title: 'Score',
    text: 'Four times a second, the game weighs your beta waves against alpha and theta and compares the result with your own 90-second rest. Above zero means more engaged than at rest. It is an estimate, not a mind reader, and in our tests on ourselves the results looked real.',
    labels: [['Theta', 0.24], ['Alpha', 0.53], ['Beta', 0.82]],
  },
  {
    mode: 'pull',
    n: '03',
    title: 'Pull',
    text: 'Your score is your pull on the rope. Out-pull the robot and the rope comes your way. Win a round and the robot gets stronger, over 10 levels.',
    labels: [['Focus score', 0.16], ['Robot  vs  you', 0.86]],
  },
];

/**
 * Where a step becomes current. Beside the stage (wide screens) that is the middle of the screen. On
 * phones and tablets the sticky stage sits above the steps and covers the middle, so the line goes
 * just under it: the step you are reading below the stage is the one it shows.
 */
function stepLine(stage: HTMLElement | null): string {
  const vh = window.innerHeight;
  const middle = '-48% 0px -48% 0px';
  if (!stage || getComputedStyle(stage).position !== 'sticky') return middle;
  const box = stage.getBoundingClientRect();
  const stacked = box.width > window.innerWidth * 0.8;
  const top = (parseFloat(getComputedStyle(stage).top) || 0) + box.height + 32;
  if (!stacked || vh - top < 120) return middle;
  return `-${Math.round(top)}px 0px -${Math.round(vh - top - 2)}px 0px`;
}

function HowItWorks() {
  const [active, setActive] = useState(0);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const stageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    let io: IntersectionObserver | null = null;
    const watch = () => {
      io?.disconnect();
      io = new IntersectionObserver(
        entries => {
          for (const entry of entries) {
            if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
          }
        },
        { rootMargin: stepLine(stageRef.current) },
      );
      for (const el of stepRefs.current) if (el) io.observe(el);
    };
    watch();
    window.addEventListener('resize', watch);
    return () => {
      window.removeEventListener('resize', watch);
      io?.disconnect();
    };
  }, []);
  const step = STEPS[active];

  return (
    <section id="how" className="eeg-section eeg-how" aria-labelledby="eeg-how-title">
      <header className="eeg-head" data-reveal="">
        <p className="eeg-kicker">How it works</p>
        <h2 className="eeg-h2" id="eeg-how-title">Brainwaves in. Rope out.</h2>
      </header>
      <div className="eeg-how__grid">
        <div className="eeg-stage" ref={stageRef}>
          <div className="eeg-glass eeg-stage__frame">
            <div className="eeg-stage__bar">
              <span className="eeg-stage__chip">{step.n} · {step.title}</span>
              <span className="eeg-stage__live">Sample signal</span>
            </div>
            <div className="eeg-stage__plot">
              <Scope mode={step.mode} label={`${step.title}: ${step.text}`} />
              <div className="eeg-stage__labels" key={step.mode} aria-hidden="true">
                {step.labels.map(([text, y]) => (
                  <span key={text} style={{ top: `${y * 100}%` }}>{text}</span>
                ))}
              </div>
            </div>
            <ol className="eeg-stage__dots" aria-hidden="true">
              {STEPS.map((s, i) => (
                <li key={s.n} data-on={i === active ? '' : undefined} />
              ))}
            </ol>
          </div>
        </div>
        <ol className="eeg-steps">
          {STEPS.map((s, i) => (
            <li
              key={s.n}
              className="eeg-step"
              data-step={i}
              data-on={i === active ? '' : undefined}
              ref={el => {
                stepRefs.current[i] = el;
              }}
            >
              <p className="eeg-step__n">{s.n}</p>
              <h3 className="eeg-h3">{s.title}</h3>
              <p className="eeg-text">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── The muscle gate, hands-on ───────────────────────────────────────────── */

function MuscleGate() {
  const [tense, setTense] = useState(false);
  const hold = holdHandlers(setTense, tense);
  return (
    <section id="muscle" className="eeg-section eeg-muscle" aria-labelledby="eeg-muscle-title">
      <div className="eeg-muscle__grid">
        <div className="eeg-muscle__copy" data-reveal="">
          <p className="eeg-kicker eeg-kicker--warn">Muscle guard</p>
          <h2 className="eeg-h2" id="eeg-muscle-title">Squinting won't help.</h2>
          <p className="eeg-text eeg-text--lg">
            A clenched jaw or a squint floods the electrodes with fast muscle noise, and that noise looks a lot like
            focus. So calibration learns your muscle noise, the game subtracts it, and the rope freezes while your face
            is tense.
          </p>
        </div>
        <div className="eeg-glass eeg-muscle__demo" data-reveal="" data-tense={tense ? '' : undefined}>
          <div className="eeg-stage__bar">
            <span className="eeg-stage__chip">One electrode</span>
            <span className="eeg-gate" role="status">
              {tense ? 'Muscle noise · rope frozen' : 'Clean signal · rope live'}
            </span>
          </div>
          <div className="eeg-muscle__plot">
            <Scope mode="muscle" tense={tense} label="One raw EEG channel; clenching floods it with fast muscle noise" />
          </div>
          <div className="eeg-muscle__foot">
            <button type="button" className="eeg-btn eeg-btn--warn eeg-clench" aria-pressed={tense} {...hold}>
              Hold to clench your jaw
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── The demo recording ──────────────────────────────────────────────────── */

/** The demo's length, from its ISO 8601 duration (one source for the page and the JSON-LD). */
const VIDEO_SECONDS = Number(/^PT(\d+)S$/.exec(EEG_VIDEO.duration)?.[1] ?? 0);

/** Phones held upright, where the video plays full screen. Same width as the page's phone layout. */
const PHONE_VIDEO_QUERY = '(max-width: 59.99rem) and (pointer: coarse)';
const noSubscribe = () => () => {};

function Demo() {
  const video = useRef<HTMLVideoElement>(null);
  const [current, setCurrent] = useState(0);
  // A big play button over the poster until the video first plays; the native one is small.
  const [started, setStarted] = useState(false);
  // True only in the prerendered HTML: with no script to run the page's button, the browser's controls stay.
  const prerendered = useSyncExternalStore(noSubscribe, () => false, () => true);

  const jump = (at: number) => {
    const el = video.current;
    if (!el) return;
    // don't touch / just past the cut: exactly on it, the cue that ends there and the one that
    // starts there both showed at once.
    el.currentTime = at ? at + 0.05 : 0;
    // The chapter row sits under the video: on a phone the video may be above the fold by now.
    el.scrollIntoView?.({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    // play() rejects when the browser blocks it (or in jsdom); the seek alone is still useful.
    el.play()?.catch(() => {});
  };

  // On a phone the desktop UI is unreadable at card size, so the first play opens it full screen
  // (and turns it sideways where the browser allows). It has to run inside the tap itself.
  const playFirst = () => {
    const el = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (el && window.matchMedia?.(PHONE_VIDEO_QUERY).matches) {
      if (el.requestFullscreen) {
        el.requestFullscreen()
          .then(() => (screen.orientation as { lock?: (o: string) => Promise<void> } | undefined)?.lock?.('landscape'))
          .catch(() => {});
      } else {
        // iPhone Safari has no element Fullscreen API, only the video's own.
        el.webkitEnterFullscreen?.();
      }
    }
    jump(0);
  };

  return (
    <>
      <figure className="eeg-glass eeg-screen eeg-video" data-reveal="">
        <video
          ref={video}
          // The page's own play button stands alone on the poster; the browser's bar comes with playback.
          controls={started || prerendered}
          playsInline
          preload="metadata"
          poster={EEG_VIDEO.poster.path}
          width={EEG_VIDEO.poster.width}
          height={EEG_VIDEO.poster.height}
          aria-label={EEG_VIDEO.name}
          onTimeUpdate={e => setCurrent(chapterAt(e.currentTarget.currentTime))}
          onPlay={() => setStarted(true)}
        >
          <source src={EEG_VIDEO.src} type="video/mp4" />
          <track kind="captions" src={EEG_VIDEO.captions} srcLang="en" label="English" default />
        </video>
        {!started && !prerendered && (
          <button type="button" className="eeg-video__play" onClick={playFirst}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 5.5v13l10.5-6.5z" />
            </svg>
            Play the demo{' '}
            <span className="eeg-video__len">{formatTime(VIDEO_SECONDS)}</span>
          </button>
        )}
      </figure>
      <div className="eeg-chapters" role="group" aria-label="Video chapters" data-reveal="">
        {EEG_VIDEO.chapters.map((chapter, i) => (
          <button
            key={chapter.label}
            type="button"
            className="eeg-chapter"
            aria-current={i === current ? 'true' : undefined}
            onClick={() => jump(chapter.at)}
          >
            <span className="eeg-chapter__time">{formatTime(chapter.at)}</span>
            {chapter.label}
          </button>
        ))}
      </div>
    </>
  );
}

function formatTime(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/* ── The team ────────────────────────────────────────────────────────────── */

/** How a screen reader names a profile pill: "Peleg Abraham-Oz on LinkedIn", "Roy Carmelli's portfolio". */
function linkName(name: string, label: string): string {
  return label === 'Portfolio' ? `${name}'s portfolio` : `${name} on ${label}`;
}

function Team() {
  return (
    <ul className="eeg-team">
      {TEAM.map((member, i) => (
        <li key={member.name} className="eeg-glass eeg-member" data-reveal="" style={{ '--i': i } as CSSProperties}>
          <div className="eeg-member__body">
            <p className="eeg-member__name">{member.name}</p>
            <p className="eeg-member__role">{member.role}</p>
          </div>
          {member.links.length > 0 && (
          <ul className="eeg-member__links" aria-label={`${member.name} online`}>
            {member.links.map(link => {
              const external = /^https?:/.test(link.href);
              return (
                <li key={link.label}>
                  <a
                    className="eeg-member__link"
                    href={link.href}
                    {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
                    aria-label={`${linkName(member.name, link.label)}${external ? ' (opens in a new tab)' : ''}`}
                  >
                    {link.label}
                    <span aria-hidden="true">{external ? '\u2197' : '\u2192'}</span>
                  </a>
                </li>
              );
            })}
          </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

/* ── The page ────────────────────────────────────────────────────────────── */

/**
 * /eeg: the EEG Tug of War landing page. A product teaser in the dark, not the home page's sky:
 * what it is (a hero you can focus on), its specs, why, then play it at once (most visitors are on
 * a phone and stop early), how it works, the muscle guard, the real game, where it is going, and
 * who built it.
 */
export default function EegPage() {
  const root = useRef<HTMLDivElement>(null);
  const [froze, setFroze] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const onFreeze = useCallback(() => setFroze(true), []);
  useReveal(root);

  // A dark product page in every light: its own night theme and browser-bar colour.
  useEffect(() => {
    document.documentElement.dataset.theme = 'night';
    // The page ground (--x-bg) in hex: the browser bar takes no CSS variables. Same value in EEG_HEAD.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', EEG_THEME_COLOR);
  }, []);
  // The prerendered eeg.html already has this title; the dev server serves index.html for every path.
  useEffect(() => {
    document.title = EEG_PAGE.title;
  }, []);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <OptionShell optionKey="f" review={false} className="eeg-page">
      <div className="eeg-root" ref={root}>
        <header className="eeg-nav" data-scrolled={scrolled ? '' : undefined}>
          <div className="eeg-nav__bar">
            <a className="eeg-nav__crumb" href="/">Roy Carmelli</a>
            <span className="eeg-nav__sep" aria-hidden="true">/</span>
            <a className="eeg-nav__brand" href="#top">
              <Logo />
              Tug of War
            </a>
            <nav className="eeg-nav__links" aria-label="On this page">
              <a href="#how">How it works</a>
              <a href="#demo">Watch it</a>
              <a href="#next">Where it's going</a>
            </nav>
            <a className="eeg-btn eeg-btn--primary eeg-btn--sm" href="#game">Play</a>
          </div>
        </header>

        <main id="main">
          <Hero />

          <Specs />

          <section id="play" className="eeg-section eeg-play" aria-labelledby="eeg-play-title">
            <header className="eeg-head" data-reveal="">
              <p className="eeg-kicker">Try it</p>
              <h2 className="eeg-h2" id="eeg-play-title">No headset? Your finger will do.</h2>
              <p className="eeg-text">
                In the browser, a button stands in for the headset. Hold to focus, let go to drift.
              </p>
            </header>
            <div className="eeg-glass eeg-device" id="game" data-reveal="">
              <TugOfWar onFreeze={onFreeze} />
              {froze && (
                <p className="eeg-callback" role="note">
                  That was the muscle guard: the real game freezes the rope while your jaw or brow is tense.{' '}
                  <a href="#muscle">See the muscle guard</a>
                </p>
              )}
            </div>
          </section>

          <section id="why" className="eeg-section eeg-why eeg-paper" aria-labelledby="eeg-why-title">
            <h2 className="eeg-kicker" id="eeg-why-title">Why we built it</h2>
            <ScrollWords text={WHY} />
          </section>

          <HowItWorks />
          <MuscleGate />

          <section id="demo" className="eeg-section eeg-demo" aria-labelledby="eeg-demo-title">
            <header className="eeg-head" data-reveal="">
              <p className="eeg-kicker">The real game</p>
              <h2 className="eeg-h2" id="eeg-demo-title">Watch it run.</h2>
              <p className="eeg-text">
                Our desktop game, start to finish, on its built-in simulated signal and sped up in places: calibration, a
                muscle freeze, a win and a loss.
              </p>
            </header>
            <Demo />
          </section>

          <section id="next" className="eeg-section eeg-next eeg-paper" aria-labelledby="eeg-next-title">
            <header className="eeg-head" data-reveal="">
              <p className="eeg-kicker">Where it's going</p>
              <h2 className="eeg-h2" id="eeg-next-title">From the lab to your ears.</h2>
              <p className="eeg-text">
                Today it takes two forehead electrodes and a research board. EEG headphones and earbuds already exist, and
                a game like this belongs on a headset you would wear anyway.
              </p>
            </header>
            <Devices />
          </section>

          <section id="team" className="eeg-section eeg-made" aria-labelledby="eeg-team-title">
            <header className="eeg-head eeg-head--center" data-reveal="">
              <p className="eeg-kicker">The team</p>
              <h2 className="eeg-h2" id="eeg-team-title">By three of us.</h2>
              <p className="eeg-text">At the Bar-Ilan BCI workshop. Each of us led one part; the rest we built and decided together.</p>
            </header>
            <Team />
            <div className="eeg-cta eeg-cta--center" data-reveal="">
              <a className="eeg-btn eeg-btn--primary" href={EEG_REPO} target="_blank" rel="noopener noreferrer">
                <Github />
                Read the code on GitHub
                <ExternalIcon />
              </a>
              <a className="eeg-btn" href={WORK_HREF}>More of Roy's work <span aria-hidden="true">&rarr;</span></a>
            </div>
          </section>
        </main>

        <footer className="eeg-footer">
          <p className="eeg-footer__names">EEG Tug of War · Peleg Abraham-Oz, Yehonatan Erez, Roy Carmelli</p>
          <p>BCI Workshop · Gonda Brain Research Center · Bar-Ilan University · Dec 2026</p>
          <ul className="eeg-footer__links">
            <li><a href={EEG_REPO} target="_blank" rel="noopener noreferrer">Code on GitHub<ExternalIcon /></a></li>
            <li><a href="/">Roy Carmelli's portfolio</a></li>
            <li><a href="#top">Back to top <span aria-hidden="true">&uarr;</span></a></li>
          </ul>
        </footer>
      </div>
    </OptionShell>
  );
}
