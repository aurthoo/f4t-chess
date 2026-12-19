import { test, expect } from '@playwright/test';

test('persistence E2E: owner', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=owner');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try { const r = JSON.parse(text); return r && typeof r.pass === 'boolean' ? r : null; } catch { return null; }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.pass).toBe(true);
  expect(data.restored).toBe(true);
  expect(data.fensMatch).toBe(true);
  expect(data.rowsMatch).toBe(true);
  expect(data.clockOk).toBe(true);
  expect(data.noNewGameStatus).toBe(true);
  expect(data.snapshotMovesMatch).toBe(true);
});

test('persistence E2E: guest', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=guest');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try { const r = JSON.parse(text); return r && typeof r.pass === 'boolean' ? r : null; } catch { return null; }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.pass).toBe(true);
  expect(data.fensMatch).toBe(true);
  expect(data.rowsMatch).toBe(true);
  expect(data.clockOk).toBe(true);
  expect(data.noNewGameStatus).toBe(true);
  expect(data.snapshotMovesMatch).toBe(true);
});

test('persistence E2E: spectator', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=spectator');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try { const r = JSON.parse(text); return r && typeof r.pass === 'boolean' ? r : null; } catch { return null; }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.pass).toBe(true);
  expect(data.moveBlocked).toBe(true);
  expect(data.clockStable).toBe(true);
  expect(data.controlsHidden).toBe(true);
  expect(data.setupDisabled).toBe(true);
  expect(data.drawResignDisabled).toBe(true);
});

test('persistence E2E: rematch', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=rematch');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try { const r = JSON.parse(text); return r && typeof r.pass === 'boolean' ? r : null; } catch { return null; }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.pass).toBe(true);
  expect(data.beforeRows).toHaveLength(1);
  expect(data.afterRows).toHaveLength(0);
  expect(data.rematchVisible).toBe(true);
  expect(data.resetToInitial).toBe(true);
});

test('variant E2E: chess960', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=variant&variant=chess960');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try { const r = JSON.parse(text); return r && typeof r.pass === 'boolean' ? r : null; } catch { return null; }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.pass).toBe(true);
  expect(data.variant).toBe('chess960');
  expect(data.fenChanged).toBe(true);
  expect(data.rowsAfter.length).toBeGreaterThan(0);
});

test('variant E2E: kingofthehill', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=variant&variant=kingofthehill');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try { const r = JSON.parse(text); return r && typeof r.pass === 'boolean' ? r : null; } catch { return null; }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.pass).toBe(true);
  expect(data.variant).toBe('kingofthehill');
});

test('variant E2E: threecheck', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=variant&variant=threecheck');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try { const r = JSON.parse(text); return r && typeof r.pass === 'boolean' ? r : null; } catch { return null; }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.pass).toBe(true);
  expect(data.variant).toBe('threecheck');
});

test('draw E2E', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=draw');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try { const r = JSON.parse(text); return r && typeof r.pass === 'boolean' ? r : null; } catch { return null; }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.pass).toBe(true);
  expect(data.status.toLowerCase()).toContain('draw');
  expect(data.rematchVisible).toBe(true);
  expect(data.resetToInitial).toBe(true);
  expect(data.afterRows).toHaveLength(0);
});

test('undo/redo E2E', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=undo');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try { const r = JSON.parse(text); return r && typeof r.pass === 'boolean' ? r : null; } catch { return null; }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.undoneToStart).toBe(true);
  expect(data.rowsCleared).toBe(true);
  expect(data.redone).toBe(true);
  expect(data.rowsRestored).toBe(true);
  expect(data.pass).toBe(true);
});

test('resign E2E', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=resign');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try { const r = JSON.parse(text); return r && typeof r.pass === 'boolean' ? r : null; } catch { return null; }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.pass).toBe(true);
  expect(data.status.toLowerCase()).toContain('resign');
  expect(data.rematchVisible).toBe(true);
  expect(data.resetToInitial).toBe(true);
  expect(data.afterRows).toHaveLength(0);
});

test('diagnostic realtime clock trace harness', async ({ page }) => {
  await page.goto('/test-fixtures/clock-trace-harness.html');
  await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try {
      const report = JSON.parse(text);
      return typeof report.pass === 'boolean';
    } catch {
      return false;
    }
  }, null, { timeout: 30000 });
  const report = await page.evaluate(() => window.clockTraceReport);
  expect(report.diagnostic).toBe(true);
  expect(Array.isArray(report.trace)).toBe(true);
  expect(report.trace.length).toBeGreaterThan(0);
});
async function realtimeAcceptance(page, scenario) {
  await page.goto(`/e2e/harness.html?scenario=realtime-${scenario}`);
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try { const r = JSON.parse(text); return r && typeof r.pass === 'boolean' ? r : null; } catch { return null; }
  }, null, { timeout: 60000 });
  return report.jsonValue();
}

test('realtime acceptance: broadcast challenge', async ({ page }) => {
  const data = await realtimeAcceptance(page, 'challenge');
  expect(data.broadcastChallenge).toBe(true);
  expect(data.pass).toBe(true);
});

test('realtime acceptance: exactly one accept', async ({ page }) => {
  const data = await realtimeAcceptance(page, 'exactly-one-accept');
  expect(data.pass).toBe(true);
  expect(data.guestReceived).toBe(true);
  expect(data.exactlyOneAccept).toBe(true);
});

test('realtime acceptance: decline/cancel', async ({ page }) => {
  const data = await realtimeAcceptance(page, 'decline-cancel');
  expect(data.pass).toBe(true);
  expect(data.guestLobby).toBe(true);
  expect(data.ownerLobby).toBe(true);
});

test('realtime acceptance: pre-start move blocking', async ({ page }) => {
  const data = await realtimeAcceptance(page, 'pre-start');
  expect(data.pass).toBe(true);
  expect(data.preStartBlocked).toBe(true);
});

test('realtime acceptance: owner guest board parity', async ({ page }) => {
  const data = await realtimeAcceptance(page, 'board-parity');
  expect(data.pass).toBe(true);
  expect(data.boardParity).toBe(true);
});

test('realtime acceptance: sync join', async ({ page }) => {
  const data = await realtimeAcceptance(page, 'sync-join');
  expect(data.pass).toBe(true);
  expect(data.syncJoin).toBe(true);
});

test('realtime acceptance: stale/duplicate move', async ({ page }) => {
  const data = await realtimeAcceptance(page, 'stale-duplicate');
  expect(data.pass).toBe(true);
  expect(data.staleDuplicateSafe).toBe(true);
});

test('realtime acceptance: clock authority', async ({ page }) => {
  const data = await realtimeAcceptance(page, 'clock-authority');
  expect(data.pass).toBe(true);
  expect(data.clockAuthority).toBe(true);
});

test('realtime acceptance: owner reconnect', async ({ page }) => {
  const data = await realtimeAcceptance(page, 'owner-reconnect');
  expect(data.pass).toBe(true);
  expect(data.ownerReconnect).toBe(true);
  expect(data.priorMatchRestored).toBe(true);
  expect(data.recoveredMatchId).toBe(true);
  expect(data.recoverableMatchSnapshot).toBe(true);
  expect(data.boardParity).toBe(true);
  expect(data.runtimeOwnerAvailable).toBe(true);
  expect(data.runtimeGuestAvailable).toBe(true);
  expect(data.runtimeOwnerMatchIdMatches).toBe(true);
  expect(data.runtimeOwnerStarted).toBe(true);
  expect(data.runtimeGuestStarted).toBe(true);
});
