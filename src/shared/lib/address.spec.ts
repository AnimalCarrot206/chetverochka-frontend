import { describe, expect, it } from 'vitest';
import {
  ADDRESS_MAX_LENGTH,
  EMPTY_ADDRESS,
  formatAddress,
  parseAddress,
  validateAddress,
} from './address';

describe('formatAddress', () => {
  it('builds a postal address without an office', () => {
    expect(
      formatAddress({
        city: 'Пермь',
        street: 'ул. Ленина',
        house: '10',
        office: '',
      }),
    ).toBe('г. Пермь, ул. Ленина, д. 10');
  });

  it('builds a postal address with an office and trims parts', () => {
    expect(
      formatAddress({
        city: ' Пермь ',
        street: ' ул. Ленина ',
        house: ' 10 к. 2 ',
        office: ' оф. 205 ',
      }),
    ).toBe('г. Пермь, ул. Ленина, д. 10 к. 2, оф. 205');
  });

  it('does not add an office separator for whitespace only office', () => {
    expect(
      formatAddress({
        city: 'Пермь',
        street: 'ул. Ленина',
        house: '10',
        office: '   ',
      }),
    ).toBe('г. Пермь, ул. Ленина, д. 10');
  });
});

describe('validateAddress', () => {
  it('requires city, street and house but not office', () => {
    expect(validateAddress({ ...EMPTY_ADDRESS })).toEqual({
      city: 'Укажите город',
      street: 'Укажите улицу',
      house: 'Укажите дом или корпус',
    });
    expect(
      validateAddress({ city: 'Пермь', street: 'ул. Ленина', house: '10', office: '' }),
    ).toEqual({});
  });

  it('rejects an assembled address longer than the limit', () => {
    const tooLong = 'а'.repeat(ADDRESS_MAX_LENGTH);
    const errors = validateAddress({
      city: 'Пермь',
      street: tooLong,
      house: '10',
      office: '',
    });
    expect(errors.address).toBe(`Адрес не должен превышать ${String(ADDRESS_MAX_LENGTH)} символов`);
  });

  it('accepts an address of exactly the maximum length', () => {
    const templateLength = formatAddress({
      city: 'Пермь',
      street: '',
      house: '10',
      office: '',
    }).length;
    const street = 'а'.repeat(ADDRESS_MAX_LENGTH - templateLength);
    const parts = { city: 'Пермь', street, house: '10', office: '' };
    expect(formatAddress(parts)).toHaveLength(ADDRESS_MAX_LENGTH);
    expect(validateAddress(parts)).toEqual({});
  });
});

describe('parseAddress', () => {
  it('parses a canonical address without an office', () => {
    expect(parseAddress('г. Пермь, ул. Ленина, д. 10')).toEqual({
      city: 'Пермь',
      street: 'ул. Ленина',
      house: '10',
      office: '',
    });
  });

  it('parses a canonical address with a building and office', () => {
    expect(parseAddress('г. Тестовск, ул. Праздничная, д. 10 к. 2, зал «Огонёк»')).toEqual({
      city: 'Тестовск',
      street: 'ул. Праздничная',
      house: '10 к. 2',
      office: 'зал «Огонёк»',
    });
  });

  it('round-trips a formatted address', () => {
    const parts = {
      city: 'Пермь',
      street: 'ул. Ленина',
      house: '10 к. 2',
      office: 'оф. 205',
    };
    expect(parseAddress(formatAddress(parts))).toEqual(parts);
  });

  it('puts a legacy arbitrary address into the street field', () => {
    expect(parseAddress('Москва, зал А')).toEqual({
      city: '',
      street: 'Москва, зал А',
      house: '',
      office: '',
    });
    expect(parseAddress('г. Тестовск, Парк Победы, главная поляна')).toEqual({
      city: '',
      street: 'г. Тестовск, Парк Победы, главная поляна',
      house: '',
      office: '',
    });
  });

  it('returns empty parts for an empty value', () => {
    expect(parseAddress('   ')).toEqual(EMPTY_ADDRESS);
  });
});
