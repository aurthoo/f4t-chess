import { test, expect } from '@playwright/test';

const scenarios = ['owner', 'guest', 'spectator', 'rematch'];

for (const scenario of scenarios) {
  test(`${scenario} E2E`, async ({ page }) => {
    await page.goto(`/e2e/harness.html?scenario=${scenario}`);

    const report = await page.waitForFunction(() => {
      const text = document.getElementById('report')?.textContent || '';
      try {
        const result = JSON.parse(text);
        return result && typeof result.pass === 'boolean' ? result : null;
      } catch {
        return null;
      }
    }, null, { timeout: 30000 });

    const data = await report.jsonValue();
    expect(data).toBeTruthy();
    expect(data.scenario).toBe(scenario);
    expect(data.pass).toBe(true);

    if (scenario === 'spectator') {
      expect(data.moveBlocked).toBe(true);
      expect(data.clockStable).toBe(true);
      expect(data.controlsHidden).toBe(true);
      expect(data.setupDisabled).toBe(true);
      expect(data.drawResignDisabled).toBe(true);
    } else if (scenario === 'rematch') {
      expect(data.gameOver).toBe(true);
      expect(data.rematchVisible).toBe(true);
      expect(data.beforeRows).toHaveLength(1);
      expect(data.afterRows).toHaveLength(0);
      expect(data.resetToInitial).toBe(true);
    } else {
      expect(data.fensMatch).toBe(true);
      expect(data.rowsMatch).toBe(true);
      expect(data.clockOk).toBe(true);
      expect(data.noNewGameStatus).toBe(true);
    }
  });
}

for (const variant of ['chess960', 'kingofthehill', 'threecheck']) {
  test(`${variant} variant E2E`, async ({ page }) => {
    await page.goto(`/e2e/harness.html?scenario=variant&variant=${variant}`);
    const report = await page.waitForFunction(() => {
      const text = document.getElementById('report')?.textContent || '';
      try {
        const result = JSON.parse(text);
        return result && typeof result.pass === 'boolean' ? result : null;
      } catch {
        return null;
      }
    }, null, { timeout: 30000 });
    const data = await report.jsonValue();
    expect(data.pass).toBe(true);
    expect(data.variant).toBe(variant);
    expect(data.fenBefore).toBe(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    );
    expect(data.rowsBefore).toHaveLength(0);
    expect(data.fenChanged).toBe(true);
    expect(data.rowsAfter.length).toBeGreaterThan(0);
  });
}

test('draw E2E', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=draw');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try {
      const result = JSON.parse(text);
      return result && typeof result.pass === 'boolean' ? result : null;
    } catch {
      return null;
    }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.pass).toBe(true);
  expect(data.status.toLowerCase()).toContain('draw');
  expect(data.rematchVisible).toBe(true);
  expect(data.resetToInitial).toBe(true);
  expect(data.afterRows).toHaveLength(0);
});

test('resign E2E', async ({ page }) => {
  await page.goto('/e2e/harness.html?scenario=resign');
  const report = await page.waitForFunction(() => {
    const text = document.getElementById('report')?.textContent || '';
    try {
      const result = JSON.parse(text);
      return result && typeof result.pass === 'boolean' ? result : null;
    } catch {
      return null;
    }
  }, null, { timeout: 30000 });
  const data = await report.jsonValue();
  expect(data.pass).toBe(true);
  expect(data.status.toLowerCase()).toContain('resign');
  expect(data.rematchVisible).toBe(true);
  expect(data.resetToInitial).toBe(true);
  expect(data.afterRows).toHaveLength(0);
});