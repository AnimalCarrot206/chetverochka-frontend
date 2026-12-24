import type { ReactNode } from 'react';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import type { Parcel } from '@/features/deliveries/api/deliveryApi';

export function ParcelCard({ parcel, actions }: { parcel: Parcel; actions?: ReactNode }) {
  return (
    <Card className="min-w-0">
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 pb-2">
        <div className="min-w-0">
          <CardTitle className="text-base">Посылка №{parcel.number}</CardTitle>
          <p className="text-xs text-muted-foreground">Версия {parcel.version}</p>
        </div>
        <StatusBadge status={parcel.status} />
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-3">
        <ul className="flex min-w-0 flex-col gap-1 text-sm">
          {parcel.lines.map((line) => (
            <li key={line.orderLineId} className="flex min-w-0 flex-wrap justify-between gap-x-3">
              <span className="min-w-0 break-words font-medium">{line.name}</span>
              <span className="whitespace-nowrap text-muted-foreground">
                {line.quantity} {line.unitCode}
              </span>
            </li>
          ))}
        </ul>
        {actions !== undefined ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </CardContent>
    </Card>
  );
}
