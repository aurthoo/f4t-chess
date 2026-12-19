# Before You Start

Before developing a Free4Talk External App, please read this document carefully.

It explains important technical limitations, privacy requirements, and development restrictions that you should understand before starting your project.

Free4Talk External Apps are designed to provide interactive experiences for users in Free4Talk rooms. They are developed and maintained by third-party developers and run inside an iframe.

## 1. Participant Identity & Privacy

Free4Talk prioritizes user privacy. External Apps do not have access to users' personal account information.

### Participant ID

Free4Talk provides each participant with an ID that your application can use to identify them within the current room.

However, please note:

- Participant IDs are temporary and scoped to the current room.
- An ID changes when a user moves to another room.
- IDs are not persistent across different rooms or devices.
- Free4Talk does not provide permanent account IDs or signed authentication tokens to External Apps.

**Do not use participant IDs as permanent user identifiers.**

### Displaying Names & Avatars

If you want to display a participant's name and avatar, you must use the profile iframe provided by Free4Talk.

This allows your application to display profile information without directly exposing that information to your application.

Do not attempt to obtain personal profile information through unauthorized methods.

## 2. Authentication & User Sessions

Free4Talk does not provide an authentication API or signed tokens for External Apps to verify users' Free4Talk accounts on their own backends.

External Apps must not implement separate login or registration systems that request personal information.

Examples of prohibited authentication methods include:

- Google Login or other social login providers.
- Email and password registration or login.
- Phone number verification.
- Other authentication methods that require users to disclose personal information.

### Recommended: Random Device ID

If your application needs to save user preferences, game progress, or application-specific sessions, we recommend generating a random device ID and storing it in your application's `localStorage`.

For example:

1. Generate a random ID when the user first opens your application.
2. Store it in `localStorage`.
3. Send this ID to your own backend when necessary.
4. Use it to associate application-specific data with that device.

If users want to access the same data on another device, you may provide an optional mechanism for manually transferring their device ID.

For example, users can copy their ID from their old device and enter it on their new device.

**Important:** A device ID is an application-specific identifier, not a verified user identity. Do not use it to track users across Free4Talk rooms or build user activity profiles.

## 3. Backend & Browser Storage

You are free to develop and maintain your own backend infrastructure.

External Apps can communicate with their own HTTPS backends and use standard browser storage mechanisms.

Supported mechanisms include:

- `localStorage`
- `sessionStorage`
- `IndexedDB`
- HTTPS API requests to your own backend.
- Other standard browser APIs, subject to browser security restrictions.

You are responsible for securing your own backend and application data.

However, these capabilities must not be used to collect personal information or implement prohibited user tracking or authentication systems.

## 4. Monetization & Commercial Restrictions

Free4Talk External Apps are intended to be free, non-commercial applications created for the community.

We do not permit monetization within External Apps.

The following activities are prohibited:

- Displaying advertisements or promotional banners.
- Selling virtual items, cosmetic items, or virtual gifts.
- Offering paid features or premium functionality.
- Requiring users to pay to access application features or content.
- Redirecting users to external payment pages for application-related purchases.
- Other forms of direct or indirect monetization.

**All features and content must remain free for everyone.**

There are currently no revenue-sharing arrangements because commercial monetization is not permitted.

## 5. Participants & Communication

### PARTICIPANT_LIST

`PARTICIPANT_LIST` does not contain everyone in the Free4Talk voice room.

It only contains participants who:

1. Have opened your External App.
2. Have successfully sent `CMD=READY` to Free4Talk Main.

When a participant closes your External App, they are removed from `PARTICIPANT_LIST`.

Therefore, your application should not assume that `PARTICIPANT_LIST` represents the complete voice room membership.

### Message Size & Frequency

External Apps share Free4Talk's existing communication channel.

There is currently no predefined application-level message size or frequency limit. However, large messages are automatically divided into smaller chunks of approximately 16 KB before transmission.

Please keep the following in mind:

- Avoid sending unnecessary messages.
- Avoid continuously transmitting large amounts of data.
- Split large payloads into smaller chunks.
- Control transmission frequency to avoid excessive bandwidth usage.

Excessive communication can affect Free4Talk's performance and negatively impact other participants.

If your application needs to transfer large amounts of data, implement your own chunking and transmission control mechanisms.

## 6. Application Lifecycle & OWNER

External Apps use participant roles such as `OWNER` and `GUEST`.

The OWNER is responsible for opening the application session and maintaining its shared state.

### When the OWNER Closes the Application

If the OWNER closes and reopens the External App within the same room, the participant IDs provided by Free4Talk remain unchanged.

However:

- These IDs are still temporary and room-scoped.
- Free4Talk does not currently provide automatic ownership transfer when the OWNER leaves.
- Your application should handle the OWNER's departure gracefully.
- Do not assume another participant will automatically become the new OWNER.

If your application requires persistent data, use your own storage or backend rather than relying on Free4Talk participant IDs.

## 7. Policies & Restrictions

All External Apps must comply with the following fundamental requirements.

### User Privacy

External Apps must not:

- Collect users' personal information.
- Track users across different rooms or sessions.
- Attempt to identify users' Free4Talk accounts.
- Fingerprint users or collect device information for tracking purposes.
- Access personal information that Free4Talk does not explicitly provide through its integration API.

### Security

External Apps must not:

- Attempt to bypass Free4Talk's security mechanisms.
- Access unauthorized data from Free4Talk or other applications.
- Request sensitive credentials or authentication information.
- Use deceptive interfaces to obtain personal information.

### Non-commercial Use

External Apps must not contain:

- Advertisements.
- Paid items or virtual gifts.
- Subscriptions or premium features.
- External payment flows for application-related purchases.
- Other monetization mechanisms.

All applications must remain free and respect users' privacy.

## 8. Before Publishing

Before submitting your application to the Free4Talk App Store, make sure that:

- Your application follows the **[External App Integration Protocol](./Integration-Protocol.md)**.
- You do not collect or track users' personal information.
- You do not implement prohibited external authentication systems.
- Your application does not contain advertisements or monetization.
- Your application uses Free4Talk participant IDs only within their intended scope.
- Your application does not negatively affect Free4Talk's performance.
- Your application follows all applicable security and privacy requirements.

All applications are subject to review by the Free4Talk team before publication.

Free4Talk reserves the right to reject, request changes to, suspend, or remove applications that violate these requirements.

---

**Questions?**

If you have questions about the External App architecture, integration protocol, or publishing requirements, please contact the Free4Talk team before proceeding with development.

Send an email to:

**free4talk.help@gmail.com**

Subject:

**Request to Publish an External App on Free4Talk**

Content:

**Your Questions**
