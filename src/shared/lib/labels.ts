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

export const DOCUMENT_KIND_LABELS: Record<string, string> = {
  CONTRACT: 'Договор',
  INVOICE: 'Счёт',
  RECEIPT: 'Квитанция',
  WAYBILL: 'Накладная',
  OFFER: 'Коммерческое предложение',
  PHOTO: 'Фото',
  OTHER: 'Прочее',
};

export const DOCUMENT_KINDS = [
  'CONTRACT',
  'INVOICE',
  'RECEIPT',
  'WAYBILL',
  'OFFER',
  'PHOTO',
  'OTHER',
] as const;

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  User: 'Пользователь',
  Event: 'Мероприятие',
  PurchaseRequest: 'Заявка',
  PurchaseOrder: 'Заказ',
  Document: 'Документ',
  Invitation: 'Приглашение',
  Offer: 'Предложение',
  Revision: 'Смета',
  Payment: 'Платёж',
  Parcel: 'Посылка',
  Issue: 'Проблема',
  Product: 'Товар',
  Supplier: 'Поставщик',
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  'user.approved': 'Пользователь одобрен',
  'user.rejected': 'Пользователь отклонён',
  'user.blocked': 'Пользователь заблокирован',
  'user.unblocked': 'Пользователь разблокирован',
  'user.password-reset': 'Пароль сброшен',
  'user.invited-admin': 'Приглашён администратор',
  'event.created': 'Мероприятие создано',
  'event.updated': 'Мероприятие изменено',
  'event.deleted': 'Мероприятие удалено',
  'request.created': 'Заявка создана',
  'request.updated': 'Заявка изменена',
  'request.deleted': 'Заявка удалена',
  'request.submitted': 'Заявка опубликована',
  'request.claimed': 'Заявка взята в работу',
  'request.cancelled': 'Заявка отменена',
  'request.archived': 'Заявка архивирована',
  'orders.created': 'Заказы оформлены',
  'order.paid': 'Заказ оплачен',
  'document.uploaded': 'Документ загружен',
  'document.deleted': 'Документ удалён',
};

export function formatDocumentKindLabel(kind: string): string {
  return DOCUMENT_KIND_LABELS[kind] ?? kind;
}

export function formatAuditEntityLabel(entity: string): string {
  return AUDIT_ENTITY_LABELS[entity] ?? entity;
}

export function formatAuditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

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
