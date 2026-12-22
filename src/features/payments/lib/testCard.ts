export const TEST_CARD_NUMBER = '4242 4242 4242 4242';
export const TEST_CARD_DIGITS = '4242424242424242';
export const TEST_CARD_HOLDER = 'TEST USER';
export const TEST_CARD_CVC = '123';

export interface TestCardInput {
  number: string;
  holder: string;
  month: string;
  year: string;
  cvc: string;
}

export interface TestCardErrors {
  number?: string;
  holder?: string;
  month?: string;
  year?: string;
  cvc?: string;
}

export function normalizeCardNumber(value: string): string {
  return value.replace(/\s+/g, '');
}

/** Алгоритм Луна: справа налево, каждая вторая цифра удваивается, из >9 вычитается 9. */
export function passesLuhn(digits: string): boolean {
  if (!/^\d+$/.test(digits)) {
    return false;
  }
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    const code = digits.charCodeAt(index) - 48;
    let value = code;
    if (double) {
      value *= 2;
      if (value > 9) {
        value -= 9;
      }
    }
    sum += value;
    double = !double;
  }
  return sum % 10 === 0;
}

export function validateTestCard(input: TestCardInput, now: Date = new Date()): TestCardErrors {
  const errors: TestCardErrors = {};
  const digits = normalizeCardNumber(input.number);
  if (!/^\d{16}$/.test(digits)) {
    errors.number = 'Введите 16 цифр номера карты';
  } else if (!passesLuhn(digits)) {
    errors.number = 'Номер карты не проходит проверку Луна';
  } else if (digits !== TEST_CARD_DIGITS) {
    errors.number = 'Допустима только тестовая карта 4242 4242 4242 4242';
  }

  const holder = input.holder.trim().replace(/\s+/g, ' ');
  if (holder === '') {
    errors.holder = 'Укажите имя на карте';
  } else if (holder !== TEST_CARD_HOLDER) {
    errors.holder = 'Укажите имя TEST USER';
  }

  const monthValue = input.month.trim();
  const yearValue = input.year.trim();
  const monthNumber = /^\d{1,2}$/.test(monthValue) ? Number.parseInt(monthValue, 10) : NaN;
  const yearNumber = /^\d{4}$/.test(yearValue) ? Number.parseInt(yearValue, 10) : NaN;
  const monthValid = Number.isInteger(monthNumber) && monthNumber >= 1 && monthNumber <= 12;
  const yearValid = Number.isInteger(yearNumber) && yearNumber >= 1;
  if (!monthValid) {
    errors.month = 'Месяц от 01 до 12';
  }
  if (!yearValid) {
    errors.year = 'Год из 4 цифр';
  }
  if (monthValid && yearValid) {
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (yearNumber < currentYear || (yearNumber === currentYear && monthNumber < currentMonth)) {
      errors.month = 'Срок действия карты истёк';
    }
  }

  const cvc = input.cvc.trim();
  if (!/^\d{3}$/.test(cvc)) {
    errors.cvc = 'CVC из 3 цифр';
  } else if (cvc !== TEST_CARD_CVC) {
    errors.cvc = 'Укажите тестовый CVC 123';
  }

  return errors;
}

export function hasErrors(errors: TestCardErrors): boolean {
  return Object.values(errors).some((value) => value !== undefined);
}
