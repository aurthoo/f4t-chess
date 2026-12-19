# Realtime Clock Trace Evidence Template

This file is for diagnostic clock evidence. The temporary harness is
`test-fixtures/clock-trace-harness.html`; it is **not** a production test unless
a trace proves stable.

## Environment

- Date:
- App build/commit:
- Browser and version:
- Free4Talk/production environment:
- Owner hardware/network:
- Guest hardware/network:
- Time control:
- Diagnostic harness run URL:

## Capture Procedure

1. Open the harness in Chromium and let owner/guest initialization complete.
2. Capture at least one normal owner move and one owner authority-loss/reconnect sequence.
3. Export the `trace` JSON shown by the harness (or save the browser report).
4. Identify every timeout candidate and classify it as owner clock, guest clock,
   or local `gameState.checkTimeLoss()`.

## Measured Results

| Metric                            | Result                               | Notes                                     |
| --------------------------------- | ------------------------------------ | ----------------------------------------- |
| Clock cadence                     | Not measured; production unavailable | Local harness DOM snapshots target 250 ms |
| Payload delivery jitter           | Not measured; production unavailable |                                           |
| Responsive threshold              | Not established                      |                                           |
| Paused threshold                  | Not established                      |                                           |
| Normal move captured              | Harness run dependent                |                                           |
| Authority loss/reconnect captured | Harness run dependent                |                                           |

## Timeout Candidates

| Timestamp / trace entry | Candidate source                                        | Evidence | Conclusion |
| ----------------------- | ------------------------------------------------------- | -------- | ---------- |
|                         | owner clock / guest clock / `gameState.checkTimeLoss()` |          |            |

## Production Hardware Availability

Production hardware and/or Free4Talk production access was unavailable in this
environment on 2026-12-19. Accordingly, no production cadence, jitter, responsive,
or paused thresholds are claimed. A local/dev harness run can validate plumbing
and produce candidate traces, but it does not establish production behavior.
