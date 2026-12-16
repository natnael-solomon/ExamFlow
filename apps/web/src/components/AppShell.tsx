import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import type { Role } from '@exam/contracts';
import { useAuth } from '../auth/AuthContext';
import { BookIcon, CalendarIcon, ChartIcon, GridIcon, GraduationIcon, LogOutIcon } from './icons';
import { NotificationsBell } from './NotificationsBell';
import { ThemeToggle } from './ThemeToggle';
import { Button, cx } from './ui';

interface NavItem { to: string; label: string; icon: ReactNode; end?: boolean; }

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  instructor: [
    { to: '/instructor', label: 'Overview', icon: <GridIcon width={16} height={16} />, end: true },
    { to: '/instructor/questions', label: 'Questions', icon: <BookIcon width={16} height={16} /> },
    { to: '/instructor/exams', label: 'Exams', icon: <CalendarIcon width={16} height={16} /> },
    { to: '/instructor/reports', label: 'Reports', icon: <ChartIcon width={16} height={16} /> },
  ],
  student: [{ to: '/student', label: 'Exams', icon: <GraduationIcon width={16} height={16} />, end: true }],
};

const ROLE_COPY: Record<Role, { portal: string; home: string }> = {
  instructor: { portal: 'Instructor', home: '/instructor' },
  student: { portal: 'Student', home: '/student' },
};

function navClass({ isActive }: { isActive: boolean }): string {
  return cx(
    'inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-[10px] px-3 text-[13px] font-medium transition duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500',
    isActive ? 'bg-moss-100 text-moss-900' : 'text-ink-soft hover:bg-paper-100 hover:text-ink active:scale-[0.98]',
  );
}

export function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const items = NAV_BY_ROLE[role];
  const copy = ROLE_COPY[role];

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="grain flex min-h-[100dvh] flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[10px] focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-paper-50">Skip to content</a>

      <header className="sticky top-0 z-40 border-b border-line/80 bg-paper-50/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center gap-4 px-5 sm:px-8">
          <Link to={copy.home} className="group flex items-center gap-3 rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500">
            <img src="/favicon.svg" alt="" aria-hidden="true" className="h-9 w-9 shrink-0 rounded-[10px]" />
            <span className="hidden leading-tight sm:block">
              <span className="block text-[15px] font-semibold tracking-tight text-ink">ExamFlow</span>
              <span className="block text-[10px] font-medium tracking-[0.12em] text-ink-faint uppercase">{copy.portal}</span>
            </span>
          </Link>

          <nav className="ml-2 hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>{item.icon}{item.label}</NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <NotificationsBell />
            <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
            <div className="hidden text-right leading-tight lg:block">
              <p className="max-w-40 truncate text-[13px] font-medium text-ink">{user?.name}</p>
              <p className="text-[11px] text-ink-faint capitalize">{user?.role}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void handleLogout()} aria-label="Sign out">
              <LogOutIcon width={16} height={16} />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto border-t border-line/70 px-5 py-2 md:hidden" aria-label="Main navigation">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>{item.icon}{item.label}</NavLink>
          ))}
          <span className="ml-auto truncate pl-3 text-xs text-ink-faint">{user?.name}</span>
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-5 py-8 sm:px-8 sm:py-10">
        {children}
      </main>

      <footer className="border-t border-line/70 py-5 text-center text-[11px] text-ink-faint">
        ExamFlow
      </footer>
    </div>
  );
}

