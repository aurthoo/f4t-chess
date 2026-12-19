/** Free4Talk profile iframe helpers.
 *
 * Ported from lib/player-identity.js. Creates iframes for displaying
 * participant profile information (name, avatar) within the app.
 */
export type ProfileType = 'name' | 'avatar';
/** Create a Free4Talk profile iframe for a participant.
 * @param participantId - ID received from the current app session.
 * @param type - Profile content to display ('name' or 'avatar').
 * @param styleOptions - Supported profile style parameters.
 * @returns Configured profile iframe.
 * @throws TypeError when the type or participant ID is invalid.
 * @throws RangeError when an unsupported profile style property is provided.
 */
export declare function createProfileIframe(participantId: string, type: ProfileType, styleOptions?: Record<string, string>): HTMLIFrameElement;
//# sourceMappingURL=player-identity.d.ts.map