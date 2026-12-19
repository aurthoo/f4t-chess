/** Time control settings and parsing for the chess app.
 *  Contains the shared time-control logic consumed by the API,
 *  both pickers, matchmaking pools, and every display row.
 *  Single source of truth for time-control values and unlimited sentinel.
 */
/** Time control presets: base seconds, increment, and display label. */
export declare const TIME_CONTROLS: {
    readonly unlimited: {
        readonly base: number;
        readonly increment: 0;
        readonly label: "unlimited";
    };
    readonly '1+0': {
        readonly base: 60;
        readonly increment: 0;
        readonly label: "1+0";
    };
    readonly '3+0': {
        readonly base: 180;
        readonly increment: 0;
        readonly label: "3+0";
    };
    readonly '5+3': {
        readonly base: 300;
        readonly increment: 3;
        readonly label: "5+3";
    };
    readonly '10+0': {
        readonly base: 600;
        readonly increment: 0;
        readonly label: "10+0";
    };
    readonly custom: {
        readonly base: 300;
        readonly increment: 0;
        readonly label: "custom";
    };
};
/** Read the current time-control selection from the DOM.
 *  Returns an object with base, increment, label, and unlimited flag.
 *  @param elements - DOM elements with timeControl select
 *  @param customMinutes - Custom minutes value (for when selector is 'custom')
 */
export declare function readTimeControlSettings(elements: {
    timeControl: HTMLSelectElement;
}, customMinutes?: number): {
    base: number;
    increment: number;
    label: string;
    unlimited?: boolean;
};
/** Parse a time control string like "5+3" into { base, increment }.
 *  Returns null for 'custom' or 'unlimited' or unrecognized strings.
 */
export declare function parseTimeControl(timeControl: string): {
    base: number;
    increment: number;
} | null;
/** Format seconds into mm:ss display string. */
export declare function formatTime(seconds: number): string;
/** Get the unlimited sentinel value for clock time. */
export declare function getUnlimitedSentinel(): number;
//# sourceMappingURL=time-controls.d.ts.map