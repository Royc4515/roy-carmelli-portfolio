import { useEffect } from 'react';
import type { ArcadeHubProps } from './types';

/**
 * Stands in when the arcade's chunk cannot be fetched (offline, a deploy mid-visit): the game
 * that was always there still opens, in place of an error or a button that does nothing.
 */
export default function ArcadeUnavailable({ open, onRunner }: ArcadeHubProps) {
  useEffect(() => {
    if (open) onRunner();
  }, [open, onRunner]);
  return null;
}
