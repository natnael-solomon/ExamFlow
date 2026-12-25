import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ArrowLeftIcon, ArrowRightIcon } from '../components/icons';
import { buttonClass } from '../components/ui';

export default function NotFoundPage() {
  const { user } = useAuth();
  const home = user ? (user.role === 'instructor' ? '/instructor' : '/student') : '/';

  return (
    <main className="grain flex min-h-[100dvh] items-center justify-center px-6 py-16">
      <div className="animate-fade-up w-full max-w-lg rounded-[24px] border border-line bg-surface p-8 text-center shadow-card sm:p-10">
        <img src="/favicon.svg" alt="" aria-hidden="true" className="mx-auto h-10 w-10 rounded-[10px]" />
        <p className="mt-6 font-mono text-[11px] tracking-[0.16em] text-ink-faint">404</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink">Page not found</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
          The page may have moved, or the link is wrong.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to={home} className={buttonClass({ variant: 'primary' })}>
            {user ? 'Go to workspace' : 'Go to home'}
            <ArrowRightIcon width={16} height={16} />
          </Link>
          <button type="button" onClick={() => window.history.back()} className={buttonClass({ variant: 'secondary' })}>
            <ArrowLeftIcon width={16} height={16} />
            Go back
          </button>
        </div>
      </div>
    </main>
  );
}
