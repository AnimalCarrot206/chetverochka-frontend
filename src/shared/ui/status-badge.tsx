import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';
import { formatStatusLabel } from '@/shared/lib/labels';

export type StatusTone =
  | 'gray'
  | 'slate'
  | 'brown'
  | 'orange'
  | 'amber'
  | 'yellow'
  | 'lime'
  | 'green'
  | 'emerald'
  | 'teal'
  | 'sky'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'rose'
  | 'red';

const STATUS_TONES: Record<string, StatusTone> = {
  // Заявки
  DRAFT: 'gray',
  NEW: 'blue',
  COLLECTING: 'yellow',
  REVIEW: 'purple',
  REWORK: 'orange',
  APPROVED: 'green',
  ORDERED: 'brown',
  IN_DELIVERY: 'sky',
  PARTIAL: 'amber',
  COMPLETED: 'teal',
  CANCELLED: 'red',
  ARCHIVED: 'slate',

  // Заказы
  AWAITING_PAYMENT: 'amber',
  PAID: 'green',
  PACKING: 'purple',
  READY: 'teal',
  DELIVERED: 'lime',
  ACCEPTED: 'emerald',

  // Приглашения
  SENT: 'blue',
  ANSWERED: 'green',
  DECLINED: 'red',
  EXPIRED: 'gray',

  // Посылки
  PREPARED: 'yellow',
  PICKED_UP: 'blue',
  ISSUE: 'red',

  // Мероприятия
  PLANNING: 'purple',
  ACTIVE: 'green',

  // Учётные записи
  UNVERIFIED: 'gray',
  PENDING: 'amber',
  REJECTED: 'rose',
  BLOCKED: 'red',

  // Проблемы по посылкам
  OPEN: 'red',
  RESOLVED: 'emerald',

  // Активность справочников
  INACTIVE: 'gray',
};

const TONE_CLASSES: Record<StatusTone, string> = {
  gray: 'bg-[#E3E2E0] text-[#57534E] dark:bg-[#3B3A38] dark:text-[#D6D3CE]',
  slate: 'bg-[#E2E7EE] text-[#44546A] dark:bg-[#333C49] dark:text-[#C5CEDB]',
  brown: 'bg-[#EEE0DA] text-[#7C4A2D] dark:bg-[#4A3429] dark:text-[#E7C6B3]',
  orange: 'bg-[#FADEC9] text-[#9A4B1A] dark:bg-[#5A3820] dark:text-[#F5C29A]',
  amber: 'bg-[#FBE4B0] text-[#8A5A00] dark:bg-[#574420] dark:text-[#F2D38C]',
  yellow: 'bg-[#FDEFB0] text-[#7A5B00] dark:bg-[#554A1D] dark:text-[#EFE0A0]',
  lime: 'bg-[#E3F0C2] text-[#4A6A10] dark:bg-[#33431F] dark:text-[#CDE3A3]',
  green: 'bg-[#D2EFD5] text-[#1F6B3B] dark:bg-[#234A2E] dark:text-[#ADE2B9]',
  emerald: 'bg-[#C9F0DF] text-[#0F6B4A] dark:bg-[#1C4A3A] dark:text-[#9DE3C6]',
  teal: 'bg-[#CCEFEA] text-[#116B64] dark:bg-[#1B4745] dark:text-[#9CE0D8]',
  sky: 'bg-[#CFE9FB] text-[#0F5E8A] dark:bg-[#1D3F56] dark:text-[#A3D6F4]',
  blue: 'bg-[#CFE2FB] text-[#1D4F91] dark:bg-[#1F3B5C] dark:text-[#A8CDF7]',
  purple: 'bg-[#E4D9FA] text-[#5B3596] dark:bg-[#3B2F58] dark:text-[#D3C1F5]',
  pink: 'bg-[#FAD9E8] text-[#8F2F62] dark:bg-[#532C43] dark:text-[#F2B3D2]',
  rose: 'bg-[#FFD9DE] text-[#9E2B45] dark:bg-[#56262F] dark:text-[#F5B0BC]',
  red: 'bg-[#FFE2DD] text-[#A32E25] dark:bg-[#572622] dark:text-[#F6B4AC]',
};

function getStatusTone(status: string): StatusTone {
  return STATUS_TONES[status] ?? 'gray';
}

export interface StatusBadgeProps extends Omit<ComponentProps<'span'>, 'children'> {
  status: string;
  label?: string;
}

export function StatusBadge({ status, label, className, ...props }: StatusBadgeProps) {
  const tone = getStatusTone(status);
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium leading-5 whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
      data-status={status}
      data-tone={tone}
      {...props}
    >
      {label ?? formatStatusLabel(status)}
    </span>
  );
}
