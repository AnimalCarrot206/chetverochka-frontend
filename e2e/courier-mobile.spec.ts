import { expect, test } from '@playwright/test';
import {
  DEMO_ACCOUNTS,
  DEMO_BASE_URL,
  expectNoHorizontalOverflow,
  isDemoStackAvailable,
  loginDemo,
} from './demo-helpers';

let stackAvailable = false;

test.beforeAll(async () => {
  stackAvailable = await isDemoStackAvailable();
});

test('T26: тёмная тема и основной сценарий курьера на 360 px без горизонтального скролла', async ({
  page,
}) => {
  test.skip(!stackAvailable, 'Требуется запущенный демо-стенд http://localhost:8080');
  await page.setViewportSize({ width: 360, height: 740 });

  await page.goto(`${DEMO_BASE_URL}/login`);
  await page.getByRole('button', { name: /Тема оформления/ }).click();
  await page.getByRole('menuitemradio', { name: 'Тёмная' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  await loginDemo(page, DEMO_ACCOUNTS.courier);
  await expect(page.locator('html')).toHaveClass(/dark/);

  await page.goto(`${DEMO_BASE_URL}/orders/free`);
  await expect(page.getByRole('heading', { level: 1, name: 'Свободные заказы' })).toBeVisible();
  await expect(page.getByText('Заказ 76000000').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Взять заказ' }).first()).toBeVisible();
  await expectNoHorizontalOverflow(page, '/orders/free');

  await page.getByRole('button', { name: 'Взять заказ' }).first().click();
  await expect(page).toHaveURL(`${DEMO_BASE_URL}/deliveries`);
  await expect(page.getByRole('heading', { level: 1, name: 'Доставки' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Вернуть в очередь' })).toBeVisible();
  await expect(page.getByText('Посылка №1').first()).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expectNoHorizontalOverflow(page, '/deliveries');

  await page.getByRole('link', { name: 'Маршрутный лист' }).click();
  await expect(page).toHaveURL(`${DEMO_BASE_URL}/deliveries/route`);
  await expect(page.getByRole('heading', { level: 1, name: 'Маршрутный лист' })).toBeVisible();
  await expect(page.getByText('1. Забор')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Отметить забор' }).first()).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expectNoHorizontalOverflow(page, '/deliveries/route');

  await page.getByRole('link', { name: 'К назначенным доставкам' }).click();
  await expect(page).toHaveURL(`${DEMO_BASE_URL}/deliveries`);
  await page.getByRole('button', { name: 'Вернуть в очередь' }).click();
  await expect(page.getByRole('button', { name: 'Вернуть в очередь' })).toHaveCount(0);

  await page.goto(`${DEMO_BASE_URL}/orders/free`);
  await expect(page.getByText('Заказ 76000000').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Взять заказ' }).first()).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expectNoHorizontalOverflow(page, '/orders/free');
});
