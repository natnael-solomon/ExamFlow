import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AttemptDetailDto, AttemptSummaryDto, ExamDto } from '@exam/contracts';
import { useAuth } from '../../auth/AuthContext';
import { AppShell } from '../../components/AppShell';
import {
  AlertIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  GraduationIcon,
  RefreshIcon,
} from '../../components/icons';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  buttonClass,
} from '../../components/ui';
import { useToast } from '../../components/toast';
import { ApiError, api, errorMessage } from '../../lib/api';
import {
  formatDateTime,
  formatMinutes,
  formatRelative,
  formatWindow,
  greetingFor,
} from '../../lib/format';

type WindowPhase = 'upcoming' | 'open' | 'ended';

function getPhase(exam: ExamDto, nowMs: number): WindowPhase {
  if (nowMs >= new Date(exam.windowEnd).getTime()) return 'ended';
  if (exam.windowStart && nowMs < new Date(exam.windowStart).getTime()) return 'upcoming';
  return 'open';
}

function phaseMeta(phase: WindowPhase): { label: string; tone: 'green' | 'gold' | 'neutral' } {
  if (phase === 'open') return { label: 'Open now', tone: 'green' };
  if (phase === 'upcoming') return { label: 'Opens soon', tone: 'gold' };
  return { label: 'Window closed', tone: 'neutral' };
}

