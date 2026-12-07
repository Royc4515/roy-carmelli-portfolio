import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import '@fontsource-variable/bricolage-grotesque/wdth.css';
import { OptionShell } from '../options/shared/OptionShell';
import { ArrowUpRight, Github } from '../options/shared/icons';
import { useAmbience } from '../options/f/ambience';
import { mainProjects } from '../options/shared/content';
import { chapterAt, EEG_PAGE, EEG_REPO, EEG_VIDEO, LINK_TEAM, TEAM } from './content';
import { TugOfWar } from './TugOfWar';
import '../options/f/f.css';
import './eeg.css';

/** The home page's Work section: the first project's station. */
const WORK_HREF = `/#project-${mainProjects[0].id}`;

function RepoLink({ children, className = 'of-link' }: { children: React.ReactNode; className?: string }) {
  return (
    <a className={className} href={EEG_REPO} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight className="of-link__icon" />
      <span className="opt-sr"> (opens in a new tab)</span>
    </a>
  );
}

function TeamNames() {
  return (
    <>
      {TEAM.map((member, i) => (
        <Fragment key={member.name}>
          {i > 0 && (i === TEAM.length - 1 ? ' and ' : ', ')}
          {LINK_TEAM && member.linkedin ? (
            <a href={member.linkedin} target="_blank" rel="noopener noreferrer">{member.name}</a>
          ) : (
            member.name
          )}
        </Fragment>
      ))}
    </>
  );
}

/** The demo recording, with chapter buttons that jump into it. */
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
      <figure className="eeg-video">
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
      <nav className="eeg-chapters" aria-label="Video chapters">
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

/**
 * /eeg: the EEG Tug of War project, in the live site's look (option F). No WebGL scene here:
 * the page's own sky gradient is the background, so the game is the only thing that moves.
 */
