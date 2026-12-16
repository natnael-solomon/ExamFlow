import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ExamDto, ExamStatus, QuestionDto } from '@exam/contracts';
import { useAuth } from '../../auth/AuthContext';
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  buttonClass,
  cx,
} from '../../components/ui';
import {
  ArrowLeftIcon,
  CalendarIcon,
  ChartIcon,
  CheckIcon,
  ClockIcon,
  LockIcon,
  PencilIcon,
  SendIcon,
} from '../../components/icons';
import {
  ExamStatusBadge,
  QuestionTypeBadge,
  WindowPhaseBadge,
  getWindowPhase,
} from '../../components/ExamBits';
import { useToast } from '../../components/toast';
import { ApiError, api, errorMessage } from '../../lib/api';
import {
  formatDateTime,
  formatMinutes,
  formatNumber,
  formatRelative,
  formatWindow,
} from '../../lib/format';
import { ExamFormModal } from './ExamFormModal';

const LIFECYCLE: Array<{ key: ExamStatus; label: string; hint: string }> = [
  { key: 'DRAFT', label: 'Draft', hint: 'Compose and edit the paper' },
  { key: 'PUBLISHED', label: 'Published', hint: 'Open to students and notified' },
  { key: 'CLOSED', label: 'Closed', hint: 'Archived; results stay in reports' },
];

function answerKeyFor(question: QuestionDto): string {
  if (question.type === 'NUMERIC') {
    const tolerance = question.tolerance ?? 0;
    return `Answer ${formatNumber(question.numericAnswer)}${
      tolerance > 0 ? ` (± ${formatNumber(tolerance)})` : ' (exact)'
    }`;
  }
  const letters = question.options
    .map((option, index) => (option.isCorrect ? String.fromCharCode(65 + index) : null))
    .filter((letter): letter is string => letter !== null);
  return `Correct: ${letters.join(', ')}`;
}

