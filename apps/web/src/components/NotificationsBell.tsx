import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationDto } from '@exam/contracts';
import { api, errorMessage } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { BellIcon, CheckIcon, InboxIcon } from './icons';
import { Button, Skeleton, cx } from './ui';

type InboxFilter = 'all' | 'unread';

/** Header bell with unread count and an inbox dropdown. Polls every 30 seconds. */
export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<InboxFilter>('all');
  const queryClient = useQueryClient();

  const notifications = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<NotificationDto[]>('/api/notifications'),
    refetchInterval: 30_000,
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api<NotificationDto>(`/api/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const items = notifications.data ?? [];
  const unreadItems = items.filter((item) => !item.readAt);
  const unread = unreadItems.length;
  const visible = filter === 'unread' ? unreadItems : items;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={cx(
          'relative inline-flex h-10 w-10 items-center justify-center rounded-[10px] transition duration-200 ease-smooth active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-50',
          open ? 'bg-moss-100 text-moss-900' : 'text-ink-soft hover:bg-paper-100 hover:text-ink',
        )}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <BellIcon />
        {unread > 0 ? (
          <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-clay-700 px-1 text-[10px] font-semibold leading-none text-paper-50 ring-2 ring-paper-50">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            role="dialog"
            aria-label="Notifications"
            className="animate-pop absolute right-0 z-40 mt-2 w-96 max-w-[calc(100vw-2rem)] origin-top-right overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-ink">Notifications</p>
                <p className="text-xs text-ink-faint">
                  {unread > 0 ? `${unread} unread` : 'All caught up'}
                </p>
              </div>
              <div
                className="flex items-center rounded-[10px] bg-paper-100 p-1"
                role="tablist"
                aria-label="Filter notifications"
              >
                {(
                  [
                    ['all', 'All'],
                    ['unread', 'Unread'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={filter === value}
                    onClick={() => setFilter(value)}
                    className={cx(
                      'rounded px-2 py-1 text-xs font-medium transition duration-200 ease-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500',
                      filter === value
                        ? 'bg-surface text-ink shadow-sm'
                        : 'text-ink-soft hover:text-ink',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-96 overflow-y-auto">
              {notifications.isLoading ? (
                <div className="space-y-4 px-4 py-4" aria-hidden="true">
                  {[0, 1, 2].map((row) => (
                    <div key={row} className="flex items-start gap-3">
                      <Skeleton className="h-8 w-8 shrink-0 rounded-[10px]" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-3 w-full" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : notifications.isError ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-sm text-ink-soft">{errorMessage(notifications.error)}</p>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    onClick={() => void notifications.refetch()}
                    loading={notifications.isFetching}
                  >
                    Try again
                  </Button>
                </div>
              ) : visible.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-10 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-paper-200 text-ink-soft">
                    <InboxIcon />
                  </span>
                  <p className="mt-3 font-display text-xl text-ink">
                    {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
                  </p>
                  <p className="mt-1 text-pretty text-xs leading-relaxed text-ink-faint">
                    {filter === 'unread'
                      ? 'You have read everything in your inbox.'
                      : 'Exam announcements and graded results will appear here.'}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {visible.map((item) => (
                    <li key={item.id} className={cx('px-4 py-3', !item.readAt && 'bg-moss-50/70')}>
                      <div className="flex items-start gap-3">
                        <span
                          className={cx(
                            'mt-2 h-2 w-2 shrink-0 rounded-full',
                            item.readAt ? 'bg-line-strong' : 'bg-moss-600',
                          )}
                          aria-label={item.readAt ? 'Read' : 'Unread'}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium leading-snug text-ink">{item.subject}</p>
                          <p className="mt-1 whitespace-pre-line text-pretty text-xs leading-relaxed text-ink-soft">
                            {item.body}
                          </p>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-ink-faint">{formatDateTime(item.createdAt)}</span>
                            {!item.readAt ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2 text-xs text-moss-700 hover:bg-moss-100 hover:text-moss-900"
                                onClick={() => markRead.mutate(item.id)}
                                disabled={markRead.isPending && markRead.variables === item.id}
                              >
                                <CheckIcon width={16} height={16} />
                                Mark read
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
