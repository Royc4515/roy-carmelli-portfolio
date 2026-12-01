/**
 * Named events for Roy's central dashboard (the private ops-hub repo). Its tracker, `t.js`, is
 * loaded by index.html and exposes `window.ops.track`; page views and clicks on outside links and on
 * the CV are counted by the tracker itself. This only adds what it cannot see: the chat opening, a
 * question sent (the name only, never its text) and a game run starting.
 *
 * A no-op whenever the tracker is absent (dev, tests, prerender, blocked by the visitor), so callers
 * never need to check, and it never throws into the UI.
 */
export type OpsEvent = 'chat_open' | 'chat_message' | 'game_start';

interface OpsWindow {
  ops?: { track?: (name: string, props?: Record<string, string | number | boolean> | null) => void };
}

export function opsTrack(name: OpsEvent): void {
  if (typeof window === 'undefined') return;
  try {
    (window as unknown as OpsWindow).ops?.track?.(name);
  } catch {
    // statistics must never break the page
  }
}
