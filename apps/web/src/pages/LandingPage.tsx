import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { buttonClass } from '../components/ui';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <main className="grain relative flex min-h-[100dvh] flex-col items-center justify-center px-6 py-16 text-center">
      <div className="absolute right-5 top-5">
        <ThemeToggle />
      </div>
      <p className="font-mono text-[11px] tracking-[0.14em] text-ink-faint">EXAMFLOW</p>
      <h1 className="mt-4 text-4xl font-semibold tracking-[-0.03em] text-ink">Online Exams</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
        Create exams, take them online, and review results in one place.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          to={user ? (user.role === 'instructor' ? '/instructor' : '/student') : '/login'}
          className={buttonClass({ variant: 'primary' })}
        >
          {user ? 'Open workspace' : 'Sign in'}
        </Link>
        {!user ? (
          <Link to="/login?mode=signup" className={buttonClass({ variant: 'secondary' })}>
            Create account
          </Link>
        ) : null}
      </div>
    </main>
  );
}
