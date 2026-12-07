import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import '@fontsource-variable/bricolage-grotesque/wdth.css';
import { OptionShell } from '../options/shared/OptionShell';
import { ArrowUpRight, Github } from '../options/shared/icons';
import { mainProjects } from '../options/shared/content';
import { chapterAt, EEG_PAGE, EEG_REPO, EEG_VIDEO, TEAM } from './content';
import { Devices } from './Devices';
import { holdHandlers, onVisible, prefersReducedMotion, useReveal } from './motion';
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
  const [holding, setHolding] = useState(false);
  const hold = holdHandlers(setHolding);

  // Pressing on the scene itself focuses too; the release can land anywhere, so it is heard on window.
  const onFieldDown = (e: ReactPointerEvent) => {
    if ((e.target as Element).closest('a, button')) return;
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
      <HeroScene holding={holding} host={host} readout={readout} />
      <div className="eeg-hero__inner">
        <p className="eeg-eyebrow eeg-rise" style={{ '--w': 0 } as CSSProperties}>A neurofeedback game</p>
        <h1 className="eeg-h1 eeg-rise" id="eeg-title" style={{ '--w': 1 } as CSSProperties}>
          <span className="eeg-h1__line">Tug of war</span> <span className="eeg-h1__line eeg-h1__soft">with your brain.</span>
        </h1>
        <div className="eeg-hero__side eeg-rise" style={{ '--w': 2 } as CSSProperties}>
          <p className="eeg-lede">
            Focus, and the rope comes your way. Drift, and the robot takes it. Two electrodes read you four times a second.
          </p>
          <div className="eeg-cta">
            <a className="eeg-btn eeg-btn--primary" href="#play">Play in your browser</a>
            <a className="eeg-link" href="#demo">Watch it run <span aria-hidden="true">&rarr;</span></a>
          </div>
        </div>
      </div>
      <div className="eeg-hold-bar eeg-rise" style={{ '--w': 3 } as CSSProperties}>
        <button type="button" className="eeg-pad" aria-pressed={holding} {...hold}>
          <span className="eeg-pad__ring" aria-hidden="true" />
          Hold to focus
        </button>
        <p className="eeg-readout">
          <span className="eeg-readout__k">Focus</span>
          <span className="eeg-readout__v" ref={readout}>-0.35</span>
        </p>
      </div>
    </section>
  );
}

/* ── Numbers ─────────────────────────────────────────────────────────────── */

const STATS = [
  { value: 4, unit: '', label: 'focus readings a second' },
  { value: 2, unit: '', label: 'electrodes on the forehead' },
  { value: 10, unit: '', label: 'levels of robot' },
  { value: 90, unit: 's', label: 'rest calibration, yours alone' },
] as const;

/** Counts up when first scrolled into view. The prerendered page shows the final number. */
function Stat({ value, unit, label }: { value: number; unit: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return;
    let raf = 0;
    let done = false;
    setShown(0);
    const off = onVisible(
      el,
      visible => {
        if (!visible || done) return;
        done = true;
        const start = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / 1100);
          setShown(Math.round(value * (1 - (1 - p) ** 3)));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      '0px',
    );
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  }, [value]);
  return (
    <div className="eeg-stat" ref={ref}>
      <p className="eeg-stat__v">
        <span aria-hidden="true">{shown}</span>
        <span className="opt-sr">{value}</span>
        {unit && <span className="eeg-stat__u">{unit}</span>}
      </p>
      <p className="eeg-stat__k">{label}</p>
    </div>
  );
}

/* ── Why: a statement that lights up as it is read ───────────────────────── */

const WHY = 'We lose focus fast. Calm-down apps already train the body with heart rate or music. We wanted feedback straight from the brain, so you can see your focus and train it to last.';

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
      // From the paragraph's top at 85% of the screen to its bottom at 45%.
      const p = Math.max(0, Math.min(1, (vh * 0.85 - r.top) / (r.height + vh * 0.4)));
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
    text: 'Two electrodes on your forehead stream your brainwaves to the game.',
    labels: [['Electrode 1', 0.34], ['Electrode 2', 0.72]],
  },
  {
    mode: 'score',
    n: '02',
    title: 'Score',
    text: 'Four times a second, beta waves are weighed against alpha and theta, and compared with your own 90-second rest.',
    labels: [['Theta', 0.24], ['Alpha', 0.53], ['Beta', 0.82]],
  },
  {
    mode: 'pull',
    n: '03',
    title: 'Pull',
    text: 'Your score is your force. Out-focus the robot and the rope comes your way. Ten levels set how hard it pulls back.',
    labels: [['Focus score, 4 a second', 0.16], ['Robot  vs  you', 0.86]],
  },
];

