import type { ApiError } from '@/shared/api/client';

export interface BudgetExceededDetails {
  currentEventBudget: string;
  requiredEventBudget: string;
  currentBudgetLimit: string;
  requiredRequestLimit: string;
  requestExceeded: boolean;
  eventExceeded: boolean;
  revisionNo: number;
  revisionTotal: string;
}

function readString(details: Record<string, unknown>, key: string): string | null {
  const value = details[key];
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

export function parseBudgetExceededDetails(error: ApiError): BudgetExceededDetails | null {
  if (error.code !== 'BUDGET_EXCEEDED' || error.details === undefined) {
    return null;
  }
  const details = error.details;
  const currentEventBudget = readString(details, 'currentEventBudget');
  const requiredEventBudget = readString(details, 'requiredEventBudget');
  const currentBudgetLimit = readString(details, 'currentBudgetLimit');
  const requiredRequestLimit = readString(details, 'requiredRequestLimit');
  const revisionTotal = readString(details, 'revisionTotal');
  const revisionNo = typeof details.revisionNo === 'number' ? details.revisionNo : null;
  if (
    currentEventBudget === null ||
    requiredEventBudget === null ||
    currentBudgetLimit === null ||
    requiredRequestLimit === null ||
    revisionTotal === null ||
    revisionNo === null
  ) {
    return null;
  }
  return {
    currentEventBudget,
    requiredEventBudget,
    currentBudgetLimit,
    requiredRequestLimit,
    requestExceeded: details.requestExceeded === true,
    eventExceeded: details.eventExceeded === true,
    revisionNo,
    revisionTotal,
  };
}
