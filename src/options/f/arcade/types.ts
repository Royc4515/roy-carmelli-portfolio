/** What the arcade dialog shows: the list of games, or one of its own two. (Roy Runner opens in its own pixel dialog.) */
export type ArcadeView = 'menu' | 'stack' | 'island';

export interface ArcadeHubProps {
  open: boolean;
  view: ArcadeView;
  onView: (view: ArcadeView) => void;
  onClose: () => void;
  /** Hands over to the pixel dialog that holds Roy Runner. */
  onRunner: () => void;
  /** Leaves the arcade for the projects. */
  onSeeWork: () => void;
  /** Leaves the arcade for a section of the page, by its id (Roy's Island's places). */
  onGoTo: (sectionId: string) => void;
}
