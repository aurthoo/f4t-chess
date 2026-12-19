import { test, expect } from '@playwright/test';

test('two-client realtime sync, game over, rematch, spectator', async ({ page }) => {
  await page.goto('/e2e/multiplayer.html');
  await page.waitForTimeout(800);

  const owner = page.frameLocator('#owner');
  const guest = page.frameLocator('#guest');
  const spectator = page.frameLocator('#spectator');

  // Both apps past the connecting phase; proceed to play.
  // (Guest status may read "New game started" until turn propagation completes.)
  // Owner plays e4; guest must see it immediately.
  await owner.locator('rect[data-square="e2"]').click();
  await owner.locator('rect[data-square="e4"]').click();
  await expect(guest.locator('#fen')).toHaveText(/pppp1ppp/, { timeout: 5000 });
  await expect(guest.locator('#move-list .move-row').first()).toContainText('e4');

  // Guest plays e5; owner must see it immediately.
  await guest.locator('rect[data-square="e7"]').click();
  await guest.locator('rect[data-square="e5"]').click();
  await expect(owner.locator('#fen')).toHaveText(/ppp1ppp/, { timeout: 5000 });
  await expect(owner.locator('#move-list .move-row').first()).toContainText('e5');

  // Owner resigns; guest sees the result and rematches.
  await owner.locator('#resignBtn').click();
  await expect(guest.locator('#status')).toContainText(/resign/i, { timeout: 5000 });
  await expect(guest.locator('#rematchBtn')).toBeVisible();

  await guest.locator('#rematchBtn').click();
  await expect(owner.locator('#fen')).toHaveText(/rnbqkbnr\/pppppppp/, { timeout: 5000 });
  await expect(owner.locator('#move-list .move-row')).toHaveCount(0, { timeout: 5000 });

  // Spectator cannot act but sees the new game.
  await expect(spectator.locator('#resignBtn')).toBeHidden();
  await expect(spectator.locator('#move-list .move-row')).toHaveCount(0);

  await owner.locator('rect[data-square="e2"]').click();
  await owner.locator('rect[data-square="e4"]').click();
  await expect(spectator.locator('#fen')).toHaveText(/pppp1ppp/, { timeout: 5000 });
  await expect(spectator.locator('#move-list .move-row').first()).toContainText('e4');
});