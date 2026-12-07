import type { CSSProperties } from 'react';

/**
 * "Where it is going": today's lab headset, then EEG headphones, then earbuds, drawn as line art
 * joined by one signal line. The strokes draw themselves in when the row is revealed
 * (`pathLength="1"` lets the CSS animate every path the same way, whatever its real length).
 */

const STAGES = [
  {
    key: 'today',
    when: 'Today',
    what: 'Two electrodes and a research board',
    art: (
      <>
        <ellipse cx="54" cy="56" rx="29" ry="36" pathLength={1} />
        <path d="M41 90 v18 M67 90 v18" pathLength={1} />
        <path d="M26 46 C 40 38, 68 38, 82 46" pathLength={1} />
        <path d="M82 46 C 98 52, 100 70, 98 80" pathLength={1} className="eeg-dev__wire" />
        <rect x="88" y="80" width="22" height="15" rx="3" pathLength={1} />
        <circle className="eeg-dev__sensor" cx="45" cy="42" r="4" />
        <circle className="eeg-dev__sensor" cx="63" cy="42" r="4" />
      </>
    ),
  },
  {
    key: 'next',
    when: 'Next',
    what: 'EEG headphones',
    art: (
      <>
        <path d="M26 70 C 26 26, 94 26, 94 70" pathLength={1} />
        <rect x="16" y="62" width="20" height="34" rx="10" pathLength={1} />
        <rect x="84" y="62" width="20" height="34" rx="10" pathLength={1} />
        <circle className="eeg-dev__sensor" cx="60" cy="37" r="4" />
        <circle className="eeg-dev__sensor" cx="36" cy="79" r="3.5" />
        <circle className="eeg-dev__sensor" cx="84" cy="79" r="3.5" />
      </>
    ),
  },
  {
    key: 'everyday',
    when: 'Everyday',
    what: 'The earbuds you already wear',
    art: (
      <>
        <path
          d="M56 34 C 76 28, 92 44, 87 62 C 83 78, 66 80, 58 72 L 52 100 C 50 107, 41 107, 41 100 L 45 70 C 38 57, 40 39, 56 34 Z"
          pathLength={1}
        />
        <circle cx="70" cy="54" r="9" pathLength={1} />
        <circle className="eeg-dev__sensor" cx="70" cy="54" r="3.5" />
      </>
    ),
  },
] as const;

export function Devices() {
  return (
    <ol className="eeg-devices" data-reveal="">
      {STAGES.map((stage, i) => (
        <li key={stage.key} className="eeg-dev" style={{ '--i': i } as CSSProperties}>
          <svg className="eeg-dev__art" viewBox="0 0 120 120" aria-hidden="true">
            {stage.art}
          </svg>
          <p className="eeg-dev__when">{stage.when}</p>
          <p className="eeg-dev__what">{stage.what}</p>
        </li>
      ))}
    </ol>
  );
}
