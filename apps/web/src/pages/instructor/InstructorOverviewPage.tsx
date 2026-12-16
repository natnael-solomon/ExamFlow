import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { ExamDto, QuestionDto, QuestionType } from '@exam/contracts';
import { useAuth } from '../../auth/AuthContext';
import {
  ArrowRightIcon,
  BookIcon,
  CalendarIcon,
  ChartIcon,
  ClockIcon,
  LockIcon,
  PencilIcon,
  PlusIcon,
  SendIcon,
} from '../../components/icons';
import { ExamStatusBadge, WindowPhaseBadge, getWindowPhase } from '../../components/ExamBits';
import {
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  StatCard,
  buttonClass,
  cx,
} from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import {
  formatDateTime,
  formatMinutes,
  formatRelative,
  formatWindow,
  greetingFor,
  questionTypeLabel,
} from '../../lib/format';

const TYPE_MIX: Array<{ type: QuestionType; bar: string; dot: string }> = [
  { type: 'MCQ_SINGLE', bar: 'bg-moss-600', dot: 'bg-moss-600' },
  { type: 'MCQ_MULTI', bar: 'bg-gold-600', dot: 'bg-gold-600' },
  { type: 'TRUE_FALSE', bar: 'bg-moss-300', dot: 'bg-moss-300' },
  { type: 'NUMERIC', bar: 'bg-clay-500', dot: 'bg-clay-500' },
];

function dotToneClass(status: ExamDto['status']): string {
  if (status === 'PUBLISHED') {
    return 'bg-moss-500 ring-moss-100';
  }
  if (status === 'DRAFT') {
    return 'bg-line-strong ring-paper-200';
  }
  return 'bg-gold-600 ring-gold-100';
}

function OverviewSkeleton() {
  return (
    <div className="mt-8 grid gap-4 lg:grid-cols-4" aria-hidden="true">
      <div className="rounded-[24px] border border-line bg-surface p-2 shadow-card lg:col-span-2 lg:row-span-2">
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-4 h-10 w-16" />
          <Skeleton className="mt-4 h-3 w-32" />
        </div>
      ))}
      <Skeleton className="h-64 rounded-[24px] lg:col-span-2" />
      <Skeleton className="h-64 rounded-[24px] lg:col-span-2" />
    </div>
  );
}

