import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import type { AuthenticatedUser } from '@exam/contracts';
import { useAuth } from '../auth/AuthContext';
import { ArrowLeftIcon } from '../components/icons';
import { ThemeToggle } from '../components/ThemeToggle';
import { Alert, Button, Field, Spinner, cx, fieldClass } from '../components/ui';

type Mode = 'signin' | 'signup';
function homeFor(user: AuthenticatedUser): string {
  return user.role === 'instructor' ? '/instructor' : '/student';
}

export default function LoginPage() {
  const { user, loading, login, signup } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const mode: Mode = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && user) return <Navigate to={homeFor(user)} replace />;

  const switchMode = (next: Mode) => {
    if (submitting || next === mode) return;
    setError(null);
    setPassword('');
    setConfirm('');
    if (next === 'signup') setSearchParams({ mode: 'signup' });
    else setSearchParams({});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) { setError('Enter your email and password.'); return; }
    if (mode === 'signup') {
      if (!name.trim()) { setError('Enter your full name.'); return; }
      if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
      if (password !== confirm) { setError('Passwords do not match.'); return; }
    }
    setSubmitting(true);
    try {
      const nextUser = mode === 'signup' ? await signup(name.trim(), trimmedEmail, password) : await login(trimmedEmail, password);
      navigate(homeFor(nextUser), { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grain flex min-h-[100dvh] flex-col">
      <header className="mx-auto flex h-16 w-full max-w-[1400px] shrink-0 items-center justify-between px-5 sm:px-8">
        <Link to="/" className="flex items-center gap-3 rounded-[10px] focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2">
          <img src="/favicon.svg" alt="" aria-hidden="true" className="h-9 w-9 rounded-[10px]" />
          <span className="text-[17px] font-semibold tracking-tight text-ink">ExamFlow</span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link to="/" className="inline-flex h-9 items-center gap-2 rounded-[10px] px-2 text-sm font-medium text-ink-soft transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-50">
            <ArrowLeftIcon width={16} height={16} /> Home
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1400px] flex-1 items-center px-5 py-4 sm:px-8 sm:py-6">
        <div className="grid w-full overflow-hidden rounded-[24px] border border-line bg-surface shadow-pop lg:min-h-[min(640px,calc(100dvh-7rem))] lg:grid-cols-[0.88fr_1.12fr]">
          <div className="relative hidden flex-col justify-between overflow-hidden bg-ink px-10 py-10 text-[#f3f4f2] lg:flex">
            <img src="/landing-bg.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-center" />
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(24,26,25,0.42)_0%,rgba(24,26,25,0.28)_35%,rgba(24,26,25,0.62)_100%)]" aria-hidden="true" />
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(24,26,25,0.28)_0%,rgba(24,26,25,0.08)_100%)]" aria-hidden="true" />
            <div className="relative">
              <p className="font-mono text-[11px] tracking-[0.14em] text-[#f3f4f2]/75">EXAMFLOW</p>
              <h1 className="mt-5 max-w-sm text-[clamp(2rem,3.2vw,3rem)] font-semibold leading-[1.0] tracking-[-0.03em] text-[#f3f4f2]">
                Your exams,
                <br />
                <span className="text-[#c9efe0]">in one place.</span>
              </h1>
              <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-[#f3f4f2]/78">
                Timed exams with saved answers.
              </p>
            </div>

            <div className="relative border-t border-[#f3f4f2]/20 pt-5">
              <p className="font-mono text-[10px] tracking-[0.12em] text-[#f3f4f2]/60">DEMO ACCESS</p>
              <div className="mt-3 grid gap-2 font-mono text-[12px] text-[#f3f4f2]/85">
                <p><span className="text-[#f3f4f2]/55">student</span>    student1@exam.local / Student123!</p>
                <p><span className="text-[#f3f4f2]/55">instructor</span> instructor1@exam.local / Instructor123!</p>
              </div>
            </div>
          </div>

          <div className="flex items-center px-6 py-8 sm:px-10 lg:px-14">
            <div className="mx-auto flex w-full max-w-md min-h-[520px] flex-col justify-center">
              <div className="flex gap-6 border-b border-line" role="tablist" aria-label="Account access">
                {(['signin', 'signup'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => switchMode(m)}
                    className={cx(
                      '-mb-px pb-3 text-sm font-medium transition duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-50',
                      mode === m ? 'border-b-2 border-ink text-ink' : 'text-ink-faint hover:text-ink-soft',
                    )}
                  >
                    {m === 'signin' ? 'Sign in' : 'Create account'}
                  </button>
                ))}
              </div>

              <div className="mt-8">
                <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink">
                  {mode === 'signin' ? 'Welcome back' : 'Create your account'}
                </h2>
                <p className="mt-2 text-sm text-ink-soft">
                  {mode === 'signin' ? 'Use your ExamFlow credentials.' : 'Student accounts only. Instructors are provisioned.'}
                </p>
              </div>

              {loading ? (
                <div className="flex min-h-[320px] items-center gap-2 text-sm text-ink-soft" role="status">
                  <Spinner size={16} /> Checking session...
                </div>
              ) : (
                <form className="mt-7 space-y-4" onSubmit={(event) => void handleSubmit(event)} noValidate>
                  {error ? <Alert tone="error">{error}</Alert> : null}

                  {mode === 'signup' ? (
                    <Field label="Full name" htmlFor="name" required>
                      <input id="name" name="name" type="text" autoComplete="name" className={fieldClass} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} disabled={submitting} />
                    </Field>
                  ) : null}

                  <Field label="Email" htmlFor="email" required>
                    <input id="email" name="email" type="email" autoComplete="email" className={fieldClass} placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={submitting} />
                  </Field>

                  <Field label="Password" htmlFor="password" required hint={mode === 'signup' ? 'Minimum 8 characters.' : undefined}>
                    <input id="password" name="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} className={fieldClass} placeholder="Enter password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={submitting} />
                  </Field>

                  {mode === 'signup' ? (
                    <Field label="Confirm password" htmlFor="confirm-password" required>
                      <input id="confirm-password" name="confirm-password" type="password" autoComplete="new-password" className={fieldClass} placeholder="Repeat password" value={confirm} onChange={(e) => setConfirm(e.target.value)} disabled={submitting} />
                    </Field>
                  ) : null}

                  <Button type="submit" loading={submitting} className="mt-1 h-11 w-full">
                    {submitting ? (mode === 'signin' ? 'Signing in...' : 'Creating account...') : (mode === 'signin' ? 'Sign in' : 'Create account')}
                  </Button>

                  <p className="pt-1 text-center text-[13px] text-ink-faint">
                    {mode === 'signin' ? (
                      <>No account? <button type="button" className="font-medium text-ink underline-offset-4 hover:underline" onClick={() => switchMode('signup')}>Create one</button></>
                    ) : (
                      <>Have an account? <button type="button" className="font-medium text-ink underline-offset-4 hover:underline" onClick={() => switchMode('signin')}>Sign in</button></>
                    )}
                  </p>
                </form>
              )}

              <p className="mt-8 border-t border-line pt-4 font-mono text-[11px] leading-relaxed text-ink-faint lg:hidden">
                Demo: student1@exam.local / Student123!
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}


