import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { ExamDto, ResultDto, ResultQuestionDto } from '@exam/contracts';
import { AppShell } from '../../components/AppShell';
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  InfoIcon,
  XIcon,
} from '../../components/icons';
import { ScoreRing } from '../../components/ScoreRing';
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  LoadingBlock,
  PageHeader,
  buttonClass,
  cx,
} from '../../components/ui';
import { ApiError, api, errorMessage } from '../../lib/api';
import { formatDateTime, formatNumber, formatPercent } from '../../lib/format';

type QuestionStatus = 'correct' | 'partial' | 'incorrect';

function statusFor(question: ResultQuestionDto): QuestionStatus {
  if (question.correct || (question.max > 0 && question.awarded >= question.max)) return 'correct';
  if (question.awarded > 0) return 'partial';
  return 'incorrect';
}

function statusMeta(status: QuestionStatus): { label: string; tone: 'green' | 'gold' | 'red'; icon: typeof CheckIcon } {
  if (status === 'correct') return { label: 'Correct', tone: 'green', icon: CheckIcon };
  if (status === 'partial') return { label: 'Partial credit', tone: 'gold', icon: InfoIcon };
  return { label: 'Incorrect', tone: 'red', icon: XIcon };
}

function QuestionRow({
  question,
  index,
  open,
  onToggle,
}: {
  question: ResultQuestionDto;
  index: number;
  open: boolean;
  onToggle: () => void;
}) {
  const status = statusFor(question);
  const meta = statusMeta(status);
  const StatusIcon = meta.icon;

  return (
    <li className="rounded-2xl border border-line bg-paper-50">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-start gap-4 px-4 py-4 text-left transition duration-200 ease-smooth hover:bg-paper-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-inset"
      >
        <span
          className={cx(
            'mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs',
            status === 'correct'
              ? 'bg-moss-100 text-moss-800'
              : status === 'partial'
                ? 'bg-gold-100 text-gold-800'
                : 'bg-clay-100 text-clay-700',
          )}
        >
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={meta.tone}>
              <StatusIcon width={12} height={12} />
              {meta.label}
            </Badge>
            <span className="text-xs text-ink-faint">
              {formatNumber(question.awarded)} / {formatNumber(question.max)} mark{question.max === 1 ? '' : 's'}
            </span>
          </div>
          <p className="mt-2 text-sm font-medium leading-relaxed text-ink">Question {index + 1}</p>
        </div>
        <ChevronDownIcon
          width={16}
          height={16}
          className={cx('mt-2 shrink-0 text-ink-faint transition duration-200 ease-smooth', open && 'rotate-180')}
        />
      </button>

      {open ? (
        <div className="border-t border-line px-4 py-4 sm:px-6">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Marks awarded</dt>
              <dd className="mt-2 font-mono text-sm text-ink">
                {formatNumber(question.awarded)} / {formatNumber(question.max)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Correct answer</dt>
              <dd className="mt-2 text-sm leading-relaxed text-ink">{question.correctAnswer}</dd>
            </div>
          </dl>
        </div>
      ) : null}
    </li>
  );
}

export default function ExamResultPage() {
  const { attemptId = '' } = useParams();
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);

  const resultQuery = useQuery({
    queryKey: ['result', attemptId],
    queryFn: () => api<ResultDto>(`/api/results/${attemptId}`),
    enabled: attemptId !== '',
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 404) return true; // keep polling until graded
      return failureCount < 2;
    },
    retryDelay: 2000,
    refetchInterval: (query) => (query.state.error instanceof ApiError && query.state.error.status === 404 ? 2000 : false),
  });

  const result = resultQuery.data;

  const examQuery = useQuery({
    queryKey: ['exam', result?.examId],
    queryFn: () => api<ExamDto>(`/api/exams/${result?.examId ?? ''}`),
    enabled: Boolean(result?.examId),
    retry: false,
  });

  if (resultQuery.isLoading || (resultQuery.isError && resultQuery.error instanceof ApiError && resultQuery.error.status === 404)) {
    return (
      <AppShell role="student">
        <div className="mx-auto max-w-2xl py-8">
          <Card className="p-2">
            <div className="rounded-2xl bg-paper-50 px-6 py-12 text-center">
              <span className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gold-100 text-gold-700">
                <ClockIcon width={28} height={28} />
                <span className="absolute -right-1 -top-1 h-4 w-4 animate-ping rounded-full bg-gold-600/40" />
                <span className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-gold-600 ring-4 ring-paper-50" />
              </span>
              <h1 className="mt-6 font-display text-4xl leading-tight tracking-tight text-ink">Marking your answers</h1>
              <p className="mx-auto mt-3 max-w-md text-pretty text-sm leading-relaxed text-ink-soft">
                Your attempt was submitted. The grading service is checking it now. This page will update automatically.
              </p>
              <div className="mt-8 flex justify-center">
                <LoadingBlock label="Waiting for your result..." />
              </div>
            </div>
          </Card>
        </div>
      </AppShell>
    );
  }

  if (resultQuery.isError || !result) {
    return (
      <AppShell role="student">
        <PageHeader
          eyebrow="Result"
          title="Result"
          description="Your graded exam result."
          actions={
            <Link to="/student" className={buttonClass({ variant: 'secondary' })}>
              <ArrowLeftIcon width={16} height={16} />
              Back to exams
            </Link>
          }
        />
        <div className="mt-8">
          <ErrorState
            message={errorMessage(resultQuery.error, 'This result could not be loaded.')}
            onRetry={() => void resultQuery.refetch()}
          />
        </div>
      </AppShell>
    );
  }

  const percent = Math.max(0, Math.min(100, result.percentage));
  const tone = result.passed ? 'moss' : 'clay';
  const correctCount = result.perQuestion.filter((question) => statusFor(question) === 'correct').length;
  const partialCount = result.perQuestion.filter((question) => statusFor(question) === 'partial').length;

  return (
    <AppShell role="student">
      <PageHeader
        eyebrow="Exam result"
        title={examQuery.data?.title ?? 'Your result'}
        description="Your answers were graded automatically. Review the score and the correct answer for each question below."
        actions={
          <Link to="/student" className={buttonClass({ variant: 'secondary' })}>
            <ArrowLeftIcon width={16} height={16} />
            Back to exams
          </Link>
        }
      />

      <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Card className="p-2">
          <div className="flex h-full flex-col items-center justify-center rounded-2xl bg-paper-50 px-6 py-8 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">Final score</p>
            <div className="mt-5">
              <ScoreRing value={percent} tone={tone} label={`Score ${formatPercent(percent, 0)}`} size={184} stroke={12}>
                <span className="font-display text-4xl leading-none tracking-tight text-ink">{formatPercent(percent, 0)}</span>
                <span className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">overall</span>
              </ScoreRing>
            </div>
            <div className="mt-5">
              <Badge tone={result.passed ? 'green' : 'red'} className="px-4 py-2 text-sm">
                {result.passed ? 'Passed' : 'Not passed'}
              </Badge>
            </div>
            <p className="mt-4 font-mono text-sm text-ink">
              {formatNumber(result.score)} / {formatNumber(result.maxScore)} marks
            </p>
            <p className="mt-2 text-xs leading-relaxed text-ink-faint">
              Graded {formatDateTime(result.gradedAt)}. Submitted {formatDateTime(result.submittedAt)}.
            </p>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-2xl leading-snug text-ink">Summary</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            A clear breakdown of how this attempt went. The pass mark is set by your instructor for this exam.
          </p>
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-paper-50 px-4 py-4">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Correct</dt>
              <dd className="mt-2 font-display text-3xl leading-none text-ink">{correctCount}</dd>
              <dd className="mt-2 text-xs text-ink-faint">Fully correct answers</dd>
            </div>
            <div className="rounded-xl border border-line bg-paper-50 px-4 py-4">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Partial credit</dt>
              <dd className="mt-2 font-display text-3xl leading-none text-ink">{partialCount}</dd>
              <dd className="mt-2 text-xs text-ink-faint">Answers with some marks</dd>
            </div>
            <div className="rounded-xl border border-line bg-paper-50 px-4 py-4">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Questions</dt>
              <dd className="mt-2 font-display text-3xl leading-none text-ink">{result.perQuestion.length}</dd>
              <dd className="mt-2 text-xs text-ink-faint">In this exam paper</dd>
            </div>
            <div className="rounded-xl border border-line bg-paper-50 px-4 py-4">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Outcome</dt>
              <dd className={cx('mt-2 font-display text-3xl leading-none', result.passed ? 'text-moss-700' : 'text-clay-700')}>
                {result.passed ? 'Pass' : 'Fail'}
              </dd>
              <dd className="mt-2 text-xs text-ink-faint">Based on the exam pass mark</dd>
            </div>
          </dl>

          {!result.passed ? (
            <Alert tone="warning" className="mt-6">
              You did not reach the pass mark this time. Review the correct answers below so you can see where marks were lost.
            </Alert>
          ) : (
            <Alert tone="success" className="mt-6">
              You reached the pass mark. You can still review each question below.
            </Alert>
          )}
        </Card>
      </div>

      <Card className="mt-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl leading-snug text-ink">Question breakdown</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              Open a question to see the marks you earned and the correct answer.
            </p>
          </div>
          <Badge tone="neutral">{result.perQuestion.length} questions</Badge>
        </div>

        {result.perQuestion.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No question results" description="This result does not include question details." />
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {result.perQuestion.map((question, index) => (
              <QuestionRow
                key={question.questionId}
                question={question}
                index={index}
                open={openQuestionId === question.questionId}
                onToggle={() => setOpenQuestionId((current) => (current === question.questionId ? null : question.questionId))}
              />
            ))}
          </ul>
        )}
      </Card>
    </AppShell>
  );
}
