import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Alert, Button, Field, fieldClass } from '../components/ui';

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && user) {
    return <Navigate to={user.role === 'instructor' ? '/instructor' : '/student'} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const nextUser = await login(email.trim(), password);
      navigate(nextUser.role === 'instructor' ? '/instructor' : '/student', { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grain flex min-h-[100dvh] items-center justify-center px-5 py-10">
      <div className="w-full max-w-md rounded-[24px] border border-line bg-surface p-8 shadow-card">
        <Link to="/" className="text-sm font-medium text-ink-soft hover:text-ink">
          ExamFlow
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-[-0.02em] text-ink">Sign in</h1>
        <p className="mt-2 text-sm text-ink-soft">Use your ExamFlow credentials.</p>

        <form className="mt-7 space-y-4" onSubmit={(event) => void handleSubmit(event)} noValidate>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <Field label="Email" htmlFor="email" required>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              className={fieldClass}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={submitting}
            />
          </Field>
          <Field label="Password" htmlFor="password" required>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              className={fieldClass}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={submitting}
            />
          </Field>
          <Button type="submit" loading={submitting} className="mt-1 h-11 w-full">
            {submitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-6 text-center text-[13px] text-ink-faint">Accounts are provided by your instructor.</p>
      </div>
    </main>
  );
}
