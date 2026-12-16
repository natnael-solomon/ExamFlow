import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import type { Role } from '@exam/contracts';
import { useAuth } from '../auth/AuthContext';
import { LoadingBlock } from './ui';

function homeFor(role: Role): string {
  return role === 'instructor' ? '/instructor' : '/student';
}

export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper-50 px-6">
        <LoadingBlock label="Checking your session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== role) {
    return <Navigate to={homeFor(user.role)} replace />;
  }

  return <>{children}</>;
}

export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper-50 px-6">
        <LoadingBlock label="Checking your session..." />
      </div>
    );
  }

  if (user) {
    return <Navigate to={homeFor(user.role)} replace />;
  }

  return <>{children}</>;
}
