import type { CreateEventRequest, EventItem } from '@/features/events/api/eventApi';
import {
  EMPTY_ADDRESS,
  formatAddress,
  parseAddress,
  validateAddress,
  type AddressParts,
  type AddressValidationErrors,
} from '@/shared/lib/address';
import { dateTimeLocalToIso, toDateTimeLocalValue } from '@/shared/lib/datetime';

export interface EventFormValues {
  name: string;
  type: string;
  address: AddressParts;
  startAt: string;
  endAt: string;
  budget: string;
  description: string;
}

export interface EventFormErrors extends AddressValidationErrors {
  name?: string;
  type?: string;
  startAt?: string;
  endAt?: string;
  budget?: string;
  description?: string;
}

export const EMPTY_EVENT_FORM: EventFormValues = {
  name: '',
  type: '',
  address: { ...EMPTY_ADDRESS },
  startAt: '',
  endAt: '',
  budget: '',
  description: '',
};

export const EVENT_FORM_FIELDS = [
  'name',
  'type',
  'startAt',
  'endAt',
  'budget',
  'description',
] as const satisfies readonly (keyof EventFormValues)[];

const MONEY_PATTERN = /^\d{1,14}(\.\d{1,2})?$/;

export function validateEventForm(values: EventFormValues): {
  errors: EventFormErrors;
  body: CreateEventRequest | null;
} {
  const errors: EventFormErrors = {};
  const name = values.name.trim();
  const type = values.type.trim();
  const addressErrors = validateAddress(values.address);
  Object.assign(errors, addressErrors);
  const location = formatAddress(values.address);
  const description = values.description.trim();
  const startIso = dateTimeLocalToIso(values.startAt);
  const endIso = dateTimeLocalToIso(values.endAt);
  const budget = values.budget.trim();

  if (name === '') errors.name = 'Укажите название';
  else if (name.length > 255) errors.name = 'Название не должно превышать 255 символов';
  if (type === '') errors.type = 'Укажите тип мероприятия';
  else if (type.length > 100) errors.type = 'Тип не должен превышать 100 символов';
  if (startIso === null) errors.startAt = 'Укажите дату и время начала';
  if (endIso === null) errors.endAt = 'Укажите дату и время окончания';
  if (startIso !== null && endIso !== null && new Date(endIso) < new Date(startIso)) {
    errors.endAt = 'Окончание не может быть раньше начала';
  }
  if (!MONEY_PATTERN.test(budget)) {
    errors.budget = 'Введите сумму с не более чем двумя знаками после запятой';
  } else if (Number(budget) <= 0) {
    errors.budget = 'Бюджет должен быть больше нуля';
  }
  if (description.length > 1000) errors.description = 'Описание не должно превышать 1000 символов';

  if (Object.keys(errors).length > 0 || startIso === null || endIso === null) {
    return { errors, body: null };
  }
  return {
    errors,
    body: {
      name,
      type,
      location,
      startAt: startIso,
      endAt: endIso,
      budget,
      description: description === '' ? null : description,
    },
  };
}

export function eventToForm(event: EventItem): EventFormValues {
  return {
    name: event.name,
    type: event.type,
    address: parseAddress(event.location),
    startAt: toDateTimeLocalValue(event.startAt),
    endAt: toDateTimeLocalValue(event.endAt),
    budget: event.budget,
    description: event.description ?? '',
  };
}
