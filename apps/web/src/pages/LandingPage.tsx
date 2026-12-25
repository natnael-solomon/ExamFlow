import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ArrowRightIcon, CheckIcon, ClockIcon } from '../components/icons';
import { ThemeToggle } from '../components/ThemeToggle';

function Brand() {
  return (
    <span className="flex items-center gap-3">
      <img src="/favicon.svg" alt="" aria-hidden="true" className="h-9 w-9 rounded-[10px]" />
      <span className="text-[17px] font-semibold tracking-tight text-ink">ExamFlow</span>
    </span>
  );
}

function Preview() {
  const rows = [
    { label: 'Array', checked: true },
    { label: 'Binary tree', checked: false },
    { label: 'Linked list', checked: true },
  ];

  return (
    <div className="relative w-full">
      <div className="rounded-[24px] border border-line bg-surface p-6 shadow-card sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] tracking-[0.08em] text-ink-faint">Q3 / 08</p>
            <p className="mt-3 text-[18px] font-medium leading-snug tracking-tight text-ink">
              Which are linear data structures?
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-paper-50 px-3 py-2 font-mono text-[13px] tabular-nums text-ink-soft">
            <ClockIcon width={14} height={14} />
            28:41
          </div>
        </div>

        <div className="mt-7 space-y-2.5">
          {rows.map((r) => (
            <div
              key={r.label}
              className={
                r.checked
                  ? 'flex items-center gap-3 rounded-xl border border-moss-200 bg-moss-50/70 px-4 py-3.5 text-sm text-ink'
                  : 'flex items-center gap-3 rounded-xl border border-line bg-paper-50 px-4 py-3.5 text-sm text-ink-soft'
              }
            >
              <span
                aria-hidden="true"
                className={
                  r.checked
                    ? 'flex h-[18px] w-[18px] items-center justify-center rounded-[5px] bg-moss-700 text-paper-50'
                    : 'h-[18px] w-[18px] rounded-[5px] border border-line-strong bg-surface'
                }
              >
                {r.checked ? <CheckIcon width={11} height={11} strokeWidth={2.2} /> : null}
              </span>
              {r.label}
            </div>
          ))}
        </div>

        <div className="mt-7 flex items-center justify-between border-t border-line pt-4">
          <span className="flex items-center gap-2 text-[13px] text-ink-faint">
            <span className="h-1.5 w-1.5 rounded-full bg-moss-500" aria-hidden="true" />
            Answer saved
          </span>
          <span className="text-[13px] font-medium text-ink-soft">Next</span>
        </div>
      </div>

      <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 rounded-2xl border border-line bg-surface px-4 py-3 shadow-card">
        <p className="font-mono text-[10px] tracking-[0.08em] text-ink-faint">RESULT</p>
        <p className="mt-1 text-sm font-semibold tracking-tight text-ink">
          7.5 / 10 <span className="ml-2 rounded-full bg-moss-100 px-2 py-0.5 text-[11px] font-medium text-moss-700">Passed</span>
        </p>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const { user, loading } = useAuth();
  const workspace = user ? (user.role === 'instructor' ? '/instructor' : '/student') : null;

  return (
    <div className="grain relative flex min-h-[100dvh] flex-col overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden w-[58%] lg:block">
        <img
          src="/landing-bg.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center opacity-[0.72]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(247,247,245,1)_0%,rgba(247,247,245,0.88)_16%,rgba(247,247,245,0.28)_44%,rgba(247,247,245,0.10)_100%)] dark:bg-[linear-gradient(90deg,rgba(20,22,21,1)_0%,rgba(20,22,21,0.90)_16%,rgba(20,22,21,0.34)_44%,rgba(20,22,21,0.12)_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(247,247,245,0.55)_0%,rgba(247,247,245,0.0)_24%,rgba(247,247,245,0.0)_76%,rgba(247,247,245,0.70)_100%)] dark:bg-[linear-gradient(180deg,rgba(20,22,21,0.60)_0%,rgba(20,22,21,0.0)_24%,rgba(20,22,21,0.0)_76%,rgba(20,22,21,0.78)_100%)]" />
      </div>
      <header className="relative mx-auto flex h-20 w-full max-w-[1400px] items-center justify-between px-5 sm:px-8">
        <Link to="/" className="rounded-[10px] focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2">
          <Brand />
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          {!loading && user ? (
            <Link
              to={workspace as string}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-paper-50 transition duration-200 ease-out hover:bg-moss-800 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2"
            >
              Open workspace <ArrowRightIcon width={15} height={15} />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex h-10 items-center px-3 text-sm font-medium text-ink-soft transition hover:text-ink focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2"
              >
                Sign in
              </Link>
              <Link
                to="/login?mode=signup"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-paper-50 transition duration-200 ease-out hover:bg-moss-800 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="relative flex flex-1 items-center">
        <div className="mx-auto grid w-full max-w-[1400px] items-center gap-14 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-16 lg:py-16">
          <div className="max-w-xl">
            <p className="animate-fade-up font-mono text-[11px] tracking-[0.16em] text-ink-faint">
              EXAMFLOW
            </p>
            <h1 className="animate-fade-up mt-6 text-[clamp(2.75rem,6.2vw,5rem)] font-semibold leading-[0.94] tracking-[-0.04em] text-ink [animation-delay:60ms]">
              Online
              <br />
              <span className="text-moss-700">Exams</span>
            </h1>
            <p className="animate-fade-up mt-7 max-w-sm text-[17px] leading-relaxed text-ink-soft [animation-delay:120ms]">
              Question bank, timed exams, automatic grading.
            </p>

            <div className="animate-fade-up mt-10 flex flex-wrap items-center gap-x-5 gap-y-3 [animation-delay:180ms]">
              <Link
                to={workspace ?? '/login?mode=signup'}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-moss-700 px-6 text-sm font-medium text-paper-50 transition duration-200 ease-out hover:-translate-y-px hover:bg-moss-800 active:translate-y-0 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2"
              >
                {workspace ? 'Open workspace' : 'Create account'} <ArrowRightIcon width={15} height={15} />
              </Link>
              {!workspace && (
                <Link
                  to="/login"
                  className="inline-flex h-12 items-center rounded-[10px] px-1 text-sm font-medium text-ink-soft underline decoration-line-strong underline-offset-4 transition hover:text-ink hover:decoration-ink-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-50"
                >
                  Sign in
                </Link>
              )}
            </div>

            <dl className="animate-fade-up mt-16 flex flex-wrap gap-x-10 gap-y-6 border-t border-line pt-6 [animation-delay:260ms]">
              {[
                { value: '4 types', label: 'Questions' },
                { value: 'Timed', label: 'Attempts' },
                { value: 'Instant', label: 'Results' },
              ].map((s) => (
                <div key={s.label} className="min-w-[88px]">
                  <dt className="text-[13px] text-ink-faint">{s.label}</dt>
                  <dd className="mt-1 font-mono text-[15px] font-medium tracking-tight text-ink">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="animate-fade-up w-full lg:justify-self-end [animation-delay:140ms]">
            <Preview />
          </div>
        </div>
      </main>
    </div>
  );
}