function HowItWorks() {
  const [active, setActive] = useState(0);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    // A step is current while it crosses the middle of the screen.
    const io = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
        }
      },
      { rootMargin: '-48% 0px -48% 0px' },
    );
    for (const el of stepRefs.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);
  const step = STEPS[active];

  return (
    <section id="how" className="eeg-section eeg-how" aria-labelledby="eeg-how-title">
      <header className="eeg-head" data-reveal="">
        <p className="eeg-kicker">How it works</p>
        <h2 className="eeg-h2" id="eeg-how-title">Brainwaves in. Rope out.</h2>
      </header>
      <div className="eeg-how__grid">
        <div className="eeg-stage">
          <div className="eeg-glass eeg-stage__frame">
            <div className="eeg-stage__bar">
              <span className="eeg-stage__chip">{step.n} · {step.title}</span>
              <span className="eeg-stage__live"><span className="eeg-dot" aria-hidden="true" />Live</span>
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
  const hold = holdHandlers(setTense);
  return (
    <section id="muscle" className="eeg-section eeg-muscle" aria-labelledby="eeg-muscle-title">
      <div className="eeg-muscle__grid">
        <div className="eeg-muscle__copy" data-reveal="">
          <p className="eeg-kicker eeg-kicker--warn">Muscle-proof</p>
          <h2 className="eeg-h2" id="eeg-muscle-title">Squinting won't help.</h2>
          <p className="eeg-text eeg-text--lg">
            To an electrode, a clenched jaw or a squint looks a lot like focus. The game learns your own muscle noise during
            calibration, takes it out of the score, and freezes the rope while your face is tense.
          </p>
          <p className="eeg-text">The only way to win is to actually focus.</p>
        </div>
        <div className="eeg-glass eeg-muscle__demo" data-reveal="" data-tense={tense ? '' : undefined}>
          <div className="eeg-stage__bar">
            <span className="eeg-stage__chip">One electrode</span>
            <span className="eeg-gate" role="status">
              {tense ? 'Rope frozen · timer paused' : 'Clean signal · rope live'}
            </span>
          </div>
          <div className="eeg-muscle__plot">
            <Scope mode="muscle" tense={tense} label="One raw EEG channel; clenching floods it with fast muscle noise" />
          </div>
          <div className="eeg-muscle__foot">
            <span className="eeg-muscle__meter">Face tension</span>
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

function Demo() {
  const { image } = EEG_PAGE;
  const video = useRef<HTMLVideoElement>(null);
  const [current, setCurrent] = useState(0);

  const jump = (at: number) => {
    const el = video.current;
    if (!el) return;
    el.currentTime = at;
    // play() rejects when the browser blocks it (or in jsdom); the seek alone is still useful.
    el.play()?.catch(() => {});
  };

  return (
    <>
      <figure className="eeg-glass eeg-screen eeg-video" data-reveal="">
        <video
          ref={video}
          controls
          playsInline
          preload="metadata"
          poster={image.path}
          width={image.width}
          height={image.height}
          aria-label={EEG_VIDEO.name}
          onTimeUpdate={e => setCurrent(chapterAt(e.currentTarget.currentTime))}
        >
          <source src={EEG_VIDEO.src} type="video/mp4" />
          <track kind="captions" src={EEG_VIDEO.captions} srcLang="en" label="English" default />
        </video>
      </figure>
      <nav className="eeg-chapters" aria-label="Video chapters" data-reveal="">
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
      </nav>
    </>
  );
}

function formatTime(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/* ── The team ────────────────────────────────────────────────────────────── */

const initials = (name: string) => name.split(/[\s-]+/).map(part => part[0]).join('').slice(0, 2);
function Team() {
  return (
    <ul className="eeg-team">
      {TEAM.map((member, i) => (
        <li key={member.name} className="eeg-glass eeg-member" data-reveal="" style={{ '--i': i } as CSSProperties}>
          <span className="eeg-member__avatar" aria-hidden="true">{initials(member.name)}</span>
          <div className="eeg-member__body">
            <p className="eeg-member__name">{member.name}</p>
            <p className="eeg-member__role">{member.role}</p>
          </div>
          <ul className="eeg-member__links" aria-label={`${member.name} online`}>
            {member.links.map(link => {
              const external = /^https?:/.test(link.href);
              return (
                <li key={link.label}>
                  <a
                    className="eeg-member__link"
                    href={link.href}
                    {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
                    aria-label={`${member.name} on ${link.label}${external ? ' (opens in a new tab)' : ''}`}
                  >
                    {link.label}
                    <span aria-hidden="true">{external ? '\u2197' : '\u2192'}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/* ── The page ────────────────────────────────────────────────────────────── */

/**
 * /eeg: the EEG Tug of War landing page. A product teaser in the dark, not the home page's sky:
 * what it is (hero you can focus on), why, how (a live instrument), the muscle gate, then play it,
 * watch it, where it is going, and who built it.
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
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0b0d18');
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
              <a href="#demo">Demo</a>
              <a href="#next">What's next</a>
            </nav>
            <a className="eeg-btn eeg-btn--primary eeg-btn--sm" href="#play">Play</a>
          </div>
        </header>

        <main id="main">
          <Hero />

          <section className="eeg-stats" aria-label="By the numbers">
            {STATS.map(stat => (
              <Stat key={stat.label} {...stat} />
            ))}
          </section>

          <section id="why" className="eeg-section eeg-why eeg-paper" aria-labelledby="eeg-why-title">
            <h2 className="eeg-kicker" id="eeg-why-title">Why</h2>
            <ScrollWords text={WHY} />
          </section>

          <HowItWorks />
          <MuscleGate />

          <section id="play" className="eeg-section eeg-play" aria-labelledby="eeg-play-title">
            <header className="eeg-head eeg-head--center" data-reveal="">
              <p className="eeg-kicker">Try it</p>
              <h2 className="eeg-h2" id="eeg-play-title">No headset? Your finger will do.</h2>
              <p className="eeg-text">A button stands in for your brain: hold to focus, let go and the robot pulls back.</p>
            </header>
            <div className="eeg-glass eeg-device" data-reveal="">
              <TugOfWar onFreeze={onFreeze} />
            </div>
            {froze && <p className="eeg-callback" role="note">That freeze is the muscle gate: tapping fast reads as a tense face.</p>}
          </section>

          <section id="demo" className="eeg-section eeg-demo" aria-labelledby="eeg-demo-title">
            <header className="eeg-head eeg-head--center" data-reveal="">
              <p className="eeg-kicker">The real game</p>
              <h2 className="eeg-h2" id="eeg-demo-title">Watch it run.</h2>
              <p className="eeg-text">
                Our desktop game, recorded with its built-in simulated signal: calibration, a muscle freeze, a win and a loss.
              </p>
            </header>
            <Demo />
          </section>

          <section id="next" className="eeg-section eeg-next eeg-paper" aria-labelledby="eeg-next-title">
            <header className="eeg-head eeg-head--center" data-reveal="">
              <p className="eeg-kicker">Where it's going</p>
              <h2 className="eeg-h2" id="eeg-next-title">From the lab to your ears.</h2>
              <p className="eeg-text">
                Today it takes electrodes on your forehead. EEG headphones and earbuds are already on the market, and this is
                heading for the devices you use every day.
              </p>
            </header>
            <Devices />
          </section>

          <section id="team" className="eeg-section eeg-made" aria-labelledby="eeg-team-title">
            <header className="eeg-head eeg-head--center" data-reveal="">
              <p className="eeg-kicker">Built in one day</p>
              <h2 className="eeg-h2" id="eeg-team-title">By three of us.</h2>
            </header>
            <Team />
            <p className="eeg-text eeg-made__note" data-reveal="">Everything else we built and decided together.</p>
            <div className="eeg-cta eeg-cta--center" data-reveal="">
              <a className="eeg-btn eeg-btn--primary" href={EEG_REPO} target="_blank" rel="noopener noreferrer">
                <Github />
                Read the code
                <ExternalIcon />
              </a>
              <a className="eeg-btn" href={WORK_HREF}>See more of my work</a>
            </div>
          </section>
        </main>

        <footer className="eeg-footer">
          <p>BCI Workshop · Gonda Brain Research Center · Bar-Ilan University · Dec 2026</p>
        </footer>
      </div>
    </OptionShell>
  );
}
