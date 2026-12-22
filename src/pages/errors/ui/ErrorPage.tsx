import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';

interface ErrorPageProps {
  code: string;
  title: string;
  description: string;
}

export function ErrorPage({ code, title, description }: ErrorPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <Card className="w-full max-w-md">
        <CardHeader>
          <p className="text-sm font-medium text-muted-foreground">Ошибка {code}</p>
          <h1 className="text-base font-semibold leading-tight">{title}</h1>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <p className="text-sm text-muted-foreground">{description}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link to="/">На главную</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/login">Ко входу</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
