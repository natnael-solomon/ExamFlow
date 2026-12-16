import { Link } from 'react-router-dom';
import { buttonClass } from '../components/ui';

export default function NotFoundPage() {
  return (
    <main className="grain flex min-h-[100dvh] flex-col items-center justify-center px-6 py-16 text-center">
      <p className="font-mono text-[11px] tracking-[0.16em] text-ink-faint">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink">Page not found</h1>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
        The page may have moved, or the link is wrong.
      </p>
      <Link to="/" className={`${buttonClass({ variant: 'primary' })} mt-8`}>
        Go to home
      </Link>
    </main>
  );
}