function Lifecycle({ status }: { status: ExamStatus }) {
  const currentIndex = LIFECYCLE.findIndex((step) => step.key === status);

  return (
    <ol className="grid grid-cols-3">
      {LIFECYCLE.map((step, index) => {
        const done = index < currentIndex;
        const current = index === currentIndex;
        return (
          <li key={step.key} className="relative flex flex-col items-center px-2 text-center">
            {index > 0 ? (
              <span
                aria-hidden="true"
                className={cx(
                  'absolute right-1/2 top-4 h-1 w-full -translate-y-1/2 rounded-full',
                  index <= currentIndex ? 'bg-moss-400' : 'bg-line',
                )}
              />
            ) : null}
            <span
              className={cx(
                'relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold transition duration-300 ease-spring',
                done
                  ? 'border-moss-700 bg-moss-700 text-paper-50'
                  : current
                    ? 'border-moss-600 bg-moss-100 text-moss-800 ring-4 ring-moss-100'
                    : 'border-line-strong bg-surface text-ink-faint',
              )}
            >
              {done ? <CheckIcon width={16} height={16} /> : index + 1}
            </span>
            <p className={cx('mt-3 text-sm font-medium', current ? 'text-ink' : done ? 'text-ink-soft' : 'text-ink-faint')}>
              {step.label}
            </p>
            <p className="mt-1 hidden text-pretty text-xs leading-relaxed text-ink-faint sm:block">{step.hint}</p>
            {current ? <span className="sr-only"> (current stage)</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="shrink-0 text-[13px] text-ink-faint">{label}</dt>
      <dd className="min-w-0 text-right text-[13px] font-medium leading-relaxed text-ink">{children}</dd>
    </div>
  );
}

export default function ExamDetailPage() {
  const { examId = '' } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [formOpen, setFormOpen] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const examQuery = useQuery({
    queryKey: ['exams', examId],
    queryFn: () => api<ExamDto>(`/api/exams/${examId}`),
    enabled: examId !== '',
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      return failureCount < 1;
    },
  });

  const questionsQuery = useQuery({
    queryKey: ['questions'],
    queryFn: () => api<QuestionDto[]>('/api/questions'),
  });

  const publishMutation = useMutation({
    mutationFn: () => api<ExamDto>(`/api/exams/${examId}/publish`, { method: 'POST' }),
    onSuccess: (published) => {
      toast.success(
        'Exam published',
        `“${published.title}” is live. Students will be notified and can start it during the window.`,
      );
      setConfirmPublish(false);
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (error) => setActionError(errorMessage(error)),
  });

  const closeMutation = useMutation({
    mutationFn: () => api<ExamDto>(`/api/exams/${examId}/close`, { method: 'POST' }),
    onSuccess: (closed) => {
      toast.success('Exam closed', `“${closed.title}” no longer accepts new attempts. Results remain in reports.`);
      setConfirmClose(false);
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (error) => setActionError(errorMessage(error)),
  });

  const exam = examQuery.data;

  if (examQuery.isLoading) {
    return (
      <>
        <Skeleton className="h-8 w-28" />
        <div className="mt-6 space-y-4" aria-hidden="true">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-72 rounded-[24px] lg:col-span-2" />
            <Skeleton className="h-72 rounded-[24px]" />
          </div>
        </div>
      </>
    );
  }

  if (examQuery.isError || !exam) {
    const notFound = examQuery.error instanceof ApiError && examQuery.error.status === 404;
    return (
      <>
        <Link
          to="/instructor/exams"
          className="inline-flex h-8 items-center gap-2 rounded-[10px] px-2 text-[13px] font-medium text-ink-soft transition duration-200 ease-smooth hover:bg-paper-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500"
        >
          <ArrowLeftIcon width={16} height={16} />
          All exams
        </Link>
        <div className="mt-6">
          {notFound ? (
            <EmptyState
              icon={<CalendarIcon />}
              title="Exam not found"
              description="It may have been removed, or the link is out of date."
              action={
                <Link to="/instructor/exams" className={buttonClass({ variant: 'secondary' })}>
                  Back to exams
                </Link>
              }
            />
          ) : (
            <ErrorState message={errorMessage(examQuery.error)} onRetry={() => void examQuery.refetch()} />
          )}
        </div>
      </>
    );
  }

  const questionsById = new Map((questionsQuery.data ?? []).map((question) => [question.id, question]));
  const ordered = [...exam.questions].sort((a, b) => a.order - b.order);
  const totalMarks = ordered.reduce((sum, item) => sum + item.marks, 0);
  const now = Date.now();
  const phase = getWindowPhase(exam, now);
  const reportLink = `/instructor/reports?examId=${exam.id}`;
  const canManage = user?.id === exam.createdById;

  const handleSaved = () => {
    setFormOpen(false);
    void queryClient.invalidateQueries({ queryKey: ['exams'] });
  };

  return (
    <>
      <Link
        to="/instructor/exams"
        className="inline-flex h-8 items-center gap-2 rounded-[10px] px-2 text-[13px] font-medium text-ink-soft transition duration-200 ease-smooth hover:bg-paper-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500"
      >
        <ArrowLeftIcon width={16} height={16} />
        All exams
      </Link>

      <div className="mt-4">
        <PageHeader
          eyebrow="Exam details"
          title={exam.title}
          description={exam.description ?? 'No description was added for this exam.'}
          actions={
            <>
              {canManage && exam.status === 'DRAFT' ? (
                <>
                  <Button variant="secondary" onClick={() => setFormOpen(true)}>
                    <PencilIcon width={16} height={16} />
                    Edit draft
                  </Button>
                  <Button
                    onClick={() => {
                      setActionError(null);
                      setConfirmPublish(true);
                    }}
                  >
                    <SendIcon width={16} height={16} />
                    Publish exam
                  </Button>
                </>
              ) : null}
              {exam.status !== 'DRAFT' ? (
                <Link
                  to={reportLink}
                  className={buttonClass({ variant: exam.status === 'CLOSED' ? 'primary' : 'secondary' })}
                >
                  <ChartIcon width={16} height={16} />
                  Open report
                </Link>
              ) : null}
              {canManage && exam.status === 'PUBLISHED' ? (
                <Button
                  variant="danger"
                  onClick={() => {
                    setActionError(null);
                    setConfirmClose(true);
                  }}
                >
                  <LockIcon width={16} height={16} />
                  Close exam
                </Button>
              ) : null}
            </>
          }
        />
      </div>

      <Card className="mt-8 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl leading-snug text-ink">Lifecycle</h2>
          <div className="flex flex-wrap items-center gap-2">
            <ExamStatusBadge status={exam.status} />
            {exam.status === 'PUBLISHED' ? <WindowPhaseBadge phase={phase} /> : null}
          </div>
        </div>
        <div className="mt-6">
          <Lifecycle status={exam.status} />
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {/* Paper */}
        <Card className="p-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl leading-snug text-ink">Question paper</h2>
              <p className="mt-1 text-sm text-ink-soft">
                {exam.status === 'DRAFT'
                  ? 'Questions are frozen at the moment you publish.'
                  : `Frozen when the exam was published at version ${exam.version}.`}
              </p>
            </div>
            <Badge tone="neutral">
              {ordered.length} question{ordered.length === 1 ? '' : 's'} · {formatNumber(totalMarks)} marks
            </Badge>
          </div>

          {ordered.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No questions on this paper" description="Edit the draft to add questions." />
            </div>
          ) : (
            <ol className="mt-4 space-y-2">
              {ordered.map((item, index) => {
                const question = questionsById.get(item.questionId);
                return (
                  <li
                    key={item.questionId}
                    className="flex items-start gap-3 rounded-[10px] border border-line bg-paper-50 px-4 py-3"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-xs text-paper-50">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-pretty text-sm font-medium leading-relaxed text-ink">
                        {question?.body ?? 'This question was removed from the bank; the exam keeps its own frozen snapshot.'}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {question ? <QuestionTypeBadge type={question.type} /> : null}
                        <Badge tone="neutral">
                          {formatNumber(item.marks)} mark{item.marks === 1 ? '' : 's'}
                        </Badge>
                      </div>
                      {question ? (
                        <p className="mt-2 text-xs leading-relaxed text-ink-soft">{answerKeyFor(question)}</p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>

        {/* Side column */}
        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="font-display text-2xl leading-snug text-ink">Schedule &amp; rules</h2>
            <dl className="mt-2 divide-y divide-line">
              <DetailRow label="Status">
                <ExamStatusBadge status={exam.status} />
              </DetailRow>
              <DetailRow label="Opens">
                {exam.windowStart ? formatDateTime(exam.windowStart) : 'Immediately on publish'}
              </DetailRow>
              <DetailRow label="Closes">
                <span className="block">{formatDateTime(exam.windowEnd)}</span>
                <span className="mt-1 block text-xs font-normal text-ink-faint">
                  {formatRelative(exam.windowEnd, now)}
                </span>
              </DetailRow>
              <DetailRow label="Sitting time">
                <span className="inline-flex items-center justify-end gap-2">
                  <ClockIcon width={16} height={16} className="text-ink-faint" />
                  {formatMinutes(exam.durationMinutes)}
                </span>
              </DetailRow>
              <DetailRow label="Pass mark">{formatNumber(exam.passPercentage)}%</DetailRow>
              <DetailRow label="Paper version">v{exam.version}</DetailRow>
              <DetailRow label="Created">{formatDateTime(exam.createdAt)}</DetailRow>
              <DetailRow label="Last updated">{formatDateTime(exam.updatedAt)}</DetailRow>
            </dl>
          </Card>

          {!canManage && exam.status !== 'DRAFT' ? null : !canManage ? (
            <Alert tone="info">
              Only the instructor who created this exam can edit or publish it. You can still review the paper
              and open its report.
            </Alert>
          ) : exam.status === 'DRAFT' ? (
            <Card className="p-4">
              <div className="rounded-[10px] border border-gold-200 bg-gold-50 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-700">
                  Before you publish
                </p>
                <h2 className="mt-2 font-display text-2xl leading-snug text-ink">A quick checklist</h2>
                <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-ink-soft">
                  <li className="flex items-start gap-2">
                    <CheckIcon width={16} height={16} className="mt-1 shrink-0 text-gold-700" />
                    <span>
                      {ordered.length} question{ordered.length === 1 ? '' : 's'} worth{' '}
                      {formatNumber(totalMarks)} marks; students pass at {formatNumber(exam.passPercentage)}%.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckIcon width={16} height={16} className="mt-1 shrink-0 text-gold-700" />
                    <span>
                      The window {new Date(exam.windowEnd).getTime() > now ? 'closes' : 'closed'}{' '}
                      {formatRelative(exam.windowEnd, now)}.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckIcon width={16} height={16} className="mt-1 shrink-0 text-gold-700" />
                    <span>Every active student is notified as soon as you publish.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckIcon width={16} height={16} className="mt-1 shrink-0 text-gold-700" />
                    <span>
                      Publishing freezes v{exam.version} of the paper; it cannot be edited afterwards.
                    </span>
                  </li>
                </ul>
              </div>
            </Card>
          ) : (
            <div className="rounded-[24px] border border-line bg-surface p-2 shadow-card">
              <div className="relative overflow-hidden rounded-2xl bg-moss-800 p-6 text-paper-50">
                <div
                  className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-moss-600/70 blur-3xl"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute -bottom-20 -left-12 h-48 w-48 rounded-full bg-gold-600/30 blur-3xl"
                  aria-hidden="true"
                />
                <p className="relative text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-200">
                  Results &amp; analysis
                </p>
                <h2 className="relative mt-2 text-balance font-display text-3xl leading-tight">
                  See how the cohort did.
                </h2>
                <p className="relative mt-2 text-pretty text-sm leading-relaxed text-moss-100">
                  Pass rates, every student&apos;s mark and per-question difficulty update as attempts are
                  graded  -  export the marksheet when you are done.
                </p>
                <Link
                  to={reportLink}
                  className={buttonClass({
                    variant: 'secondary',
                    className: 'relative mt-4 border-paper-50/25 bg-paper-50 text-moss-900 hover:bg-paper-100',
                  })}
                >
                  <ChartIcon width={16} height={16} />
                  Open report
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      <ExamFormModal
        open={formOpen}
        exam={exam}
        questions={questionsQuery.data ?? []}
        questionsLoading={questionsQuery.isLoading}
        questionsError={questionsQuery.error}
        onRetryQuestions={() => void questionsQuery.refetch()}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={confirmPublish}
        title="Publish this exam?"
        confirmLabel="Publish exam"
        loading={publishMutation.isPending}
        error={actionError}
        onCancel={() => {
          if (!publishMutation.isPending) {
            setConfirmPublish(false);
            setActionError(null);
          }
        }}
        onConfirm={() => publishMutation.mutate()}
        message={
          <div className="space-y-3">
            <p>
              Publishing freezes version {exam.version} of the paper, notifies every active student, and
              lets them start during the window. It can be closed later, but it can no longer be edited.
            </p>
            <p className="text-xs leading-relaxed text-ink-faint">
              Window: {formatWindow(exam.windowStart, exam.windowEnd)}
            </p>
            {new Date(exam.windowEnd).getTime() <= Date.now() ? (
              <Alert tone="warning">
                This window has already ended ({formatDateTime(exam.windowEnd)}). Edit the draft to move the
                closing time before publishing.
              </Alert>
            ) : null}
          </div>
        }
      />

      <ConfirmDialog
        open={confirmClose}
        title="Close this exam?"
        tone="danger"
        confirmLabel="Close exam"
        loading={closeMutation.isPending}
        error={actionError}
        onCancel={() => {
          if (!closeMutation.isPending) {
            setConfirmClose(false);
            setActionError(null);
          }
        }}
        onConfirm={() => closeMutation.mutate()}
        message={
          <div className="space-y-3">
            <p>
              No new attempts will be accepted from the moment you close it. Students who already started
              can finish before their own deadline, and every result stays available in reports.
            </p>
            <p className="text-xs leading-relaxed text-ink-faint">
              Scheduled window: {formatWindow(exam.windowStart, exam.windowEnd)} (closes{' '}
              {formatRelative(exam.windowEnd)}).
            </p>
          </div>
        }
      />
    </>
  );
}
