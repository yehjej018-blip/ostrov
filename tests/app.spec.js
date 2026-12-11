// @ts-check
const { test, expect } = require('@playwright/test');

const NOW = new Date(2026, 11, 12, 1, 10).getTime();

async function setup(page) {
  await page.addInitScript((now) => { window.__NOW__ = now; }, NOW);
  await page.goto('/');
  await page.fill('#ob-name-a', 'Денис');
  await page.fill('#ob-name-b', 'Аня');
  await page.fill('#ob-date', '2026-03-02');
  await page.click('#ob-start');
}

test('первый запуск: имена, дата, счётчик дней', async ({ page }) => {
  await setup(page);
  await expect(page.locator('#days-big')).toHaveText('285 дней вместе');
  await expect(page.locator('#names')).toHaveText('Денис и Аня');
  await expect(page.locator('#next-card')).toContainText('300 дней');
});

test('данные сохраняются после перезагрузки', async ({ page }) => {
  await setup(page);
  await page.reload();
  await expect(page.locator('#days-big')).toHaveText('285 дней вместе');
  await expect(page.locator('#onboarding')).toBeHidden();
});

test('предметы острова открываются по дням', async ({ page }) => {
  await setup(page);
  await expect(page.locator('#island img[src="img/house.webp"]')).toHaveCount(1); // домик (100 дней)
  await expect(page.locator('#island img[src="img/house2.webp"]')).toHaveCount(0); // второй этаж с 300 дней
  await expect(page.locator('#island .float')).toHaveCount(0); // шар только с 1000 дней
  await expect(page.locator('#island img[src="img/pond.webp"]')).toHaveClass(/color/); // свежий предмет цветной
  await expect(page.locator('#island img[src="img/bench.webp"]')).toHaveClass(/bw/); // старый чб
});

test('воспоминание встаёт табличкой на остров', async ({ page }) => {
  await setup(page);
  await page.click('#add-memory');
  await page.fill('#m-title', 'каток');
  await page.click('#m-save');
  await expect(page.locator('#island .mem')).toContainText('каток');
  await expect(page.locator('.mem-row')).toHaveCount(1);
});

test('аватарка ставится из файла', async ({ page }) => {
  await setup(page);
  await page.click('[data-tab=us]');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const chooser = page.waitForEvent('filechooser');
  await page.locator('#tab-us [data-avatar-pick=a]').click();
  await (await chooser).setFiles({ name: 'a.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('.pair [data-av=a]')).toHaveClass(/has/);
});

test('вехи: странные и первые разы', async ({ page }) => {
  await setup(page);
  await page.click('[data-tab=miles]');
  await expect(page.locator('#miles-list')).toContainText('500 000 минут');
  await expect(page.locator('#miles-list')).toContainText('12 февраля 2027');
  await expect(page.locator('#miles-list')).toContainText('Первый Новый год вместе');
  await page.locator('.mile.done').first().click();
  await expect(page.locator('#celebrate')).toBeVisible();
});

test('капсула: письмо запечатано до даты', async ({ page }) => {
  await setup(page);
  await page.click('[data-tab=capsule]');
  await page.click('#write-letter');
  await page.fill('#l-text', 'Секрет');
  await page.click('#l-save');
  await expect(page.locator('.letter')).toContainText('откроется 2 марта 2027');
  await page.locator('.letter').click();
  await expect(page.locator('#dlg')).not.toBeVisible();
});

test('вопрос дня: ответы видны, когда ответили оба', async ({ page }) => {
  await setup(page);
  await page.click('[data-tab=capsule]');
  await page.click('[data-answer=a]');
  await page.fill('#q-text', 'каток');
  await page.click('#q-save');
  await expect(page.locator('#qday')).not.toContainText('каток');
  await page.click('[data-answer=b]');
  await page.fill('#q-text', 'кино');
  await page.click('#q-save');
  await expect(page.locator('#qday')).toContainText('каток');
  await expect(page.locator('#qday')).toContainText('кино');
});

test('фотку на острове можно перетащить, позиция сохраняется', async ({ page }) => {
  await setup(page);
  await page.click('#add-memory'); await page.fill('#m-title', 'кино'); await page.click('#m-save');
  const mem = page.locator('#island .mem').first(); await mem.scrollIntoViewIfNeeded();
  const bb = await mem.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down();
  await page.mouse.move(bb.x + bb.width / 2 - 50, bb.y + bb.height / 2 - 20, { steps: 6 }); await page.mouse.up();
  const pos = await page.evaluate(() => JSON.parse(localStorage.getItem('ostrov-v1')).memories[0].pos);
  expect(pos && pos.x).toBeTruthy();
  await expect(page.locator('#dlg')).not.toHaveAttribute('open', '');
});

test('тап по домику приближает, кнопка отдаляет', async ({ page }) => {
  await setup(page);
  const house = page.locator('#island .o-house'); await house.scrollIntoViewIfNeeded(); await house.click();
  await expect(page.locator('#island-wrap')).toHaveClass(/zoomed/);
  await page.click('#zoom-out');
  await expect(page.locator('#island-wrap')).not.toHaveClass(/zoomed/);
});

test('нет эмодзи в вехах и кнопок копии', async ({ page }) => {
  await setup(page);
  await expect(page.locator('#export')).toHaveCount(0);
  await page.click('[data-tab=miles]');
  const txt = await page.locator('#miles-list').innerText();
  expect(/[\u{1F300}-\u{1FAFF}\u2744]/u.test(txt)).toBeFalsy();
  await expect(page.locator('#miles-list .ic').first()).toBeVisible();
});
