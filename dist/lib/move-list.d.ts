/** Move list rendering */
import type { GameStateLike } from '../types/deps.js';
declare class MoveListManager {
    moveListDiv: HTMLElement | null;
    moveListPanel: HTMLElement | null;
    gameState: GameStateLike;
    constructor(moveListDiv: HTMLElement | null, moveListPanel: HTMLElement | null, gameState: GameStateLike);
    /** Render the read-only move history with annotations. */
    render(): void;
    /** Show the move list panel. */
    show(): void;
    /** Hide the move list panel. */
    hide(): void;
}
export { MoveListManager };
//# sourceMappingURL=move-list.d.ts.map