import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ExamDto, ExamStatus, QuestionDto } from '@exam/contracts';
import { useAuth } from '../../auth/AuthContext';
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  buttonClass,
  cx,
} from '../../components/ui';
import {
  ArrowRightIcon,
  CalendarIcon,
  ChartIcon,
  ClockIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  SendIcon,
} from '../../components/icons';
import { ExamStatusBadge, WindowPhaseBadge, examMetaLine, getWindowPhase } from '../../components/ExamBits';
import { useToast } from '../../components/toast';
import { api, errorMessage } from '../../lib/api';
import { formatDateTime, formatRelative, formatWindow } from '../../lib/format';
import { ExamFormModal } from './ExamFormModal';

type StatusFilter = 'ALL' | ExamStatus;

const FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'DRAFT', label: 'Drafts' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'CLOSED', label: 'Closed' },
];

function ExamCard({
  exam,
  index,
  now,
  canManage,
  onEdit,
  onPublish,
  onClose,
}: {
  exam: ExamDto;
  index: number;
  now: number;
  canManage: boolean;
  onEdit: (exam: ExamDto) => void;
  onPublish: (exam: ExamDto) => void;
  onClose: (exam: ExamDto) => void;
}) {
  const phase = getWindowPhase(exam, now);
  const reportLink = `/instructor/reports?examId=${exam.id}`;

  return (
    <article
      className="animate-fade-up group flex rounded-[24px] border border-line bg-surface p-2 shadow-card transition duration-300 ease-smooth hover:-translate-y-1 hover:shadow-pop"
      style={{ animationDelay: `${Math.min(index, 5) * 60}ms` }}
    >
      <div className="flex w-full flex-col rounded-2xl bg-paper-50 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <ExamStatusBadge status={exam.status} />
            {exam.status === 'PUBLISHED' ? <WindowPhaseBadge phase={phase} /> : null}
          </div>
          <span className="rounded-full bg-paper-100 px-3 py-1 font-mono text-[11px] leading-none text-ink-faint ring-1 ring-inset ring-line">
            v{exam.version}
          </span>
        </div>

        <Link
          to={`/instructor/exams/${exam.id}`}
          className="mt-3 rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2"
        >
          <h2 className="line-clamp-2 text-balance font-display text-2xl leading-snug text-ink transition duration-200 ease-smooth group-hover:text-moss-700">
            {exam.title}
          </h2>
        </Link>

        <p className="mt-2 line-clamp-2 min-h-10 text-pretty text-sm leading-relaxed text-ink-soft">
          {exam.description ?? 'No description provided.'}
        </p>

        <dl className="mt-4 space-y-2 text-[13px] leading-relaxed">
          <div className="flex items-start gap-2">
            <CalendarIcon width={16} height={16} className="mt-1 shrink-0 text-ink-faint" />
            <div className="min-w-0">
              <dt className="sr-only">Availability window</dt>
              <dd className="text-ink-soft">{formatWindow(exam.windowStart, exam.windowEnd)}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <ClockIcon width={16} height={16} className="mt-1 shrink-0 text-ink-faint" />
            <div className="min-w-0">
              <dt className="sr-only">Sitting</dt>
              <dd className="text-ink-soft">{examMetaLine(exam)}</dd>
            </div>
          </div>
        </dl>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {exam.status === 'DRAFT' && canManage ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => onEdit(exam)}>
                <PencilIcon width={16} height={16} />
                Edit draft
              </Button>
              <Button size="sm" onClick={() => onPublish(exam)}>
                <SendIcon width={16} height={16} />
                Publish
              </Button>
            </>
          ) : null}

          {exam.status === 'PUBLISHED' ? (
            <>
              <Link to={reportLink} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
                <ChartIcon width={16} height={16} />
                Report
              </Link>
              {canManage ? (
                <Button variant="danger-ghost" size="sm" onClick={() => onClose(exam)}>
                  <LockIcon width={16} height={16} />
                  Close exam
                </Button>
              ) : null}
            </>
          ) : null}

          {exam.status === 'CLOSED' ? (
            <Link to={reportLink} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
              <ChartIcon width={16} height={16} />
              Report
            </Link>
          ) : null}

          {!canManage ? (
            <span className="text-[11px] leading-none text-ink-faint">
              {exam.status === 'DRAFT'
                ? 'Only the creator can edit or publish this draft.'
                : exam.status === 'PUBLISHED'
                  ? 'Only the creator can close it.'
                  : 'View only'}
            </span>
          ) : null}

          <Link
            to={`/instructor/exams/${exam.id}`}
            className={buttonClass({
              variant: 'ghost',
              size: 'sm',
              className: 'ml-auto text-moss-700 hover:bg-moss-50 hover:text-moss-900',
            })}
          >
            Details
            <ArrowRightIcon width={16} height={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function ExamsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ExamDto | null>(null);
  const [publishing, setPublishing] = useState<ExamDto | null>(null);
  const [closing, setClosing] = useState<ExamDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditing(null);
      setFormOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const examsQuery = useQuery({
    queryKey: ['exams'],
    queryFn: () => api<ExamDto[]>('/api/exams'),
  });
  const questionsQuery = useQuery({
    queryKey: ['questions'],
    queryFn: () => api<QuestionDto[]>('/api/questions'),
  });

  const publishMutation = useMutation({
    mutationFn: (exam: ExamDto) => api<ExamDto>(`/api/exams/${exam.id}/publish`, { method: 'POST' }),
    onSuccess: (published) => {
      toast.success(
        'Exam published',
        `“${published.title}” is live. Students will be notified and can start it during the window.`,
      );
      setPublishing(null);
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (error) => setActionError(errorMessage(error)),
  });

  const closeMutation = useMutation({
    mutationFn: (exam: ExamDto) => api<ExamDto>(`/api/exams/${exam.id}/close`, { method: 'POST' }),
    onSuccess: (closed) => {
      toast.success('Exam closed', `“${closed.title}” no longer accepts new attempts. Results remain in reports.`);
      setClosing(null);
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (error) => setActionError(errorMessage(error)),
  });

  const exams = examsQuery.data ?? [];
  const now = Date.now();

  const counts = useMemo(() => {
    const base: Record<StatusFilter, number> = {
      ALL: exams.length,
      DRAFT: 0,
      PUBLISHED: 0,
      CLOSED: 0,
    };
    for (const exam of exams) {
      base[exam.status] += 1;
    }
    return base;
  }, [exams]);

  const visible = statusFilter === 'ALL' ? exams : exams.filter((exam) => exam.status === statusFilter);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (exam: ExamDto) => {
    setEditing(exam);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const handleSaved = (saved: ExamDto) => {
    closeForm();
    void queryClient.invalidateQueries({ queryKey: ['exams'] });
    if (saved.status === 'DRAFT' && editing === null) {
      setStatusFilter((current) => (current === 'PUBLISHED' || current === 'CLOSED' ? 'DRAFT' : current));
    }
  };

  const handlePublish = () => {
    if (publishing) {
      publishMutation.mutate(publishing);
    }
  };

  const handleClose = () => {
    if (closing) {
      closeMutation.mutate(closing);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Exams"
        title="Exams"
        description="Compose papers from the question bank, publish them to the calendar and close them when the window is done."
        actions={
          <Button onClick={openCreate}>
            <PlusIcon width={16} height={16} />
            New exam
          </Button>
        }
      />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-line bg-surface p-1 shadow-card"
          role="tablist"
          aria-label="Filter exams by status"
        >
          {FILTERS.map((filter) => {
            const active = statusFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(filter.value)}
                className={cx(
                  'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium transition duration-200 ease-smooth active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500',
                  active
                    ? 'bg-moss-700 text-paper-50 shadow-sm'
                    : 'text-ink-soft hover:bg-paper-100 hover:text-ink',
                )}
              >
                {filter.label}
                <span
                  className={cx(
                    'font-mono text-xs',
                    active ? 'text-moss-100' : 'text-ink-faint',
                  )}
                >
                  {counts[filter.value]}
                </span>
              </button>
            );
          })}
        </div>
        {exams.length > 0 ? (
          <p className="text-xs text-ink-faint" role="status">
            Showing {visible.length} of {exams.length} exam{exams.length === 1 ? '' : 's'}
          </p>
        ) : null}
      </div>

      <div className="mt-4">
        {examsQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="rounded-[24px] border border-line bg-surface p-2 shadow-card">
                <div className="space-y-3 rounded-2xl bg-paper-50 p-4">
                  <div className="flex justify-between gap-2">
                    <Skeleton className="h-6 w-24 rounded-full" />
                    <Skeleton className="h-6 w-10 rounded-full" />
                  </div>
                  <Skeleton className="h-8 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                  <div className="flex gap-2 pt-4">
                    <Skeleton className="h-8 w-28" />
                    <Skeleton className="h-8 w-24" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : examsQuery.isError ? (
          <ErrorState message={errorMessage(examsQuery.error)} onRetry={() => void examsQuery.refetch()} />
        ) : visible.length === 0 ? (
          exams.length === 0 ? (
            <EmptyState
              icon={<CalendarIcon />}
              title="No exams yet"
              description="Create a draft, pick questions from the bank, and publish it when you are ready. Students will be notified automatically."
              action={
                <Button onClick={openCreate}>
                  <PlusIcon width={16} height={16} />
                  Create your first exam
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<CalendarIcon />}
              title={`No ${statusFilter === 'ALL' ? '' : statusFilter.toLowerCase()} exams`}
              description="Nothing here right now. Switch to another tab to see the rest of your exams."
              action={
                <Button variant="secondary" onClick={() => setStatusFilter('ALL')}>
                  Show all exams
                </Button>
              }
            />
          )
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {visible.map((exam, index) => (
              <ExamCard
                key={exam.id}
                exam={exam}
                index={index}
                now={now}
                canManage={user?.id === exam.createdById}
                onEdit={openEdit}
                onPublish={(target) => {
                  setActionError(null);
                  setPublishing(target);
                }}
                onClose={(target) => {
                  setActionError(null);
                  setClosing(target);
                }}
              />
            ))}
          </div>
        )}
      </div>

      <ExamFormModal
        open={formOpen}
        exam={editing}
        questions={questionsQuery.data ?? []}
        questionsLoading={questionsQuery.isLoading}
        questionsError={questionsQuery.error}
        onRetryQuestions={() => void questionsQuery.refetch()}
        onClose={closeForm}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={publishing !== null}
        title="Publish this exam?"
        confirmLabel="Publish exam"
        loading={publishMutation.isPending}
        error={actionError}
        onCancel={() => {
          if (!publishMutation.isPending) {
            setPublishing(null);
            setActionError(null);
          }
        }}
        onConfirm={handlePublish}
        message={
          publishing ? (
            <div className="space-y-3">
              <p className="rounded-[10px] border border-line bg-surface px-4 py-3 text-[15px] font-medium leading-relaxed text-ink">
                {publishing.title}
              </p>
              <p>
                Publishing freezes version {publishing.version} of the paper, notifies every active student,
                and lets them start during the window. It can be closed later, but it can no longer be
                edited.
              </p>
              <p className="text-xs leading-relaxed text-ink-faint">
                Window: {formatWindow(publishing.windowStart, publishing.windowEnd)}
              </p>
              {new Date(publishing.windowEnd).getTime() <= Date.now() ? (
                <Alert tone="warning">
                  This window has already ended ({formatDateTime(publishing.windowEnd)}). Edit the draft to
                  move the closing time before publishing.
                </Alert>
              ) : null}
            </div>
          ) : null
        }
      />

      <ConfirmDialog
        open={closing !== null}
        title="Close this exam?"
        tone="danger"
        confirmLabel="Close exam"
        loading={closeMutation.isPending}
        error={actionError}
        onCancel={() => {
          if (!closeMutation.isPending) {
            setClosing(null);
            setActionError(null);
          }
        }}
        onConfirm={handleClose}
        message={
          closing ? (
            <div className="space-y-3">
              <p className="rounded-[10px] border border-line bg-surface px-4 py-3 text-[15px] font-medium leading-relaxed text-ink">
                {closing.title}
              </p>
              <p>
                No new attempts will be accepted from the moment you close it. Students who already started
                can finish before their own deadline, and every result stays available in reports.
              </p>
              <p className="text-xs leading-relaxed text-ink-faint">
                Scheduled window: {formatWindow(closing.windowStart, closing.windowEnd)} (closes{' '}
                {formatRelative(closing.windowEnd)}).
              </p>
            </div>
          ) : null
        }
      />
    </>
  );
}
