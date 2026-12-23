export interface AddressParts {
  city: string;
  street: string;
  house: string;
  office: string;
}

export interface AddressValidationErrors {
  city?: string;
  street?: string;
  house?: string;
  office?: string;
  address?: string;
}

export const ADDRESS_MAX_LENGTH = 500;

export const EMPTY_ADDRESS: AddressParts = {
  city: '',
  street: '',
  house: '',
  office: '',
};

export function formatAddress(parts: AddressParts): string {
  const base = `г. ${parts.city.trim()}, ${parts.street.trim()}, д. ${parts.house.trim()}`;
  const office = parts.office.trim();
  return office === '' ? base : `${base}, ${office}`;
}

const CANONICAL_ADDRESS_PATTERN =
  /^г\.\s*([^,]+?)\s*,\s*(.+?)\s*,\s*д\.\s*([^,]+?)(?:\s*,\s*(.+?))?\s*$/i;

export function parseAddress(value: string): AddressParts {
  const trimmed = value.trim();
  if (trimmed === '') {
    return { ...EMPTY_ADDRESS };
  }
  const match = CANONICAL_ADDRESS_PATTERN.exec(trimmed);
  if (match === null) {
    return { city: '', street: trimmed, house: '', office: '' };
  }
  return {
    city: (match[1] ?? '').trim(),
    street: (match[2] ?? '').trim(),
    house: (match[3] ?? '').trim(),
    office: (match[4] ?? '').trim(),
  };
}

export function validateAddress(parts: AddressParts): AddressValidationErrors {
  const errors: AddressValidationErrors = {};
  if (parts.city.trim() === '') errors.city = 'Укажите город';
  if (parts.street.trim() === '') errors.street = 'Укажите улицу';
  if (parts.house.trim() === '') errors.house = 'Укажите дом или корпус';
  if (formatAddress(parts).length > ADDRESS_MAX_LENGTH) {
    errors.address = `Адрес не должен превышать ${String(ADDRESS_MAX_LENGTH)} символов`;
  }
  return errors;
}
