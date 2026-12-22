import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { errorToMessage } from '@/features/auth/lib/formErrors';
import { AuthAlert } from '@/features/auth/ui/AuthAlert';
import { FormField, controlClassName } from '@/features/auth/ui/FormField';
import { useInvitationsQuery } from '@/features/offers/api/offerQueries';
import { formatDateTime } from '@/shared/lib/format';
import { formatStatusLabel, INVITATION_STATUS_LABELS } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';

function badgeVariant(status: string): 'default' | 'secondary' | 'destructive' {
  if (status === 'ANSWERED') {
    return 'default';
  }
  if (status === 'DECLINED') {
    return 'destructive';
  }
  return 'secondary';
}

export function InvitationsPage() {
  const [status, setStatus] = useState('');
  const query = useInvitationsQuery(status);
  const invitations = query.data?.data ?? [];

  return (
    <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Приглашения</h1>
          <p className="text-sm text-muted-foreground">
            Запросы закупщиков на подачу цен. Вы видите только свои приглашения и свои ответы.
          </p>
        </div>
        <div className="w-full sm:w-56">
          <FormField id="invitations-status-filter" label="Статус">
            <select
              id="invitations-status-filter"
              className={controlClassName}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
              }}
            >
              <option value="">Все статусы</option>
              {Object.entries(INVITATION_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </FormField>
        </div>
      </header>

      {query.isError ? (
        <AuthAlert variant="error">
          <span>{errorToMessage(query.error)}</span>
          <div className="mt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Повторить
            </Button>
          </div>
        </AuthAlert>
      ) : null}

      {query.isPending ? (
        <Card>
          <CardContent className="flex items-center gap-2 pt-5 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            Загружаем приглашения…
          </CardContent>
        </Card>
      ) : null}

      {query.isSuccess && invitations.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Приглашений пока нет</CardTitle>
            <CardDescription>
              Когда закупщик пригласит вас к заявке, приглашение появится здесь и в уведомлениях.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      {invitations.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {invitations.map((invitation) => (
            <li key={invitation.id}>
              <Card className="min-w-0 transition-colors hover:border-primary/50">
                <CardContent className="flex flex-col gap-2 p-4 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <Link
                        to={`/invitations/${invitation.id}`}
                        className="break-words font-medium underline-offset-4 hover:underline"
                      >
                        {invitation.requestTitle}
                      </Link>
                      <span className="text-xs text-muted-foreground">
                        Раунд {invitation.round} · позиций: {invitation.items.length}
                      </span>
                    </div>
                    <Badge variant={badgeVariant(invitation.status)}>
                      {formatStatusLabel(invitation.status)}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>Срок ответа: {formatDateTime(invitation.expiresAt)}</span>
                    <span>Срок поставки: {formatDateTime(invitation.requestDeadline)}</span>
                    {invitation.status === 'ANSWERED' ? (
                      <span>Позиций в ответе: {invitation.offers.length}</span>
                    ) : null}
                  </div>
                  <div>
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/invitations/${invitation.id}`}>
                        {invitation.status === 'SENT' ? 'Перейти к ответу' : 'Открыть'}
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      ) : null}
    </main>
  );
}
