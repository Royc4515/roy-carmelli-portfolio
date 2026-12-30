import { useEffect, useRef, useState } from 'react';
import { readLocalBest } from '../../../lib/runnerScores';
import { useModalDialog } from '../../shared/hooks';
import { ArrowRight, ArrowUpRight, Close, Play } from '../../shared/icons';
import { ARCADE_ELSEWHERE, ARCADE_GAMES, type ArcadeGameId } from './games';
import { readStackBest } from './stack/best';
import { readIslandBest } from './island/best';
import IslandGame from './island/IslandGame';
import StackGame from './stack/StackGame';
import type { ArcadeHubProps } from './types';
import './arcade.css';

/**
 * The arcade: one door on the page, a short shelf of games behind it. The dialog is option F's
 * own glass; Stack plays inside it, and Roy Runner, a pixel game with its own chrome, is handed
 * to the pixel dialog it has always used. Loaded only when someone opens it.
 */
export default function ArcadeHub({ open, view, onView, onClose, onRunner, onSeeWork, onGoTo }: ArcadeHubProps) {
  const ref = useModalDialog(open, onClose);
  const first = useRef<HTMLButtonElement>(null);
  const [bests, setBests] = useState<Record<ArcadeGameId, number>>({ stack: 0, runner: 0, island: 0 });

  // Read when the menu comes up, so a game just played shows its new best.
  useEffect(() => {
    if (!open || view !== 'menu') return;
    setBests({ stack: readStackBest(), runner: readLocalBest(), island: readIslandBest() });
    // don't touch / showModal() focuses the first button in the dialog, which is Close; the
    // keyboard should start on a game.
    first.current?.focus({ preventScroll: true });
  }, [open, view]);

  const pick = (id: ArcadeGameId) => (id === 'runner' ? onRunner() : onView(id));
  const game = view === 'menu' ? undefined : ARCADE_GAMES.find(g => g.id === view);
  const toMenu = () => onView('menu');

  return (
    <dialog ref={ref} className="of-arcade" data-view={view} aria-labelledby="of-arcade-title">
      <div className="of-arcade__head">
        {game && (
          <button type="button" className="of-arcade__back" onClick={toMenu}>
            <ArrowRight style={{ rotate: '180deg' }} />
            All games
          </button>
        )}
        <h2 className="of-arcade__title" id="of-arcade-title">{game ? game.name : 'Arcade'}</h2>
        {!game && <p className="of-arcade__sub">Three small games. Pick one.</p>}
        <button type="button" className="of-icon-btn of-arcade__close" onClick={onClose} aria-label="Close the arcade">
          <Close />
        </button>
      </div>

      {view === 'menu' ? (
        <div className="of-arcade__body">
          <ul className="of-arcade__games">
            {ARCADE_GAMES.map((g, i) => (
              <li key={g.id}>
                <button
                  ref={i === 0 ? first : undefined}
                  type="button"
                  className="of-game"
                  // The card's spans would read as one run-on word ("NewStackBuild...").
                  aria-label={`Play ${g.name}. ${g.line}${bests[g.id] > 0 ? ` Your best: ${g.best(bests[g.id])}.` : ''}`}
                  onClick={() => pick(g.id)}
                >
                  <span className="of-game__shot">
                    <img src={g.image} width={464} height={260} alt="" loading="lazy" decoding="async" />
                    <span className="of-game__tag">{g.tag}</span>
                  </span>
                  <span className="of-game__text">
                    <span className="of-game__name">{g.name}</span>
                    <span className="of-game__line">{g.line}</span>
                    <span className="of-game__meta">{g.meta}</span>
                    <span className="of-game__foot">
                      <span className="of-game__play">
                        <Play />
                        Play
                      </span>
                      {bests[g.id] > 0 && <span className="of-game__best">Best {g.best(bests[g.id])}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <a
            className="of-else"
            href={ARCADE_ELSEWHERE.url}
            target="_blank"
            rel="noopener noreferrer"
            // Like the cards: the spans would read as one run-on word.
            aria-label={`${ARCADE_ELSEWHERE.name}. ${ARCADE_ELSEWHERE.line} Open its own site (opens in a new tab)`}
          >
            <img className="of-else__shot" src={ARCADE_ELSEWHERE.image} width={414} height={354} alt="" loading="lazy" decoding="async" />
            <span className="of-else__text">
              <span className="of-else__name">{ARCADE_ELSEWHERE.name}</span>
              <span className="of-game__line">{ARCADE_ELSEWHERE.line}</span>
              <span className="of-game__meta">{ARCADE_ELSEWHERE.meta}</span>
            </span>
            <span className="of-else__open">
              <span className="of-else__word">Open</span>
              <ArrowUpRight />
            </span>
          </a>
        </div>
      ) : (
        // Mounted only while open: closing the dialog stops the game's loop and frees its WebGL context.
        open && (view === 'island' ? <IslandGame onSeeWork={onSeeWork} onGoTo={onGoTo} onGames={toMenu} /> : <StackGame onSeeWork={onSeeWork} />)
      )}
    </dialog>
  );
}
