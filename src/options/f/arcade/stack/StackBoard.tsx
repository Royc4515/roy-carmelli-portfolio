import { useEffect, useId, useRef } from 'react';
import GoogleSignInButton from '../../../../components/MiniGame/GoogleSignInButton';
import type { GameScores } from '../../../../hooks/useGameScores';
import { LEADERBOARD_SIZE } from '../../../../lib/runnerScores';
import { ArrowRight } from '../../../shared/icons';

interface StackBoardProps {
  scores: GameScores;
  /** Back to the card the board was opened from. */
  onClose: () => void;
}

const high = (blocks: number) => `${blocks} high`;

/**
 * Stack's leaderboard, as a card over the scene (it takes the start or result card's place).
 * Signing in is offered here and nowhere else, so the game itself never asks for an account.
 */
export default function StackBoard({ scores, onClose }: StackBoardProps) {
  const titleId = useId();
  const back = useRef<HTMLButtonElement>(null);
  const { status, player, best, leaderboard, leaderboardError, saveError, signInError, refreshLeaderboard } = scores;

  // Fresh rows on every open; the keyboard starts on the way out.
  useEffect(() => {
    refreshLeaderboard();
    back.current?.focus({ preventScroll: true });
  }, [refreshLeaderboard]);

  return (
    <div className="of-stack__card of-stack__card--over of-stack__card--board" data-stack-card="" role="group" aria-labelledby={titleId}>
      <div className="of-board__head">
        <h3 className="of-stack__title" id={titleId}>Leaderboard</h3>
        <button ref={back} type="button" className="of-btn of-board__back" onClick={onClose}>
          <ArrowRight style={{ rotate: '180deg' }} />
          Back
        </button>
      </div>

      <div className="of-board__rows" aria-live="polite">
        {leaderboardError ? (
          <p className="of-stack__text">
            The leaderboard did not load.{' '}
            <button type="button" className="of-board__link" onClick={refreshLeaderboard}>Try again</button>
          </p>
        ) : leaderboard === null ? (
          <p className="of-stack__text">Loading...</p>
        ) : leaderboard.length === 0 ? (
          <p className="of-stack__text">No towers yet. Be the first on the board.</p>
        ) : (
          <ol className="of-board__list" aria-label={`Tallest towers, top ${LEADERBOARD_SIZE}`}>
            {leaderboard.map((row, i) => (
              // Ties share a rank and names repeat ("Roy C."); the order itself is stable.
              <li key={i} data-me={row.isMe || undefined} aria-current={row.isMe || undefined}>
                <span className="of-board__rank">{row.rank}</span>
                {/* Google names can be Hebrew or Arabic: isolated, so an RTL name never reorders the rank or height around it. */}
                <span className="of-board__name">
                  <bdi>{row.name}</bdi>
                  {row.isMe && <span className="of-board__you"> (you)</span>}
                </span>
                <span className="of-board__height">{high(row.score)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="of-board__account">
        {status === 'loading' ? (
          <p className="of-stack__text">Checking sign-in...</p>
        ) : player ? (
          <>
            <p className="of-stack__text">
              Signed in as <bdi>{player.firstName}</bdi>. {best > 0 ? `Your best: ${high(best)}.` : 'Your next tower goes on the board.'}
            </p>
            <button type="button" className="of-btn" onClick={scores.signOut}>Sign out</button>
          </>
        ) : (
          <>
            <p className="of-stack__text">
              Sign in before you play to put your tallest tower on the board. Only your first name and last initial are shown.{' '}
              {/* A new tab, so reading it does not end the game. */}
              <a href="/privacy.html" target="_blank" rel="noopener" className="of-board__link">Privacy</a>
            </p>
            <div className="of-board__google">
              <GoogleSignInButton onCredential={scores.signIn} />
            </div>
          </>
        )}
      </div>

      {(saveError || signInError) && (
        <p role="alert" className="of-board__alert">
          {signInError ? 'Sign-in did not go through. Try again in a moment.' : 'Your last tower was not saved online.'}
        </p>
      )}
    </div>
  );
}
