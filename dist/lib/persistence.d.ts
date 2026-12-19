/** Session persistence for refreshing mid-game. */
import type { Snapshot, CreateSnapshotFn, SaveSnapshotFn, LoadSnapshotFn, RestoreSnapshotFn } from '../types/deps.js';
export declare const STORAGE_KEY = "f4t-chess:game:v1";
export declare const VERSION = 1;
/** Build a restorable snapshot from the live game and clock. */
export declare const createSnapshot: CreateSnapshotFn;
/** Save snapshot to storage. */
export declare const saveSnapshot: SaveSnapshotFn;
/** Load snapshot from storage. */
export declare const loadSnapshot: LoadSnapshotFn;
/** Clear snapshot from storage. */
export declare function clearSnapshot(storage?: Storage): void;
/** Replay a snapshot into the live game/clock. Returns false if invalid. */
export declare const restoreSnapshot: RestoreSnapshotFn;
/** Check if an authority snapshot is recoverable (owner can resume match). */
export declare function isRecoverableAuthoritySnapshot(snapshot: Snapshot | null): boolean;
/** Reconcile authority presence after a participant disconnects/reconnects. */
export declare function reconcileAuthorityPresence(context: {
    localRole: string;
    authorityPresent: boolean;
    snapshot: Snapshot | null;
}): {
    state: string;
    resume: boolean;
    promote: boolean;
};
//# sourceMappingURL=persistence.d.ts.map