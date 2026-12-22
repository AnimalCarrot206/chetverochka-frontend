import { ErrorPage } from './ErrorPage';

export function NotFoundPage() {
  return (
    <ErrorPage
      code="404"
      title="Страница не найдена"
      description="Проверьте адрес или вернитесь на главную страницу."
    />
  );
}
