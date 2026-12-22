import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import {
  activateEvent,
  archiveEvent,
  cancelEvent,
  completeEvent,
  createEvent,
  deleteEvent,
  getEvent,
  getEvents,
  updateEvent,
  type CancelEventRequest,
  type CreateEventRequest,
  type EventsParams,
  type UpdateEventRequest,
} from './eventApi';

export function eventsQueryKey(userId: string | null, params: EventsParams) {
  return [
    'events',
    userId ?? 'anonymous',
    params.status ?? '',
    params.from ?? '',
    params.to ?? '',
    params.q ?? '',
    params.page ?? 1,
    params.pageSize ?? 20,
  ] as const;
}

export function eventQueryKey(userId: string | null, eventId: string | undefined) {
  return ['event', userId ?? 'anonymous', eventId ?? 'none'] as const;
}

export function useEventsQuery(params: EventsParams) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: eventsQueryKey(userId, params),
    queryFn: ({ signal }) => getEvents(params, signal),
    enabled: userId !== null,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useEventQuery(eventId: string | undefined) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: eventQueryKey(userId, eventId),
    queryFn: ({ signal }) => getEvent(eventId ?? '', signal),
    enabled: userId !== null && eventId !== undefined && eventId !== '',
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

function useInvalidateEvents(userId: string | null, eventId?: string) {
  const queryClient = useQueryClient();
  return (): void => {
    void queryClient.invalidateQueries({ queryKey: ['events', userId ?? 'anonymous'] });
    if (eventId !== undefined) {
      void queryClient.invalidateQueries({
        queryKey: eventQueryKey(userId, eventId),
      });
    }
    void queryClient.invalidateQueries({
      queryKey: ['dashboard', userId ?? 'anonymous'],
    });
    void queryClient.invalidateQueries({
      queryKey: ['notifications', userId ?? 'anonymous'],
    });
  };
}

export function useCreateEvent() {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateEvents(userId);
  return useMutation({
    mutationFn: (body: CreateEventRequest) => createEvent(body),
    onSuccess: invalidate,
  });
}

export function useUpdateEvent(eventId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateEvents(userId, eventId);
  return useMutation({
    mutationFn: (body: UpdateEventRequest) => updateEvent(eventId, body),
    onSuccess: invalidate,
  });
}

export function useDeleteEvent(eventId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateEvents(userId);
  return useMutation({
    mutationFn: (version: number) => deleteEvent(eventId, version),
    onSuccess: invalidate,
  });
}

export type EventStatusAction =
  | { type: 'activate'; version: number }
  | { type: 'complete'; version: number }
  | { type: 'archive'; version: number }
  | { type: 'cancel'; version: number; reason: string };

export function useEventStatusAction(eventId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateEvents(userId, eventId);
  return useMutation({
    mutationFn: (action: EventStatusAction) => {
      switch (action.type) {
        case 'activate':
          return activateEvent(eventId, { version: action.version });
        case 'complete':
          return completeEvent(eventId, { version: action.version });
        case 'archive':
          return archiveEvent(eventId, { version: action.version });
        case 'cancel':
          return cancelEvent(eventId, {
            version: action.version,
            reason: action.reason,
          } satisfies CancelEventRequest);
      }
    },
    onSuccess: invalidate,
  });
}
