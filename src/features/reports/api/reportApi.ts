import { apiDownload, apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type ReportsRequestsResponse = components['schemas']['ReportsRequestsResponseDto'];
export type ReportRequestRow = components['schemas']['ReportRequestRowDto'];
export type ReportTotals = components['schemas']['ReportTotalsDto'];
export type ReportStatus = ReportRequestRow['status'];
export type ReportExportFormat = 'csv' | 'xlsx';

export interface ReportsParams {
  from: string;
  to: string;
  eventId?: string;
  status?: string;
  purchaserId?: string;
  closedOnly?: boolean;
  page?: number;
  pageSize?: number;
  sort?: string;
  direction?: string;
}

export interface ReportsExportParams {
  from: string;
  to: string;
  eventId?: string;
  status?: string;
  purchaserId?: string;
  closedOnly?: boolean;
  format: ReportExportFormat;
}

export function getReportsRequests(
  params: ReportsParams,
  signal?: AbortSignal,
): Promise<ReportsRequestsResponse> {
  return apiRequest<ReportsRequestsResponse>('/api/reports/requests', {
    method: 'GET',
    signal,
    query: {
      from: params.from,
      to: params.to,
      eventId: params.eventId,
      status: params.status,
      purchaserId: params.purchaserId,
      closedOnly: params.closedOnly,
      page: params.page,
      pageSize: params.pageSize,
      sort: params.sort,
      direction: params.direction,
    },
  });
}

export function exportReportsRequests(params: ReportsExportParams) {
  return apiDownload('/api/reports/requests/export', {
    method: 'GET',
    query: {
      from: params.from,
      to: params.to,
      eventId: params.eventId,
      status: params.status,
      purchaserId: params.purchaserId,
      closedOnly: params.closedOnly,
      format: params.format,
    },
  });
}