export default function InstructorOverviewPage() {
  const { user } = useAuth();

  const questionsQuery = useQuery({
    queryKey: ['questions'],
    queryFn: () => api<QuestionDto[]>('/api/questions'),
  });
  const examsQuery = useQuery({
    queryKey: ['exams'],
    queryFn: () => api<ExamDto[]>('/api/exams'),
  });

  const firstName = user?.name.split(' ')[0] ?? 'there';
  const now = Date.now();
  const loading = questionsQuery.isLoading || examsQuery.isLoading;
  const failed = questionsQuery.isError || examsQuery.isError;

  const questions = questionsQuery.data ?? [];
  const exams = examsQuery.data ?? [];

  const typeCounts = TYPE_MIX.map((entry) => ({
    ...entry,
    count: questions.filter((question) => question.type === entry.type).length,
  }));
  const questionTotal = questions.length;

  const published = exams.filter((exam) => exam.status === 'PUBLISHED');
  const drafts = exams.filter((exam) => exam.status === 'DRAFT');
  const closed = exams.filter((exam) => exam.status === 'CLOSED');

  const activePublished = published
    .filter((exam) => new Date(exam.windowEnd).getTime() > now)
    .sort((a, b) => new Date(a.windowEnd).getTime() - new Date(b.windowEnd).getTime());
  const nextExam = activePublished[0] ?? null;

  const calendar = [...exams]
    .sort((a, b) => new Date(a.windowEnd).getTime() - new Date(b.windowEnd).getTime())
    .slice(0, 4);

  const totalMarks = (exam: ExamDto) => exam.questions.reduce((sum, item) => sum + item.marks, 0);

  return (
    <>
      <PageHeader
        eyebrow="Instructor workspace"
        title={`${greetingFor()}, ${firstName}.`}
        description="Here is what is waiting in your question bank and exam calendar. Pick up where you left off, or set a new paper in motion."
        actions={
          <>
            <Link to="/instructor/exams?new=1" className={buttonClass({ variant: 'secondary' })}>
              <CalendarIcon width={16} height={16} />
              New exam
            </Link>
            <Link to="/instructor/questions?new=1" className={buttonClass({ variant: 'primary' })}>
              <PlusIcon width={16} height={16} />
              Add question
            </Link>
          </>
        }
      />

      {loading ? (
        <OverviewSkeleton />
      ) : failed ? (
        <div className="mt-8">
          <ErrorState
            message={errorMessage(questionsQuery.error ?? examsQuery.error)}
            onRetry={() => {
              void questionsQuery.refetch();
              void examsQuery.refetch();
            }}
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 lg:grid-cols-4">
          {/* Featured: next exam */}
          <div className="animate-fade-up rounded-[24px] border border-line bg-surface p-2 shadow-card lg:col-span-2 lg:row-span-2">
            <div className="relative flex h-full min-h-80 flex-col overflow-hidden rounded-2xl bg-moss-800 p-6 text-paper-50">
              <div
                className="paper-dots pointer-events-none absolute inset-0 opacity-20"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-moss-600/70 blur-3xl"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-gold-600/30 blur-3xl"
                aria-hidden="true"
              />

              <div className="relative flex items-center justify-between gap-3">
                <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-200">
                  <span className="h-2 w-2 rounded-full bg-moss-300" />
                  Up next
                </p>
                {nextExam ? <WindowPhaseBadge phase={getWindowPhase(nextExam, now)} /> : null}
              </div>

              {nextExam ? (
                <>
                  <h2 className="relative mt-6 text-balance font-display text-4xl leading-tight tracking-tight">
                    {nextExam.title}
                  </h2>
                  {nextExam.description ? (
                    <p className="relative mt-3 max-w-md text-pretty text-sm leading-relaxed text-moss-100">
                      {nextExam.description}
                    </p>
                  ) : null}

                  <dl className="relative mt-6 grid grid-cols-2 gap-4">
                    <div className="rounded-xl border border-moss-600 bg-moss-900/50 p-4">
                      <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-moss-200">
                        <CalendarIcon width={16} height={16} /> Window closes
                      </dt>
                      <dd className="mt-2 text-sm font-medium leading-snug">
                        {formatDateTime(nextExam.windowEnd)}
                      </dd>
                      <dd className="mt-1 text-xs text-moss-200">
                        {formatRelative(nextExam.windowEnd, now)}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-moss-600 bg-moss-900/50 p-4">
                      <dt className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-moss-200">
                        <ClockIcon width={16} height={16} /> Sitting
                      </dt>
                      <dd className="mt-2 text-sm font-medium leading-snug">
                        {formatMinutes(nextExam.durationMinutes)}
                      </dd>
                      <dd className="mt-1 text-xs text-moss-200">
                        {nextExam.questions.length} question{nextExam.questions.length === 1 ? '' : 's'} ·{' '}
                        {totalMarks(nextExam)} marks · pass at {nextExam.passPercentage}%
                      </dd>
                    </div>
                  </dl>

                  <div className="relative mt-auto flex flex-wrap items-center gap-3 pt-8">
                    <Link
                      to={`/instructor/exams/${nextExam.id}`}
                      className={buttonClass({
                        variant: 'secondary',
                        className:
                          'border-paper-50/25 bg-paper-50 text-moss-900 hover:border-paper-50 hover:bg-paper-100',
                      })}
                    >
                      Open exam
                      <ArrowRightIcon width={16} height={16} />
                    </Link>
                    <Link
                      to={`/instructor/reports?examId=${nextExam.id}`}
                      className={buttonClass({
                        variant: 'ghost',
                        className: 'text-moss-100 hover:bg-moss-700 hover:text-paper-50',
                      })}
                    >
                      <ChartIcon width={16} height={16} />
                      View report
                    </Link>
                  </div>
                </>
              ) : (
                <div className="relative flex flex-1 flex-col items-start justify-center py-8">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-moss-600 bg-moss-900/50 text-moss-200">
                    <CalendarIcon />
                  </span>
                  <h2 className="mt-4 text-balance font-display text-4xl leading-tight tracking-tight">
                    Nothing on the calendar yet.
                  </h2>
                  <p className="mt-3 max-w-md text-pretty text-sm leading-relaxed text-moss-100">
                    Compose an exam from your question bank, set its window and publish it. Students get
                    notified the moment it goes live.
                  </p>
                  <Link
                    to="/instructor/exams?new=1"
                    className={buttonClass({
                      variant: 'secondary',
                      className: 'mt-6 border-paper-50/25 bg-paper-50 text-moss-900 hover:bg-paper-100',
                    })}
                  >
                    <PlusIcon width={16} height={16} />
                    Compose an exam
                  </Link>
                </div>
              )}
            </div>
          </div>

          <StatCard
            label="Questions in bank"
            value={questionTotal}
            hint={
              questionTotal > 0
                ? `Newest updated ${formatRelative(
                    questions
                      .map((question) => question.updatedAt)
                      .sort()
                      .at(-1),
                    now,
                  )}`
                : 'Add your first question to get started'
            }
            icon={<BookIcon />}
            tone="moss"
            className="animate-fade-up [animation-delay:60ms]"
          />
          <StatCard
            label="Published exams"
            value={published.length}
            hint={
              published.length > 0
                ? `${activePublished.length} still accepting attempts`
                : 'Publish a draft to notify students'
            }
            icon={<SendIcon />}
            tone="gold"
            className="animate-fade-up [animation-delay:100ms]"
          />
          <StatCard
            label="Drafts"
            value={drafts.length}
            hint={drafts.length > 0 ? 'Finish and publish when ready' : 'No unfinished exams'}
            icon={<PencilIcon />}
            tone="neutral"
            className="animate-fade-up [animation-delay:140ms]"
          />
          <StatCard
            label="Closed exams"
            value={closed.length}
            hint={closed.length > 0 ? 'Results stay available in reports' : 'Closed exams land here'}
            icon={<LockIcon />}
            tone="clay"
            className="animate-fade-up [animation-delay:180ms]"
          />

          {/* Question mix */}
          <Card className="animate-fade-up p-4 [animation-delay:220ms] lg:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl leading-snug text-ink">Question mix</h2>
                <p className="mt-1 text-sm text-ink-soft">How your bank is spread across question types.</p>
              </div>
              <Link
                to="/instructor/questions"
                className="inline-flex h-8 items-center gap-2 rounded-[10px] px-3 text-[13px] font-medium text-moss-700 transition duration-200 ease-smooth hover:bg-moss-50 hover:text-moss-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500"
              >
                Open bank
                <ArrowRightIcon width={16} height={16} />
              </Link>
            </div>

            {questionTotal === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<BookIcon />}
                  title="Your question bank is empty"
                  description="Write your first question  -  single answer, multiple answers, true/false or numeric."
                  action={
                    <Link to="/instructor/questions?new=1" className={buttonClass({ size: 'sm' })}>
                      <PlusIcon width={16} height={16} />
                      Add question
                    </Link>
                  }
                />
              </div>
            ) : (
              <>
                <div
                  className="mt-4 flex h-4 w-full gap-1 overflow-hidden rounded-full bg-paper-200"
                  role="img"
                  aria-label={`Question mix: ${typeCounts
                    .map((item) => `${item.count} ${questionTypeLabel(item.type)}`)
                    .join(', ')}`}
                >
                  {typeCounts
                    .filter((item) => item.count > 0)
                    .map((item) => (
                      <span
                        key={item.type}
                        className={cx('animate-bar-grow h-full rounded-full', item.bar)}
                        style={{ width: `${(item.count / questionTotal) * 100}%` }}
                      />
                    ))}
                </div>

                <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {typeCounts.map((item) => (
                    <li
                      key={item.type}
                      className="flex items-center justify-between gap-3 rounded-[10px] border border-line bg-paper-50 px-4 py-3"
                    >
                      <span className="flex items-center gap-2 text-sm font-medium text-ink">
                        <span className={cx('h-2 w-2 rounded-full', item.dot)} aria-hidden="true" />
                        {questionTypeLabel(item.type)}
                      </span>
                      <span className="font-mono text-sm text-ink-soft">
                        {item.count}
                        <span className="ml-2 text-xs text-ink-faint">
                          {Math.round((item.count / questionTotal) * 100)}%
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          {/* Exam calendar */}
          <Card className="animate-fade-up p-4 [animation-delay:260ms] lg:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl leading-snug text-ink">Exam calendar</h2>
                <p className="mt-1 text-sm text-ink-soft">Every exam ordered by when its window closes.</p>
              </div>
              <Link
                to="/instructor/exams"
                className="inline-flex h-8 items-center gap-2 rounded-[10px] px-3 text-[13px] font-medium text-moss-700 transition duration-200 ease-smooth hover:bg-moss-50 hover:text-moss-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500"
              >
                All exams
                <ArrowRightIcon width={16} height={16} />
              </Link>
            </div>

            {calendar.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<CalendarIcon />}
                  title="No exams yet"
                  description="Create a draft, pick questions from the bank and publish it when you are ready."
                  action={
                    <Link to="/instructor/exams?new=1" className={buttonClass({ size: 'sm' })}>
                      <PlusIcon width={16} height={16} />
                      New exam
                    </Link>
                  }
                />
              </div>
            ) : (
              <ol className="relative mt-4 space-y-4 before:absolute before:bottom-4 before:left-2 before:top-4 before:w-px before:bg-line">
                {calendar.map((exam) => (
                  <li key={exam.id} className="relative flex gap-4">
                    <span
                      className={cx(
                        'relative z-10 mt-1 h-4 w-4 shrink-0 rounded-full ring-4',
                        dotToneClass(exam.status),
                      )}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 rounded-[10px] border border-line bg-paper-50 px-4 py-3 transition duration-200 ease-smooth hover:border-line-strong hover:bg-paper-100">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          to={`/instructor/exams/${exam.id}`}
                          className="truncate rounded text-sm font-medium text-ink transition duration-200 ease-smooth hover:text-moss-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500"
                        >
                          {exam.title}
                        </Link>
                        <ExamStatusBadge status={exam.status} />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-ink-faint">
                        {formatWindow(exam.windowStart, exam.windowEnd)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
