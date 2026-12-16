import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertIcon, CheckIcon, InfoIcon, XIcon } from './icons';

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/* ------------------------------------------------------------------ Button */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost';
type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const buttonBase =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-medium transition duration-200 ease-out hover:-translate-y-px active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-50 disabled:pointer-events-none disabled:opacity-55';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-moss-700 text-paper-50 shadow-sm hover:bg-moss-800 active:bg-moss-900',
  secondary: 'border border-line-strong bg-surface text-ink hover:border-ink-faint hover:bg-paper-100',
  ghost: 'text-ink-soft hover:bg-paper-100 hover:text-ink',
  danger: 'bg-clay-700 text-paper-50 shadow-sm hover:bg-clay-800',
  'danger-ghost': 'text-clay-700 hover:bg-clay-50 hover:text-clay-800',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-[13px]',
  md: 'h-10 px-4 text-sm',
};

/** Shared class recipe so `<Link>` and `<button>` controls look identical. */
export function buttonClass({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}): string {
  return cx(buttonBase, buttonVariants[variant], buttonSizes[size], className);
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, className })}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Spinner size={16} /> : null}
      {children}
    </button>
  );
}

/** Square icon-only button. `label` is required and becomes the accessible name + native tooltip. */
export function IconButton({
  label,
  variant = 'ghost',
  className,
  children,
  type = 'button',
  ...rest
}: Omit<ButtonProps, 'size' | 'loading'> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] transition duration-200 ease-out hover:bg-paper-100 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-50 disabled:pointer-events-none disabled:opacity-50',
        buttonVariants[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ Surfaces */

export const cardClass = 'rounded-[24px] border border-line bg-surface shadow-card';

export function Card({
  className,
  children,
  as: Tag = 'div',
}: {
  className?: string;
  children: ReactNode;
  as?: 'div' | 'section' | 'article' | 'li';
}) {
  return <Tag className={cx(cardClass, className)}>{children}</Tag>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1 text-balance text-3xl font-semibold leading-tight tracking-[-0.02em] text-ink">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 text-pretty text-[15px] leading-relaxed text-ink-soft">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Badge */

export type BadgeTone = 'neutral' | 'green' | 'gold' | 'red' | 'ink';

const badgeTones: Record<BadgeTone, string> = {
  neutral: 'bg-paper-100 text-ink-soft ring-line',
  green: 'bg-moss-50 text-moss-700 ring-moss-200',
  gold: 'bg-gold-50 text-gold-700 ring-gold-200',
  red: 'bg-clay-50 text-clay-700 ring-clay-200',
  ink: 'bg-ink text-paper-50 ring-ink',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium leading-none ring-1 ring-inset',
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ Alert */

const alertTones = {
  error: 'border-clay-200 bg-clay-50 text-clay-700',
  success: 'border-moss-200 bg-moss-50 text-moss-800',
  info: 'border-line bg-paper-100 text-ink-soft',
  warning: 'border-gold-200 bg-gold-50 text-gold-700',
} as const;

export function Alert({
  tone = 'info',
  children,
  className,
  action,
}: {
  tone?: keyof typeof alertTones;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx(
        'flex items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed',
        alertTones[tone],
        className,
      )}
    >
      <span className="mt-1 shrink-0">
        {tone === 'success' ? (
          <CheckIcon width={16} height={16} />
        ) : tone === 'info' ? (
          <InfoIcon width={16} height={16} />
        ) : (
          <AlertIcon width={16} height={16} />
        )}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
      {action ? <div className="shrink-0 self-center">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Loading states */

export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={cx('animate-spin', className)}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('skeleton', className)} aria-hidden="true" />;
}

export function LoadingBlock({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm text-ink-soft" role="status" aria-live="polite">
      <Spinner size={24} className="text-moss-600" />
      <span>{label}</span>
    </div>
  );
}

/** Skeleton list used while a card collection is loading. */
export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
            <Skeleton className="h-8 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'rounded-[20px] border border-dashed border-line-strong bg-paper-50/60 px-6 py-12 text-center',
        className,
      )}
    >
      {icon ? (
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-[14px] bg-paper-100 text-ink-soft ring-1 ring-inset ring-line">
          {icon}
        </div>
      ) : null}
      <h3 className="text-xl font-semibold tracking-tight text-ink">{title}</h3>
      {description ? (
        <p className="mx-auto mt-2 max-w-md text-pretty text-sm leading-relaxed text-ink-soft">{description}</p>
      ) : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <Alert
      tone="error"
      className={className}
      action={
        onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        ) : undefined
      }
    >
      {message}
    </Alert>
  );
}

