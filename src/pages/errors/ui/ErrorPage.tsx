import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';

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
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <p className="text-sm text-muted-foreground">{description}</p>
          <div>
            <Button asChild variant="outline">
              <Link to="/">На главную</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
