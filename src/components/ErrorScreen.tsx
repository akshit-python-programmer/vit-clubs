import { isRouteErrorResponse, useRouteError } from 'react-router';
import { Button } from './ui';
import { Wordmark } from './Shell';
import { BASE_PATH } from '../config';

export function ErrorScreen() {
  const err = useRouteError();
  const notFound = isRouteErrorResponse(err) && err.status === 404;
  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <Wordmark className="text-[34px]" />
      <h1 className="display mt-8 text-[26px] font-bold">{notFound ? 'Page not found' : 'Something broke'}</h1>
      <p className="mt-2 text-muted">
        {notFound ? 'The link may be old or mistyped.' : 'Reload the page. If it keeps happening, tell your club lead.'}
      </p>
      <div className="mt-6 flex gap-2">
        <Button onClick={() => location.reload()}>Reload</Button>
        <a href={`${BASE_PATH}/`}>
          <Button variant="secondary">Go home</Button>
        </a>
      </div>
    </div>
  );
}
