# Free4Talk External App – Integration Guide

This guide explains how to build an External App and integrate it with Free4Talk using HTML, CSS, and JavaScript.

## 1. App Structure

Every External App requires two files:

```text
your-app/
├── index.html
└── icon.png
```

- `index.html`: Main application loaded inside a Free4Talk iframe.
- `icon.png`: Application icon (48 × 48 pixels).

You can organize additional JavaScript, CSS, and assets however you like.

## 2. Connect to Free4Talk

External Apps communicate with Free4Talk using the browser's `window.postMessage` API.

The parent origin is:

```javascript
const PARENT_ORIGIN = 'https://www.free4talk.com';
```

### Receive messages

Register a message listener and validate the sender:

```javascript
window.addEventListener('message', function (event) {
  if (event.source !== window.parent) return;
  if (event.origin !== PARENT_ORIGIN) return;

  const message = event.data;
  if (!message || typeof message !== 'object') return;

  switch (message.cmd) {
    case 'ME':
      // Current participant information
      break;

    case 'PARTICIPANT_LIST':
      // Updated participant list
      break;

    case 'DISPLAY_MODE':
      // Updated display mode
      break;

    case 'READY':
      // Main initialization completed
      break;

    case 'MESSAGE':
      // Message from another participant
      break;
  }
});
```

### Initialize your app

After registering your message listener, notify Free4Talk:

```javascript
window.parent.postMessage({ cmd: 'READY' }, PARENT_ORIGIN);
```

Free4Talk sends the initial information in this order:

1. `ME`
2. `PARTICIPANT_LIST`
3. `DISPLAY_MODE`
4. `READY`

Start your application after receiving the final `READY` message.

**Important:**

- Each side sends `READY` only once.
- Free4Talk sends `ME`, `PARTICIPANT_LIST`, and `DISPLAY_MODE` again whenever their corresponding information changes.
- Always use the latest received information.

## 3. Participant and Display Information

Free4Talk provides three types of information.

| Command            | `data`                  | Description                     |
| ------------------ | ----------------------- | ------------------------------- |
| `ME`               | `{ id, role }`          | Current participant             |
| `PARTICIPANT_LIST` | `[{ id, role }]`        | Participants in the app session |
| `DISPLAY_MODE`     | `NORMAL` or `MINIMIZED` | Current display mode            |

### Participant roles

- `OWNER`: The participant who opened the app and created the session.
- `GUEST`: A participant who joined the session.

The OWNER manages the shared application state. GUEST participants join the existing session.

### Display modes

- `NORMAL`: Normal display mode.
- `MINIMIZED`: The app is displayed as a small floating window.

**When `DISPLAY_MODE` is `MINIMIZED`, your app must mute all audio output.**

The app continues running while minimized.

## 4. Send Messages Between Participants

Use the `MESSAGE` command to exchange application data through Free4Talk.

```javascript
window.parent.postMessage(
  {
    cmd: 'MESSAGE',
    protocol: 'TCP',
    to: 'participant-id',
    data: {
      type: 'CHAT',
      text: 'Hello!',
    },
  },
  PARENT_ORIGIN,
);
```

### Message fields

| Field      | Description                                          |
| ---------- | ---------------------------------------------------- |
| `protocol` | `TCP` or `UDP`                                       |
| `to`       | One participant ID or multiple IDs separated by `\|` |
| `data`     | Your application-specific payload                    |

To send to multiple participants:

```javascript
to: 'participant-1|participant-2';
```

### TCP vs UDP

- **TCP:** Reliable and ordered delivery while connected. Use for important actions, chat messages, and state synchronization.
- **UDP:** Best-effort delivery. Messages may be lost. Use for frequent real-time updates where low latency matters.

### Receive messages

When another participant sends a message, Free4Talk forwards it to your app:

```javascript
{
  cmd: 'MESSAGE',
  from: 'sender-participant-id',
  data: {
    type: 'CHAT',
    text: 'Hello!'
  }
}
```

- `from`: ID of the participant who sent the message.
- `data`: Original payload sent by that participant.

You define your own message types and payload structure.

Always use `from` to identify the sender rather than trusting a sender ID inside `data`.

## 5. Display Participant Profiles

Free4Talk provides a profile iframe for displaying participant names and avatars.

**Base URL:**

```text
https://www.free4talk.com/external-app-client.html
```

### Display a name

```html
<iframe
  src="https://www.free4talk.com/external-app-client.html?type=name&id=participant-id"
  sandbox="allow-scripts allow-same-origin"
  style="border: none; background: transparent;"
></iframe>
```

### Display an avatar

```html
<iframe
  src="https://www.free4talk.com/external-app-client.html?type=avatar&id=participant-id"
  sandbox="allow-scripts allow-same-origin"
  style="border: none; background: transparent;"
></iframe>
```

Replace `participant-id` with an ID received from the current app session.

### Supported Style Parameters

You can customize the profile content using URL query parameters.

| Category | Parameters                                                                                                                                                                                                                       |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Font     | `fontFamily`, `fontSize`, `fontWeight`, `fontStyle`, `lineHeight`, `letterSpacing`                                                                                                                                               |
| Text     | `color`, `textAlign`, `textDecoration`, `textDecorationColor`, `textDecorationStyle`, `textDecorationThickness`, `textUnderlineOffset`, `textTransform`, `textShadow`, `whiteSpace`, `wordBreak`, `overflowWrap`, `textOverflow` |
| Layout   | `width`, `height`, `minWidth`, `minHeight`, `maxWidth`, `maxHeight`, `overflow`                                                                                                                                                  |

Example:

```text
https://www.free4talk.com/external-app-client.html?type=name&id=participant-id&fontSize=14px&fontWeight=bold&color=%23ffffff
```

These parameters customize the profile content, not the outer iframe. Set the iframe's dimensions and styles separately.

Only the listed style properties are supported. Arbitrary CSS properties are not accepted.

## 6. Publishing

When your app is ready, follow the [Publishing Guide](./Publish.md) to host it using GitHub Pages and submit it to Free4Talk.

Happy building!
