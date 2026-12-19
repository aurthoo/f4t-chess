/** Free4Talk profile iframe helpers.
 *
 * Ported from lib/player-identity.js. Creates iframes for displaying
 * participant profile information (name, avatar) within the app.
 */
const PROFILE_BASE_URL = 'https://www.free4talk.com/external-app-client.html';
const PROFILE_TYPES = new Set(['name', 'avatar']);
const PROFILE_STYLE_PROPERTIES = new Set([
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontStyle',
    'lineHeight',
    'letterSpacing',
    'color',
    'textAlign',
    'textDecoration',
    'textDecorationColor',
    'textDecorationStyle',
    'textDecorationThickness',
    'textUnderlineOffset',
    'textTransform',
    'textShadow',
    'whiteSpace',
    'wordBreak',
    'overflowWrap',
    'textOverflow',
    'width',
    'height',
    'minWidth',
    'minHeight',
    'maxWidth',
    'maxHeight',
    'overflow',
]);
/** Create a Free4Talk profile iframe for a participant.
 * @param participantId - ID received from the current app session.
 * @param type - Profile content to display ('name' or 'avatar').
 * @param styleOptions - Supported profile style parameters.
 * @returns Configured profile iframe.
 * @throws TypeError when the type or participant ID is invalid.
 * @throws RangeError when an unsupported profile style property is provided.
 */
export function createProfileIframe(participantId, type, styleOptions = {}) {
    if (typeof participantId !== 'string' || participantId.length === 0) {
        throw new TypeError('participantId must be a non-empty string');
    }
    if (!PROFILE_TYPES.has(type)) {
        throw new TypeError('type must be name or avatar');
    }
    for (const property of Object.keys(styleOptions)) {
        if (!PROFILE_STYLE_PROPERTIES.has(property)) {
            throw new RangeError(`Unsupported profile style property: ${property}`);
        }
    }
    const params = new URLSearchParams({
        type,
        id: participantId,
        ...styleOptions,
    });
    const iframe = document.createElement('iframe');
    iframe.src = `${PROFILE_BASE_URL}?${params.toString()}`;
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    iframe.style.border = 'none';
    iframe.style.background = 'transparent';
    return iframe;
}
//# sourceMappingURL=player-identity.js.map