import { describe, expect, it } from 'vitest';
import { formatDateTime, formatMoney } from './format';

describe('formatMoney', () => {
  it('formats decimal strings as RUB with two digits', () => {
    const expected = new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(1250);
    expect(formatMoney('1250.00')).toBe(expected);
    expect(formatMoney('0.00')).toMatch(/0,00/);
  });
});

describe('formatDateTime', () => {
  it('formats ISO timestamps with timezone', () => {
    expect(formatDateTime('2026-12-22T12:00:00Z')).toMatch(/2026/);
  });
});
