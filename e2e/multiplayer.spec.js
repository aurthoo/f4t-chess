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