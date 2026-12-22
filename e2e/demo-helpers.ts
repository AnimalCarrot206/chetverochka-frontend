import { expect, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const DEMO_BASE_URL = process.env.DEMO_BASE_URL ?? 'http://localhost:8080';

export const DEMO_ACCOUNTS = {
  admin: 'admin@chetverochka.test',
  organizer: 'organizer@chetverochka.test',
  purchaser: 'buyer@chetverochka.test',
  supplier: 'supplier1@chetverochka.test',
  courier: 'courier@chetverochka.test',
} as const;

export const DEMO_IDS = {
  requestReview: '70000000-0000-4000-8000-000000000001',
  requestDraft: '70000000-0000-4000-8000-000000000002',
  requestNew: '70000000-0000-4000-8000-000000000003',
  requestOrdered: '70000000-0000-4000-8000-000000000004',
  requestReady: '70000000-0000-4000-8000-000000000005',
  requestCompleted: '70000000-0000-4000-8000-000000000006',
  invitationReviewSupplier1: '72000000-0000-4000-8000-000000000001',
  orderAwaitingPayment: '76000000-0000-4000-8000-000000000011',
  orderReady: '76000000-0000-4000-8000-000000000021',
  orderCompleted: '76000000-0000-4000-8000-000000000031',
} as const;

function readDemoPasswordFromEnvFile(): string | undefined {
  const candidates = [
    resolve(process.cwd(), '../chetverochka-backend/.env'),
    resolve(process.cwd(), 'chetverochka-backend/.env'),
  ];
  for (const path of candidates) {
    if (!existsSync(path)) {
      continue;
    }
    const lines = readFileSync(path, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (line.startsWith('DEMO_PASSWORD=')) {
        const value = line.slice('DEMO_PASSWORD='.length).trim();
        if (value.length > 0) {
          return value;
        }
      }
    }
  }
  return undefined;
}

export function getDemoPassword(): string {
  const fromProcess = process.env.DEMO_PASSWORD;
  if (fromProcess !== undefined && fromProcess !== '') {
    return fromProcess;
  }
  const fromFile = readDemoPasswordFromEnvFile();
  if (fromFile === undefined) {
    throw new Error(
      'DEMO_PASSWORD не задан: укажите его в окружении или в chetverochka-backend/.env',
    );
  }
  return fromFile;
}

export async function isDemoStackAvailable(): Promise<boolean> {
  try {
    const response = await fetch(`${DEMO_BASE_URL}/api/health/ready`);
    return response.ok;
  } catch {
    return false;
  }
}

export async function loginDemo(page: Page, email: string): Promise<void> {
  await page.goto(`${DEMO_BASE_URL}/login`);
  await expect(page.getByRole('heading', { level: 1, name: 'Четверочка' })).toBeVisible();
  await page.getByLabel('Электронная почта', { exact: true }).fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(getDemoPassword());
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page).not.toHaveURL(`${DEMO_BASE_URL}/login`);
  await page.goto(`${DEMO_BASE_URL}/`);
  await expect(page.getByRole('heading', { level: 1, name: 'Четверочка' })).toBeVisible();
}

export async function logoutDemo(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Выйти' }).click();
  await expect(page).toHaveURL(`${DEMO_BASE_URL}/login`);
}

export async function expectNoHorizontalOverflow(page: Page, path: string): Promise<void> {
  await expect(page).toHaveURL(`${DEMO_BASE_URL}${path}`);
  const sizes = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(sizes.scrollWidth, `Горизонтальный скролл всей страницы на ${path}`).toBeLessThanOrEqual(
    sizes.clientWidth,
  );
}