export default function EegPage() {
  const info = useAmbience('live');
  const [froze, setFroze] = useState(false);
  const onFreeze = useCallback(() => setFroze(true), []);

  // Same sky rule as the home page: dark panels once the sun is down where the visitor is.
  useEffect(() => {
    document.documentElement.dataset.theme = info.dark ? 'night' : 'day';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', info.dark ? '#0f1a33' : '#3a84e6');
  }, [info.dark]);

  // The prerendered eeg.html already has this title; the dev server serves index.html for every path.
  useEffect(() => {
    document.title = EEG_PAGE.title;
  }, []);

  return (
    <OptionShell optionKey="f" review={false} className="eeg-page">
      <div className="of-root" data-scene="off">
        <header className="of-nav eeg-nav">
          <div className="of-nav__bar" data-solid="">
            <a className="of-nav__brand" href="/">Roy Carmelli</a>
            <a className="eeg-nav__back" href={WORK_HREF}>
              <span aria-hidden="true">&larr; </span>All work
            </a>
          </div>
        </header>

        <main id="main" className="eeg-main">
          <section className="of-card eeg-card eeg-hero" aria-labelledby="eeg-title">
            <p className="of-status">
              <span className="of-dot" aria-hidden="true" />
              Built in one day · BCI Workshop · Bar-Ilan · Dec 2026
            </p>
            <h1 className="of-name eeg-h1" id="eeg-title">Tug of war with your brain</h1>
            <p className="of-role">An EEG game for training focus.</p>
            <p className="of-lede">
              Two electrodes on your forehead, a focus score four times a second, and a robot pulling the other way.
              We built it on the last day of a week-long brain-computer interface workshop at Bar-Ilan. Try the browser version below.
            </p>
          </section>

          <section className="of-card eeg-card eeg-card--wide" aria-labelledby="eeg-play-title">
            <p className="of-kicker">Play</p>
            <h2 className="of-title eeg-h2" id="eeg-play-title">Pull the rope with your focus</h2>
            <p className="eeg-note">No headset here, so a button stands in for your brain.</p>
            <TugOfWar onFreeze={onFreeze} />
          </section>

          <section className="of-card eeg-card eeg-card--wide" aria-labelledby="eeg-real-title">
            <p className="of-kicker">The real thing</p>
            <h2 className="of-title eeg-h2" id="eeg-real-title">The desktop game, start to finish</h2>
            <p className="eeg-note">
              Recorded with the game's built-in simulated signal instead of a headset, so you can see every step:
              calibration, a muscle freeze, a win and a loss.
            </p>
            <Demo />
          </section>

          <div className="eeg-pair">
            <section className="of-card eeg-card" aria-labelledby="eeg-idea-title">
              <p className="of-kicker">01 · The idea</p>
              <h2 className="of-title eeg-h3" id="eeg-idea-title">Focus you can see</h2>
              <p className="eeg-text">
                We lose focus fast. We wanted a way to train sustained, higher focus with feedback straight from the brain.
                Calm-down apps already do this with heart rate or music; ours uses EEG.
              </p>
            </section>
            <section className="of-card eeg-card" aria-labelledby="eeg-week-title">
              <p className="of-kicker">02 · The week</p>
              <h2 className="of-title eeg-h3" id="eeg-week-title">From Arduino to brainwaves</h2>
              <p className="eeg-text">
                The workshop at the Gonda Brain Research Center started with Arduino, then biofeedback with heart signals (ECG)
                and skin conductance, then EEG. On the last day each team had to build a neurofeedback system on its own idea.
              </p>
            </section>
          </div>

          <section className="of-card eeg-card eeg-dark" aria-labelledby="eeg-noise-title">
            <p className="of-kicker">03 · Too good to be true</p>
            <h2 className="of-title eeg-h3" id="eeg-noise-title">We were measuring muscles</h2>
            <p className="eeg-text">
              Our first test results were suspiciously good. Then we noticed the score jumped every time we squinted or talked:
              part of what we measured was face muscles, not focus. We almost changed direction.
            </p>
            <p className="eeg-text">
              Instead we isolated the muscle noise, removed it from the measurement and added it to the calibration.
              Only then did the results start to look real in our tests on ourselves.
            </p>
            {froze && <p className="eeg-text eeg-callback">That freeze you may have just hit is the same fix.</p>}
          </section>

          <section className="of-card eeg-card eeg-card--wide" aria-labelledby="eeg-hood-title">
            <p className="of-kicker">Under the hood</p>
            <h2 className="of-title eeg-h2" id="eeg-hood-title">How it works</h2>
            <dl className="of-facts eeg-facts">
              <div>
                <dt>Focus score</dt>
                <dd>
                  Beta brainwaves against alpha and theta, measured every quarter second and compared with your own 90-second
                  rest at the start. 10 levels set how hard the robot pulls.
                </dd>
              </div>
              <div>
                <dt>Noise handling</dt>
                <dd>
                  A meter on high frequencies that brainwaves barely reach catches muscle. A calibration step where you clench
                  your jaw and frown learns how much of it leaks into beta, and that much is taken out. While your face is tense,
                  the rope and the timer freeze.
                </dd>
              </div>
              <div>
                <dt>Stack</dt>
                <dd>OpenBCI Ganglion over LSL, Python, NumPy, SciPy, PyQt6.</dd>
              </div>
              <div>
                <dt>Team</dt>
                <dd>
                  Peleg led the focus equation, Yehonatan the first prototype, Roy the real-data analysis and the game's look.
                  Everything else we built and decided together.
                </dd>
              </div>
            </dl>
            <div className="of-actions">
              <RepoLink>Read the code on GitHub</RepoLink>
            </div>
          </section>

          <section className="of-card eeg-card eeg-card--wide" aria-labelledby="eeg-next-title">
            <p className="of-kicker">04 · Next</p>
            <h2 className="of-title eeg-h3" id="eeg-next-title">Off the forehead</h2>
            <p className="eeg-text">
              Today it takes electrodes on your head. EEG headphones and earbuds are already on the market, and this is heading
              for the devices we use every day.
            </p>
          </section>
        </main>

        <footer className="of-footer eeg-footer" data-solid="">
          <p>
            Built by <TeamNames /> at the BCI Workshop, Gonda Brain Research Center, Bar-Ilan University.
          </p>
          <div className="of-actions">
            <RepoLink className="of-btn">
              <Github />
              GitHub
            </RepoLink>
            <a className="of-btn of-btn--primary" href={WORK_HREF}>See more of my work</a>
          </div>
        </footer>
      </div>
    </OptionShell>
  );
}
