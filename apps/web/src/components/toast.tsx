import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertIcon, CheckIcon, InfoIcon, XIcon } from './icons';
import { cx } from './ui';

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
  leaving: boolean;
}

interface ToastApi {
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TONE_STYLES: Record<ToastTone, { frame: string; icon: string }> = {
  success: { frame: 'border-moss-200', icon: 'bg-moss-100 text-moss-700' },
  error: { frame: 'border-clay-200', icon: 'bg-clay-100 text-clay-700' },
  info: { frame: 'border-line-strong', icon: 'bg-paper-200 text-ink-soft' },
};

const TOAST_LIFETIME_MS = 5000;
const TOAST_LEAVE_MS = 200;

/** Lightweight toast queue: bottom-right stack, spring slide-in, smooth slide-out. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, { dismiss: number; remove: number }>());

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const entry = timers.current.get(id);
    if (entry) {
      window.clearTimeout(entry.dismiss);
      window.clearTimeout(entry.remove);
      timers.current.delete(id);
    }
  }, []);

  const dismiss = useCallback(
    (id: number) => {
      const entry = timers.current.get(id);
      if (entry) {
        window.clearTimeout(entry.dismiss);
        timers.current.set(id, { ...entry, dismiss: 0 });
      }
      setToasts((current) =>
        current.map((toast) => (toast.id === id && !toast.leaving ? { ...toast, leaving: true } : toast)),
      );
      window.setTimeout(() => remove(id), TOAST_LEAVE_MS);
    },
    [remove],
  );

  const push = useCallback(
    (tone: ToastTone, title: string, message?: string) => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-3), { id, tone, title, message, leaving: false }]);
      const entry = {
        dismiss: window.setTimeout(() => dismiss(id), TOAST_LIFETIME_MS),
        remove: 0,
      };
      timers.current.set(id, entry);
    },
    [dismiss],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((entry) => {
        window.clearTimeout(entry.dismiss);
        window.clearTimeout(entry.remove);
      });
      pending.clear();
    };
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (title, message) => push('success', title, message),
      error: (title, message) => push('error', title, message),
      info: (title, message) => push('info', title, message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div
          aria-live="polite"
          aria-atomic="false"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-end gap-2 p-4 sm:p-6"
        >
          {toasts.map((toast) => {
            const styles = TONE_STYLES[toast.tone];
            return (
              <div
                key={toast.id}
                className={cx(
                  'pointer-events-auto w-full max-w-sm transition duration-200 ease-smooth',
                  toast.leaving ? 'translate-y-2 scale-95 opacity-0' : 'opacity-100',
                )}
              >
                <div
                  role={toast.tone === 'error' ? 'alert' : 'status'}
                  className={cx(
                    'animate-toast-in flex items-start gap-3 rounded-xl border bg-surface px-4 py-3 shadow-pop',
                    styles.frame,
                  )}
                >
                  <span
                    className={cx(
                      'mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]',
                      styles.icon,
                    )}
                  >
                    {toast.tone === 'success' ? (
                      <CheckIcon width={16} height={16} />
                    ) : toast.tone === 'info' ? (
                      <InfoIcon width={16} height={16} />
                    ) : (
                      <AlertIcon width={16} height={16} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 pt-1">
                    <p className="text-sm font-medium leading-snug text-ink">{toast.title}</p>
                    {toast.message ? (
                      <p className="mt-1 text-pretty text-[13px] leading-relaxed text-ink-soft">{toast.message}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => dismiss(toast.id)}
                    aria-label="Dismiss notification"
                    className="-mr-1 rounded-[10px] p-1 text-ink-faint transition duration-200 ease-smooth hover:bg-paper-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500"
                  >
                    <XIcon width={16} height={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return context;
}
