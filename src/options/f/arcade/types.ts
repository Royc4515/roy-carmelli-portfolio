/** What the arcade dialog shows: the list of games, or Stack. (Roy Runner opens in its own pixel dialog.) */
export type ArcadeView = 'menu' | 'stack';

export interface ArcadeHubProps {
  open: boolean;
  view: ArcadeView;
  onView: (view: ArcadeView) => void;
  onClose: () => void;
  /** Hands over to the pixel dialog that holds Roy Runner. */
  onRunner: () => void;
  /** Leaves the arcade for the projects. */
  onSeeWork: () => void;
}
