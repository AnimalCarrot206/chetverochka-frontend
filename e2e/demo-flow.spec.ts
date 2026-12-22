import { expect, test } from '@playwright/test';
import {
  DEMO_ACCOUNTS,
  DEMO_BASE_URL,
  DEMO_IDS,
  isDemoStackAvailable,
  loginDemo,
  logoutDemo,
} from './demo-helpers';

let stackAvailable = false;

test.beforeAll(async () => {
  stackAvailable = await isDemoStackAvailable();
});

test('ORGANIZER: мероприятия, заявка на согласовании и тестовая оплата заказа', async ({
  page,
}) => {
  test.skip(!stackAvailable, 'Требуется запущенный демо-стенд http://localhost:8080');
  await loginDemo(page, DEMO_ACCOUNTS.organizer);

  await page.goto(`${DEMO_BASE_URL}/events`);
  await expect(page.getByRole('heading', { level: 1, name: 'Мероприятия' })).toBeVisible();
  await expect(page.getByText('Городской пикник «Четверочка»').first()).toBeVisible();
  await expect(page.getByText('Благотворительный вечер «Тёплый вечер»').first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/requests/${DEMO_IDS.requestReview}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Посуда и декор для пикника');
  await expect(page.getByText('На согласовании', { exact: true }).first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/requests/${DEMO_IDS.requestReview}/review`);
  await expect(page.getByRole('heading', { level: 1, name: 'Согласование сметы' })).toBeVisible();
  await expect(page.getByText(/936,50/).first()).toBeVisible();
  await expect(page.getByText(/1\s?000,00/).first()).toBeVisible();
  await expect(page.getByText(/Смета №1/).first()).toBeVisible();

  for (const [requestId, title, status] of [
    [DEMO_IDS.requestDraft, 'Закупка напитков для вечера', 'Черновик'],
    [DEMO_IDS.requestNew, 'Оформление сцены и фотозоны', 'Новая'],
    [DEMO_IDS.requestCompleted, 'Напитки и посуда для прошедшего вечера', 'Завершено'],
  ] as const) {
    await page.goto(`${DEMO_BASE_URL}/requests/${requestId}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(title);
    await expect(page.getByText(status, { exact: true }).first()).toBeVisible();
  }

  await page.goto(`${DEMO_BASE_URL}/orders`);
  await expect(page.getByRole('heading', { level: 1, name: 'Заказы' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Открыть заказ' }).first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/orders/${DEMO_IDS.orderAwaitingPayment}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Заказ 76000000' })).toBeVisible();
  await expect(page.getByText(/1\s?300,00/).first()).toBeVisible();
  const paymentStatus = page.getByTestId('payment-status');
  const statusText = (await paymentStatus.textContent()) ?? '';
  if (statusText.includes('Ожидает оплаты')) {
    await page.getByRole('link', { name: 'Оплатить', exact: true }).click();
    await expect(page).toHaveURL(`${DEMO_BASE_URL}/orders/${DEMO_IDS.orderAwaitingPayment}/pay`);
    await expect(page.getByRole('heading', { level: 1, name: 'Оплата заказа' })).toBeVisible();
    await expect(page.getByRole('note')).toContainText('Учебная оплата');
    await page.getByRole('button', { name: 'Заполнить тестовыми данными' }).click();
    await expect(page.locator('#pay-card-number')).toHaveValue('4242 4242 4242 4242');
    await expect(page.locator('#pay-card-holder')).toHaveValue('TEST USER');
    await page.getByRole('button', { name: 'Оплатить', exact: true }).click();
    await expect(page).toHaveURL(`${DEMO_BASE_URL}/orders/${DEMO_IDS.orderAwaitingPayment}`);
    await expect(page.getByTestId('payment-status')).toHaveText('Оплачено');
  } else {
    await expect(paymentStatus).toHaveText('Оплачено');
  }
  await expect(page.getByText('Оплачено', { exact: true }).first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/orders/${DEMO_IDS.orderReady}`);
  await expect(page.getByTestId('payment-status')).toHaveText('Оплачено');
  await expect(page.getByText('Готов к доставке', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Посылка №1').first()).toBeVisible();
  await expect(page.getByText('Посылка №2').first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/orders/${DEMO_IDS.orderCompleted}`);
  await expect(page.getByTestId('payment-status')).toHaveText('Оплачено');
  await expect(page.getByText('Принята', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Посылки' })).toBeVisible();
  await expect(page.getByText('Посылка №1').first()).toBeVisible();

  await logoutDemo(page);
});

test('PURCHASER: свободные заявки, сравнение предложений и отчёты', async ({ page }) => {
  test.skip(!stackAvailable, 'Требуется запущенный демо-стенд http://localhost:8080');
  await loginDemo(page, DEMO_ACCOUNTS.purchaser);

  await page.goto(`${DEMO_BASE_URL}/requests/free`);
  await expect(page.getByRole('heading', { level: 1, name: 'Свободные заявки' })).toBeVisible();
  await expect(page.getByText('Оформление сцены и фотозоны').first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/requests/${DEMO_IDS.requestReview}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Посуда и декор для пикника');
  await page.getByRole('link', { name: 'Сравнение и смета' }).click();
  await expect(page).toHaveURL(`${DEMO_BASE_URL}/requests/${DEMO_IDS.requestReview}/comparison`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Сравнение предложений' }),
  ).toBeVisible();
  await expect(page.getByText('Матрица сравнения')).toBeVisible();
  await expect(page.getByText('Посуда и сервировка').first()).toBeVisible();
  await expect(page.getByText('Декор и оформление').first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/reports`);
  await expect(page.getByRole('heading', { level: 1, name: 'Отчёты' })).toBeVisible();

  await logoutDemo(page);
});

test('SUPPLIER и ADMIN: приглашения, заказы, справочники и аудит', async ({ page }) => {
  test.skip(!stackAvailable, 'Требуется запущенный демо-стенд http://localhost:8080');
  await loginDemo(page, DEMO_ACCOUNTS.supplier);

  await page.goto(`${DEMO_BASE_URL}/invitations`);
  await expect(page.getByRole('heading', { level: 1, name: 'Приглашения' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Посуда и декор для пикника' }).first(),
  ).toBeVisible();
  await page.goto(`${DEMO_BASE_URL}/invitations/${DEMO_IDS.invitationReviewSupplier1}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Посуда и декор для пикника');
  await expect(page.getByText('Ответ получен', { exact: true }).first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/orders`);
  await expect(page.getByRole('heading', { level: 1, name: 'Заказы' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Открыть заказ' }).first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/orders/${DEMO_IDS.orderReady}`);
  await expect(page.getByTestId('payment-status')).toHaveText('Оплачено');
  await expect(page.getByRole('heading', { name: 'Посылки' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Документы' })).toBeVisible();
  await expect(page.getByText('Посылка №1').first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/orders/${DEMO_IDS.orderCompleted}`);
  await expect(page.getByTestId('payment-status')).toHaveText('Оплачено');
  await expect(page.getByRole('heading', { name: 'Документы' })).toBeVisible();
  await expect(page.getByText('Посылка №1').first()).toBeVisible();

  await logoutDemo(page);
  await loginDemo(page, DEMO_ACCOUNTS.admin);

  await page.goto(`${DEMO_BASE_URL}/admin/users`);
  await expect(page.getByRole('heading', { level: 1, name: 'Пользователи' })).toBeVisible();
  await expect(page.getByText(DEMO_ACCOUNTS.purchaser).first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/admin/catalog`);
  await expect(page.getByRole('heading', { level: 1, name: 'Справочники каталога' })).toBeVisible();
  await expect(page.getByText('Посуда', { exact: true }).first()).toBeVisible();

  await page.goto(`${DEMO_BASE_URL}/admin/audit`);
  await expect(page.getByRole('heading', { level: 1, name: 'Аудит' })).toBeVisible();
  await expect(page.getByText('Фильтры')).toBeVisible();
});