export default function StudentExamsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [startingExamId, setStartingExamId] = useState<string | null>(null);
  const now = Date.now();

  const examsQuery = useQuery({
    queryKey: ['exams'],
    queryFn: () => api<ExamDto[]>('/api/exams'),
  });

  const attemptsQuery = useQuery({
    queryKey: ['attempts', 'mine'],
    queryFn: () => api<AttemptSummaryDto[]>('/api/attempts/mine'),
  });

  const startMutation = useMutation({
    mutationFn: (examId: string) => api<AttemptDetailDto>('/api/attempts', { method: 'POST', body: { examId } }),
    onSuccess: (attempt) => {
      void queryClient.invalidateQueries({ queryKey: ['attempts', 'mine'] });
      navigate(`/student/attempts/${attempt.id}`);
    },
    onError: (error, examId) => {
      void queryClient.invalidateQueries({ queryKey: ['attempts', 'mine'] });
      if (error instanceof ApiError && error.status === 409) {
        toast.error('Could not start this exam', error.message);
      } else {
        toast.error('Could not start exam', errorMessage(error));
      }
      setStartingExamId(null);
      // if a conflict means they already have an attempt, refetch will reveal resume button
      void examId;
    },
  });

  const exams = examsQuery.data ?? [];
  const attempts = attemptsQuery.data ?? [];
  const attemptsByExam = useMemo(() => {
    const map = new Map<string, AttemptSummaryDto>();
    for (const attempt of attempts) {
      map.set(attempt.examId, attempt);
    }
    return map;
  }, [attempts]);

  const openExams = exams
    .filter((exam) => getPhase(exam, now) === 'open')
    .sort((a, b) => new Date(a.windowEnd).getTime() - new Date(b.windowEnd).getTime());
  const upcomingExams = exams
    .filter((exam) => getPhase(exam, now) === 'upcoming')
    .sort((a, b) => new Date(a.windowStart ?? a.windowEnd).getTime() - new Date(b.windowStart ?? b.windowEnd).getTime());
  const endedExams = exams
    .filter((exam) => getPhase(exam, now) === 'ended')
    .sort((a, b) => new Date(b.windowEnd).getTime() - new Date(a.windowEnd).getTime());

  const firstName = user?.name.split(' ')[0] ?? 'there';

  const handleStart = (examId: string) => {
    setStartingExamId(examId);
    startMutation.mutate(examId);
  };

  return (
    <AppShell role="student">
      <PageHeader
        eyebrow="Student portal"
        title={`${greetingFor()}, ${firstName}.`}
        description="Your published exams are listed here. Start when the window is open, and your answers are saved as you work."
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              void examsQuery.refetch();
              void attemptsQuery.refetch();
            }}
            loading={examsQuery.isFetching || attemptsQuery.isFetching}
          >
            {examsQuery.isFetching || attemptsQuery.isFetching ? null : <RefreshIcon width={16} height={16} />}
            Refresh
          </Button>
        }
      />

      {examsQuery.isLoading || attemptsQuery.isLoading ? (
        <div className="mt-8 grid gap-4 lg:grid-cols-2" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="rounded-[24px] border border-line bg-surface p-2 shadow-card">
              <div className="space-y-3 rounded-2xl bg-paper-50 p-6">
                <Skeleton className="h-6 w-24 rounded-full" />
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-10 w-32" />
              </div>
            </div>
          ))}
        </div>
      ) : examsQuery.isError || attemptsQuery.isError ? (
        <div className="mt-8">
          <ErrorState
            message={errorMessage(examsQuery.error ?? attemptsQuery.error)}
            onRetry={() => {
              void examsQuery.refetch();
              void attemptsQuery.refetch();
            }}
          />
        </div>
      ) : exams.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={<GraduationIcon />}
            title="No exams are published yet"
            description="When an instructor publishes an exam, it will appear here with its window and time limit. You will also get a notification."
          />
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {openExams.length > 0 ? (
            <section>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl leading-snug text-ink">Open now</h2>
                  <p className="mt-1 text-sm text-ink-soft">You can start these exams before their window closes.</p>
                </div>
                <Badge tone="green">{openExams.length} open</Badge>
              </div>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                {openExams.map((exam, index) => {
                  const attempt = attemptsByExam.get(exam.id);
                  const phase = phaseMeta(getPhase(exam, now));
                  const isStarting = startingExamId === exam.id && startMutation.isPending;
                  return (
                    <article
                      key={exam.id}
                      className="animate-fade-up rounded-[24px] border border-line bg-surface p-2 shadow-card transition duration-300 ease-smooth hover:-translate-y-1 hover:shadow-pop"
                      style={{ animationDelay: `${Math.min(index, 5) * 60}ms` }}
                    >
                      <div className="flex h-full flex-col rounded-2xl bg-paper-50 p-6">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={phase.tone}>{phase.label}</Badge>
                          {attempt ? (
                            <Badge tone={attempt.status === 'SUBMITTED' ? 'neutral' : 'gold'}>
                              {attempt.status === 'SUBMITTED' ? 'Submitted' : 'In progress'}
                            </Badge>
                          ) : null}
                        </div>
                        <h3 className="mt-4 text-balance font-display text-3xl leading-tight text-ink">{exam.title}</h3>
                        <p className="mt-2 text-pretty text-sm leading-relaxed text-ink-soft">
                          {exam.description ?? 'No description provided.'}
                        </p>
                        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                          <div className="flex items-start gap-2 text-[13px] text-ink-soft">
                            <ClockIcon width={16} height={16} className="mt-1 shrink-0 text-ink-faint" />
                            <div>
                              <dt className="sr-only">Duration</dt>
                              <dd>{formatMinutes(exam.durationMinutes)}</dd>
                              <dd className="mt-1 text-xs text-ink-faint">{exam.questions.length} questions · pass at {exam.passPercentage}%</dd>
                            </div>
                          </div>
                          <div className="flex items-start gap-2 text-[13px] text-ink-soft">
                            <CalendarIcon width={16} height={16} className="mt-1 shrink-0 text-ink-faint" />
                            <div>
                              <dt className="sr-only">Window</dt>
                              <dd>Closes {formatDateTime(exam.windowEnd)}</dd>
                              <dd className="mt-1 text-xs text-ink-faint">{formatRelative(exam.windowEnd, now)}</dd>
                            </div>
                          </div>
                        </dl>

                        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                          {attempt?.status === 'SUBMITTED' ? (
                            <Link to={`/student/results/${attempt.id}`} className={buttonClass({ variant: 'secondary' })}>
                              View result
                              <ArrowRightIcon width={16} height={16} />
                            </Link>
                          ) : attempt?.status === 'IN_PROGRESS' ? (
                            <Link to={`/student/attempts/${attempt.id}`} className={buttonClass({ variant: 'primary' })}>
                              Resume exam
                              <ArrowRightIcon width={16} height={16} />
                            </Link>
                          ) : (
                            <Button onClick={() => handleStart(exam.id)} loading={isStarting}>
                              {isStarting ? null : <ArrowRightIcon width={16} height={16} />}
                              Start exam
                            </Button>
                          )}
                          <p className="text-xs leading-relaxed text-ink-faint">
                            {attempt?.status === 'IN_PROGRESS'
                              ? `Deadline ${formatDateTime(attempt.deadlineAt)}.`
                              : attempt?.status === 'SUBMITTED'
                                ? 'Your answers were submitted.'
                                : 'Answers autosave as you go.'}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}

          {upcomingExams.length > 0 ? (
            <section>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl leading-snug text-ink">Coming up</h2>
                  <p className="mt-1 text-sm text-ink-soft">These exams are published but not open yet.</p>
                </div>
                <Badge tone="gold">{upcomingExams.length}</Badge>
              </div>
              <Card className="mt-4 overflow-hidden">
                <ul className="divide-y divide-line">
                  {upcomingExams.map((exam) => {
                    const attempt = attemptsByExam.get(exam.id);
                    return (
                      <li key={exam.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium text-ink">{exam.title}</p>
                            <Badge tone="gold">Opens {formatRelative(exam.windowStart, now)}</Badge>
                            {attempt?.status === 'SUBMITTED' ? <Badge tone="neutral">Submitted</Badge> : null}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-ink-faint">
                            {formatWindow(exam.windowStart, exam.windowEnd)} · {formatMinutes(exam.durationMinutes)} · {exam.questions.length} questions
                          </p>
                        </div>
                        {attempt?.status === 'SUBMITTED' ? (
                          <Link to={`/student/results/${attempt.id}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
                            View result
                          </Link>
                        ) : (
                          <span className="text-xs text-ink-faint">Starts {formatDateTime(exam.windowStart)}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
          ) : null}

          {endedExams.length > 0 ? (
            <section>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl leading-snug text-ink">Past exams</h2>
                  <p className="mt-1 text-sm text-ink-soft">Closed windows. You can still review any result you earned.</p>
                </div>
              </div>
              <Card className="mt-4 overflow-hidden">
                <ul className="divide-y divide-line">
                  {endedExams.map((exam) => {
                    const attempt = attemptsByExam.get(exam.id);
                    return (
                      <li key={exam.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium text-ink">{exam.title}</p>
                            <Badge tone="neutral">Window ended</Badge>
                            {attempt?.status === 'SUBMITTED' ? (
                              <Badge tone="green">Submitted</Badge>
                            ) : attempt?.status === 'IN_PROGRESS' ? (
                              <Badge tone="gold">In progress</Badge>
                            ) : (
                              <Badge tone="red">Not submitted</Badge>
                            )}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-ink-faint">
                            Closed {formatDateTime(exam.windowEnd)} · {formatMinutes(exam.durationMinutes)} · {exam.questions.length} questions
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {attempt?.status === 'SUBMITTED' ? (
                            <Link to={`/student/results/${attempt.id}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
                              View result
                              <ArrowRightIcon width={16} height={16} />
                            </Link>
                          ) : attempt?.status === 'IN_PROGRESS' ? (
                            <Link to={`/student/attempts/${attempt.id}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
                              Open attempt
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-2 text-xs text-ink-faint">
                              <AlertIcon width={16} height={16} />
                              No attempt
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
          ) : null}

          {openExams.length === 0 && upcomingExams.length === 0 && endedExams.length > 0 ? (
            <Alert tone="info" className="mt-2">
              <span className="inline-flex items-center gap-2">
                <CheckIcon width={16} height={16} />
                There are no open exam windows right now. Check back when a new exam is published.
              </span>
            </Alert>
          ) : null}
        </div>
      )}
    </AppShell>
  );
}
