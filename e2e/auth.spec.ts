import { expect, test, type Page } from '@playwright/test';

const AUTH_BASE_URL = 'http://localhost:8080';
const MAILPIT_BASE_URL = 'http://127.0.0.1:8025';
const PASSWORD = 'E2e-Password-2026!';

interface MailpitMessageSummary {
  ID: string;
  To?: { Address?: string }[];
}

interface MailpitMessagesResponse {
  messages?: MailpitMessageSummary[];
}

interface MailpitMessageDetail {
  HTML?: string;
  Text?: string;
}

let authStackAvailable = false;

async function detectAuthStack(): Promise<boolean> {
  try {
    const health = await fetch(`${AUTH_BASE_URL}/api/health/ready`);
    if (!health.ok) {
      return false;
    }
    const probe = await fetch(`${AUTH_BASE_URL}/api/auth/verify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: 'e2e-probe' }),
    });
    return probe.status !== 404;
  } catch {
    return false;
  }
}

test.beforeAll(async () => {
  authStackAvailable = await detectAuthStack();
});

function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

async function waitForMailToken(email: string, path: 'verify' | 'reset-password'): Promise<string> {
  const deadline = Date.now() + 20_000;
  const tokenPattern = new RegExp(`${path.replace('/', '\\/')}#token=([^\\s"'<>]+)`);
  while (Date.now() < deadline) {
    const listResponse = await fetch(`${MAILPIT_BASE_URL}/api/v1/messages?limit=100`);
    if (listResponse.ok) {
      const list = (await listResponse.json()) as MailpitMessagesResponse;
      const message = list.messages?.find((item) =>
        item.To?.some((to) => to.Address?.toLowerCase() === email.toLowerCase()),
      );
      if (message !== undefined) {
        const detailResponse = await fetch(`${MAILPIT_BASE_URL}/api/v1/message/${message.ID}`);
        if (detailResponse.ok) {
          const detail = (await detailResponse.json()) as MailpitMessageDetail;
          const content = `${detail.HTML ?? ''}\n${detail.Text ?? ''}`;
          const match = tokenPattern.exec(content);
          if (match?.[1] !== undefined) {
            return decodeURIComponent(match[1]);
          }
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Письмо для ${email} не найдено в Mailpit`);
}

async function fillRegistrationForm(
  page: Page,
  values: {
    email: string;
    fullName: string;
    role: 'ORGANIZER' | 'PURCHASER' | 'SUPPLIER' | 'COURIER';
    supplierName?: string;
    pickupAddress?: string;
  },
): Promise<void> {
  await page.goto(`${AUTH_BASE_URL}/register`);
  await expect(page.getByRole('heading', { level: 1, name: 'Четверочка' })).toBeVisible();
  await page.getByLabel('Электронная почта', { exact: true }).fill(values.email);
  await page.getByLabel('Пароль', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Имя и фамилия', { exact: true }).fill(values.fullName);
  await page.getByLabel('Роль', { exact: true }).selectOption(values.role);
  if (values.role === 'SUPPLIER') {
    await page.getByLabel('Название поставщика').fill(values.supplierName ?? 'ООО Поставщик E2E');
    await page
      .getByLabel('Адрес самовывоза')
      .fill(values.pickupAddress ?? 'г. Тестовск, ул. Складская, д. 1');
  }
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
  await expect(page.getByText('Регистрация завершена')).toBeVisible();
}

test('публичная форма регистрации не предлагает роль ADMIN', async ({ page }) => {
  await page.goto('/register');
  await expect(page.getByRole('heading', { level: 1, name: 'Четверочка' })).toBeVisible();
  const values = await page
    .locator('#register-role option')
    .evaluateAll((options) => options.map((option) => option.getAttribute('value')));
  expect(values).toEqual(['ORGANIZER', 'PURCHASER', 'SUPPLIER', 'COURIER']);
  await expect(page.locator('#register-role option[value="ADMIN"]')).toHaveCount(0);
});

test('страницы аутентификации на ширине 360 px без горизонтального скролла', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/login', '/register', '/verify', '/forgot-password', '/reset-password']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: 'Четверочка' })).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasHorizontalOverflow, `Горизонтальный скролл на ${path}`).toBe(false);
  }
});

test('ORGANIZER: регистрация → подтверждение по токену → вход → профиль → выход', async ({
  page,
}) => {
  test.skip(!authStackAvailable, 'Требуется запущенный backend и БД (E2E_AUTH_BASE_URL)');
  const email = uniqueEmail('organizer');
  const fullName = 'E2E Организатор';

  await fillRegistrationForm(page, { email, fullName, role: 'ORGANIZER' });
  const token = await waitForMailToken(email, 'verify');

  await page.goto(`${AUTH_BASE_URL}/verify#token=${encodeURIComponent(token)}`);
  await expect(page.getByText('Почта подтверждена. Аккаунт активирован.')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');

  await page.goto(`${AUTH_BASE_URL}/login`);
  await page.getByLabel('Электронная почта', { exact: true }).fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/`);
  await expect(page.getByRole('button', { name: 'Выйти' }).first()).toBeVisible();

  await page.getByRole('link', { name: 'Профиль' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Профиль' })).toBeVisible();

  const updatedName = 'E2E Организатор Обновлённый';
  await page.getByLabel('Имя и фамилия', { exact: true }).fill(updatedName);
  await page.getByRole('button', { name: 'Сохранить изменения' }).click();
  await expect(page.getByText('Профиль обновлён.')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Профиль' })).toBeVisible();
  await expect(page.getByLabel('Имя и фамилия', { exact: true })).toHaveValue(updatedName);

  await page.getByRole('button', { name: 'Выйти' }).first().click();
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/login`);
  await expect(page.getByRole('heading', { level: 2, name: 'Вход' })).toBeVisible();
});

test('SUPPLIER: регистрация → подтверждение → вход показывает ожидание одобрения', async ({
  page,
}) => {
  test.skip(!authStackAvailable, 'Требуется запущенный backend и БД (E2E_AUTH_BASE_URL)');
  const email = uniqueEmail('supplier');

  await fillRegistrationForm(page, {
    email,
    fullName: 'E2E Поставщик',
    role: 'SUPPLIER',
  });
  const token = await waitForMailToken(email, 'verify');

  await page.goto(`${AUTH_BASE_URL}/verify#token=${encodeURIComponent(token)}`);
  await expect(page.getByText(/ожидает одобрения администратора/i)).toBeVisible();

  await page.goto(`${AUTH_BASE_URL}/login`);
  await page.getByLabel('Электронная почта', { exact: true }).fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.getByText('Учётная запись ожидает одобрения')).toBeVisible();
  await expect(page.getByText(/Дождитесь одобрения/i)).toBeVisible();
});