/* ------------------------------------------------------------------ Stat tile */

const statTones = {
  moss: 'bg-moss-100 text-moss-700',
  gold: 'bg-gold-100 text-gold-700',
  clay: 'bg-clay-100 text-clay-700',
  neutral: 'bg-paper-200 text-ink-soft',
} as const;

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'moss',
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: keyof typeof statTones;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'group rounded-2xl border border-line bg-surface p-4 shadow-card transition duration-300 ease-smooth hover:-translate-y-1 hover:border-line-strong',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-ink-soft">{label}</p>
        {icon ? (
          <span
            className={cx(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] transition duration-300 ease-spring group-hover:scale-105',
              statTones[tone],
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-3 font-display text-4xl leading-none tracking-tight text-ink tabular-nums">{value}</p>
      {hint ? <p className="mt-3 text-xs leading-relaxed text-ink-faint">{hint}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Form primitives */

export const fieldClass =
  'h-11 w-full rounded-[10px] border border-line-strong bg-surface px-3.5 text-sm text-ink placeholder:text-ink-faint/80 transition duration-200 ease-out hover:border-ink-faint/60 focus:border-moss-500 focus:outline-none focus:ring-4 focus:ring-moss-500/10 disabled:cursor-not-allowed disabled:bg-paper-100 disabled:text-ink-faint';

export const textareaClass =
  'w-full rounded-[10px] border border-line-strong bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-faint/80 transition duration-200 ease-out hover:border-ink-faint/60 focus:border-moss-500 focus:outline-none focus:ring-4 focus:ring-moss-500/10 disabled:cursor-not-allowed disabled:bg-paper-100';

export const labelClass = 'block text-sm font-medium text-ink';

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('space-y-2', className)}>
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
        {required ? <span className="ml-1 text-clay-700">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium leading-relaxed text-clay-700">{error}</p>
      ) : hint ? (
        <p className="text-xs leading-relaxed text-ink-faint">{hint}</p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Modal */

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  size = 'lg',
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 0);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-2xl', xl: 'max-w-4xl' } as const;

  return createPortal(
    <div
      className="animate-fade-in fixed inset-0 z-50 overflow-y-auto bg-[#181a19]/45 px-4 py-4 backdrop-blur-sm dark:bg-black/55 sm:py-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex min-h-full items-center justify-center">
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={cx(
            'animate-pop relative flex w-full max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-[24px] border border-line bg-surface shadow-pop focus:outline-none sm:max-h-[calc(100dvh-3rem)]',
            widths[size],
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <h2 id={titleId} className="text-xl font-semibold tracking-tight text-ink">
                {title}
              </h2>
              {description ? (
                <p className="mt-1 text-pretty text-sm leading-relaxed text-ink-soft">{description}</p>
              ) : null}
            </div>
            <IconButton label="Close dialog" variant="ghost" onClick={onClose} className="-mr-2">
              <XIcon />
            </IconButton>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
          {footer ? (
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-4 sm:px-6">
              {footer}
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  loading = false,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  loading?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={loading ? () => undefined : onCancel}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm leading-relaxed text-ink-soft">
        <div>{message}</div>
        {error ? <Alert tone="error">{error}</Alert> : null}
      </div>
    </Modal>
  );
}


