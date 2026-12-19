const PROFILE_BASE_URL =
  'https://www.free4talk.com/external-app-client.html';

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

/**
 * Create a Free4Talk profile iframe for a participant.
 * @param {string} participantId - ID received from the current app session.
 * @param {'name'|'avatar'} type - Profile content to display.
 * @param {Object<string, string>} [styleOptions={}] - Supported profile style parameters.
 * @returns {HTMLIFrameElement} Configured profile iframe.
 * @throws {TypeError} When the type or participant ID is invalid.
 * @throws {RangeError} When an unsupported profile style property is provided.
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
