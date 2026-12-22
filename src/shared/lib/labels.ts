export const REQUEST_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Черновик',
  NEW: 'Новая',
  COLLECTING: 'Сбор предложений',
  REVIEW: 'На согласовании',
  REWORK: 'На доработке',
  APPROVED: 'Утверждена',
  ORDERED: 'Заказ оформлен',
  IN_DELIVERY: 'В доставке',
  PARTIAL: 'Частичная приёмка',
  COMPLETED: 'Завершена',
  CANCELLED: 'Отменена',
  ARCHIVED: 'В архиве',
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  AWAITING_PAYMENT: 'Ожидает оплаты',
  PAID: 'Оплачено',
  PACKING: 'Упаковка',
  READY: 'Готов к доставке',
  IN_DELIVERY: 'В доставке',
  DELIVERED: 'Доставлен',
  ACCEPTED: 'Принят',
};

export const INVITATION_STATUS_LABELS: Record<string, string> = {
  SENT: 'Ожидает ответа',
  ANSWERED: 'Ответ получен',
  DECLINED: 'Отклонено',
  EXPIRED: 'Истекло',
};

export const PARCEL_STATUS_LABELS: Record<string, string> = {
  PREPARED: 'Подготовлена',
  PICKED_UP: 'Забрана',
  DELIVERED: 'Доставлена',
  ISSUE: 'Проблема',
  ACCEPTED: 'Принята',
};

export const EVENT_STATUS_LABELS: Record<string, string> = {
  PLANNING: 'Планирование',
  ACTIVE: 'Активно',
  COMPLETED: 'Завершено',
  CANCELLED: 'Отменено',
  ARCHIVED: 'В архиве',
};

export const ISSUE_KIND_LABELS: Record<string, string> = {
  SHORTAGE: 'Недостача',
  DAMAGED: 'Повреждение',
  REFUSED: 'Отказ',
};

export const DECISION_KIND_LABELS: Record<string, string> = {
  APPROVE: 'Утверждено',
  REJECT: 'Отклонено',
  REOPEN: 'Возвращено в работу',
};

const STATUS_LABELS: Record<string, string> = {
  ...REQUEST_STATUS_LABELS,
  ...ORDER_STATUS_LABELS,
  ...INVITATION_STATUS_LABELS,
  ...PARCEL_STATUS_LABELS,
  ...EVENT_STATUS_LABELS,
};

export function formatStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' }).format(new Date(iso));
}
