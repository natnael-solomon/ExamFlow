import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type {
  ExamDto,
  ExamSummaryDto,
  QuestionAnalysisRowDto,
  StudentResultRowDto,
} from '@exam/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  LoadingBlock,
  PageHeader,
  Skeleton,
  StatCard,
  cx,
  fieldClass,
} from '../../components/ui';
import {
  AlertIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ChartIcon,
  DownloadIcon,
  GraduationIcon,
  InboxIcon,
  RefreshIcon,
  SearchIcon,
  XIcon,
} from '../../components/icons';
import { ScoreRing } from '../../components/ScoreRing';
import { useToast } from '../../components/toast';
import { ApiError, api, apiDownload, errorMessage } from '../../lib/api';
import {
  formatDateTime,
  formatNumber,
  formatPercent,
  formatRelative,
  formatWindow,
} from '../../lib/format';
import { useDebouncedValue } from '../../lib/hooks';

type StatusFilter = 'all' | 'pass' | 'fail';
type ExportFormat = 'xlsx' | 'pdf';

const POLL_MS = 10_000;

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

function buildRange(fromDate: string, toDate: string): { from?: string; to?: string } {
  const range: { from?: string; to?: string } = {};
  if (fromDate) {
    const start = new Date(`${fromDate}T00:00:00`);
    if (!Number.isNaN(start.getTime())) {
      range.from = start.toISOString();
    }
  }
  if (toDate) {
    const end = new Date(`${toDate}T23:59:59.999`);
    if (!Number.isNaN(end.getTime())) {
      range.to = end.toISOString();
    }
  }
  return range;
}

function difficultyOf(correctRate: number): { label: string; tone: 'green' | 'gold' | 'red'; bar: string } {
  if (correctRate >= 0.7) {
    return { label: 'Easy', tone: 'green', bar: 'bg-moss-500' };
  }
  if (correctRate >= 0.4) {
    return { label: 'Balanced', tone: 'gold', bar: 'bg-gold-600' };
  }
  return { label: 'Challenging', tone: 'red', bar: 'bg-clay-600' };
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  const first = parts[0]?.charAt(0) ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? '') : '';
  return `${first}${last}`.toUpperCase();
}

function SummarySkeleton() {
  return (
    <div className="mt-8 grid gap-4 lg:grid-cols-4" aria-hidden="true">
      <div className="rounded-[24px] border border-line bg-surface p-2 shadow-card lg:row-span-2">
        <div className="flex h-full flex-col items-center justify-center gap-4 rounded-2xl bg-paper-50 p-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-40 w-40 rounded-full" />
          <Skeleton className="h-4 w-36" />
        </div>
      </div>
      {[0, 1, 2, 3, 4, 5].map((tile) => (
        <div key={tile} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
          <div className="flex items-start justify-between gap-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-10 rounded-[10px]" />
          </div>
          <Skeleton className="mt-4 h-9 w-20" />
          <Skeleton className="mt-4 h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

function ReportPreparing({ onRefresh, refreshing }: { onRefresh: () => void; refreshing: boolean }) {
  return (
    <Card className="animate-fade-up mt-8 p-2">
      <div className="flex flex-col items-center rounded-2xl bg-paper-50 px-6 py-16 text-center">
        <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gold-100 text-gold-700">
          <ChartIcon width={28} height={28} />
          <span className="absolute -right-1 -top-1 h-4 w-4 animate-ping rounded-full bg-gold-600/50" />
          <span className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-gold-600 ring-4 ring-paper-50" />
        </span>
        <h2 className="mt-5 font-display text-3xl leading-snug text-ink">This report is on its way</h2>
        <p className="mt-2 max-w-md text-pretty text-sm leading-relaxed text-ink-soft">
          The exam was just published and the reporting service has not received its projection yet. This
          page checks again automatically every few seconds.
        </p>
        <Button variant="secondary" className="mt-6" onClick={onRefresh} loading={refreshing}>
          <RefreshIcon width={16} height={16} />
          Check now
        </Button>
      </div>
    </Card>
  );
}

function QuestionAnalysisCard({
  rows,
  loading,
  error,
  onRetry,
}: {
  rows: QuestionAnalysisRowDto[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <Card className="animate-fade-up p-4 [animation-delay:80ms] lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl leading-snug text-ink">Question analysis</h2>
          <p className="mt-1 text-pretty text-sm text-ink-soft">
            How each question performed. The difficulty index is the share of graded attempts that earned
            full marks on it.
          </p>
        </div>
        <Badge tone="neutral">{rows.length} question{rows.length === 1 ? '' : 's'}</Badge>
      </div>

      {loading ? (
        <div className="mt-6 space-y-5" aria-hidden="true">
          {[0, 1, 2, 3].map((row) => (
            <div key={row}>
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-12" />
              </div>
              <Skeleton className="mt-3 h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="mt-4">
          <ErrorState message={errorMessage(error)} onRetry={onRetry} />
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={<ChartIcon />}
            title="Nothing to analyse yet"
            description="Once students submit and their attempts are graded, each question's difficulty and average marks will appear here."
            className="border-0 bg-paper-50"
          />
        </div>
      ) : (
        <ol className="mt-6 space-y-5">
          {rows.map((row, index) => {
            const difficulty = difficultyOf(row.correctRate);
            const ratePercent = Math.max(0, Math.min(100, row.correctRate * 100));
            return (
              <li key={row.questionId}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-xs text-paper-50">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-snug text-ink">Question {row.order + 1}</p>
                      <p className="mt-1 text-xs leading-none text-ink-faint">
                        {row.correct} of {row.attempts} fully correct · average{' '}
                        <span className="font-mono text-ink-soft">
                          {formatNumber(row.averageAwarded)} / {formatNumber(row.averageMax)}
                        </span>{' '}
                        marks
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={difficulty.tone}>{difficulty.label}</Badge>
                    <span className="w-14 text-right font-mono text-sm font-medium text-ink">
                      {formatPercent(ratePercent, 0)}
                    </span>
                  </div>
                </div>
                <div
                  className="mt-3 h-2 w-full overflow-hidden rounded-full bg-paper-200"
                  role="img"
                  aria-label={`Difficulty index ${formatPercent(ratePercent, 0)} for question ${row.order + 1}`}
                >
                  <span
                    className={cx('animate-bar-grow block h-full rounded-full', difficulty.bar)}
                    style={{ width: `${ratePercent}%`, animationDelay: `${Math.min(index, 8) * 50}ms` }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

function StudentRow({ row }: { row: StudentResultRowDto }) {
  const percent = Math.max(0, Math.min(100, row.percentage));
  return (
    <li className="grid grid-cols-1 gap-3 px-2 py-4 transition duration-200 ease-smooth hover:bg-paper-50 sm:grid-cols-[minmax(0,1.7fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,0.9fr)] sm:items-center sm:gap-4 sm:px-4">
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-moss-100 text-xs font-semibold text-moss-800"
        >
          {initialsOf(row.studentName)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-ink">{row.studentName}</p>
          <p className="mt-1 truncate text-xs leading-none text-ink-faint">
            Submitted {formatDateTime(row.submittedAt)}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 sm:block">
        <span className="text-xs text-ink-faint sm:hidden">Score</span>
        <span className="font-mono text-sm text-ink">
          {formatNumber(row.score)} / {formatNumber(row.maxScore)}
        </span>
      </div>

      <div className="flex items-center justify-between gap-3 sm:block">
        <span className="text-xs text-ink-faint sm:hidden">Percentage</span>
        <div className="flex items-center gap-3 sm:justify-start">
          <span className="w-14 text-right font-mono text-sm font-medium text-ink sm:text-left">
            {formatPercent(row.percentage)}
          </span>
          <span className="hidden h-2 w-20 overflow-hidden rounded-full bg-paper-200 md:block">
            <span
              className={cx('animate-bar-grow block h-full rounded-full', row.passed ? 'bg-moss-500' : 'bg-clay-500')}
              style={{ width: `${percent}%` }}
            />
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 sm:block">
        <span className="text-xs text-ink-faint sm:hidden">Outcome</span>
        <Badge tone={row.passed ? 'green' : 'red'}>{row.passed ? 'Passed' : 'Failed'}</Badge>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-ink-faint sm:block sm:text-right">
        <span className="sm:hidden">Graded</span>
        <span>{formatRelative(row.gradedAt)}</span>
      </div>
    </li>
  );
}

export default function ReportsPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedExamId = searchParams.get('examId') ?? '';

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);

  const examsQuery = useQuery({
    queryKey: ['exams'],
    queryFn: () => api<ExamDto[]>('/api/exams'),
  });

  const eligibleExams = useMemo(
    () =>
      [...(examsQuery.data ?? [])]
        .filter((exam) => exam.status !== 'DRAFT')
        .sort((a, b) => new Date(b.windowEnd).getTime() - new Date(a.windowEnd).getTime()),
    [examsQuery.data],
  );
  const eligibleKey = eligibleExams.map((exam) => exam.id).join(',');

  // Keep ?examId= in sync so report links are shareable and deep links from exams work.
  useEffect(() => {
    if (!examsQuery.isSuccess) {
      return;
    }
    if (eligibleExams.length === 0) {
      return;
    }
    if (!selectedExamId || !eligibleExams.some((exam) => exam.id === selectedExamId)) {
      const next = new URLSearchParams(searchParams);
      next.set('examId', eligibleExams[0]?.id ?? '');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligibleKey, selectedExamId, examsQuery.isSuccess]);

  const selectedExam = eligibleExams.find((exam) => exam.id === selectedExamId) ?? null;
  const range = useMemo(() => buildRange(fromDate, toDate), [fromDate, toDate]);
  const rangeError = fromDate !== '' && toDate !== '' && fromDate > toDate ? 'The start date must be on or before the end date.' : null;
  const rangeFrom = range.from;
  const rangeTo = range.to;
  const trimmedSearch = debouncedSearch.trim();
  const queriesEnabled = selectedExamId !== '' && rangeError === null;

  const summaryQuery = useQuery({
    queryKey: ['reports', selectedExamId, 'summary', rangeFrom ?? '', rangeTo ?? ''],
    queryFn: () => {
      const params = new URLSearchParams();
      if (rangeFrom) {
        params.set('from', rangeFrom);
      }
      if (rangeTo) {
        params.set('to', rangeTo);
      }
      const qs = params.toString();
      return api<ExamSummaryDto>(`/api/reports/exams/${selectedExamId}/summary${qs ? `?${qs}` : ''}`);
    },
    enabled: queriesEnabled,
    refetchInterval: POLL_MS,
    retry: (failureCount, error) => (isNotFound(error) ? false : failureCount < 1),
  });

  const questionsQuery = useQuery({
    queryKey: ['reports', selectedExamId, 'questions', rangeFrom ?? '', rangeTo ?? ''],
    queryFn: () => {
      const params = new URLSearchParams();
      if (rangeFrom) {
        params.set('from', rangeFrom);
      }
      if (rangeTo) {
        params.set('to', rangeTo);
      }
      const qs = params.toString();
      return api<QuestionAnalysisRowDto[]>(`/api/reports/exams/${selectedExamId}/questions${qs ? `?${qs}` : ''}`);
    },
    enabled: queriesEnabled,
    refetchInterval: POLL_MS,
    retry: (failureCount, error) => (isNotFound(error) ? false : failureCount < 1),
  });

  const studentsQuery = useQuery({
    queryKey: ['reports', selectedExamId, 'students', rangeFrom ?? '', rangeTo ?? '', status, trimmedSearch],
    queryFn: () => {
      const params = new URLSearchParams();
      if (rangeFrom) {
        params.set('from', rangeFrom);
      }
      if (rangeTo) {
        params.set('to', rangeTo);
      }
      if (status !== 'all') {
        params.set('status', status);
      }
      if (trimmedSearch) {
        params.set('search', trimmedSearch);
      }
      const qs = params.toString();
      return api<StudentResultRowDto[]>(`/api/reports/exams/${selectedExamId}/students${qs ? `?${qs}` : ''}`);
    },
    enabled: queriesEnabled,
    refetchInterval: POLL_MS,
    retry: (failureCount, error) => (isNotFound(error) ? false : failureCount < 1),
  });

  const summary = summaryQuery.data;
  const reportMissing = isNotFound(summaryQuery.error);
  const hasRange = fromDate !== '' || toDate !== '';
  const hasStudentFilter = status !== 'all' || trimmedSearch !== '';

  const refreshAll = () => {
    void summaryQuery.refetch();
    void questionsQuery.refetch();
    void studentsQuery.refetch();
  };

  const clearRange = () => {
    setFromDate('');
    setToDate('');
  };

  const clearStudentFilters = () => {
    setStatus('all');
    setSearch('');
  };

  const handleExport = async (format: ExportFormat) => {
    if (!selectedExamId || exporting) {
      return;
    }
    setExporting(format);
    try {
      const params = new URLSearchParams({ format });
      if (rangeFrom) {
        params.set('from', rangeFrom);
      }
      if (rangeTo) {
        params.set('to', rangeTo);
      }
      if (status !== 'all') {
        params.set('status', status);
      }
      if (trimmedSearch) {
        params.set('search', trimmedSearch);
      }
      const { blob, filename } = await apiDownload(
        `/api/reports/exams/${selectedExamId}/export?${params.toString()}`,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename ?? `exam-${selectedExamId}-report.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(
        format === 'xlsx' ? 'Excel marksheet downloaded' : 'PDF report downloaded',
        'It reflects the exam, date range and student filters currently selected.',
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 501) {
        toast.error('PDF export is switched off', error.message);
      } else {
        toast.error('Export failed', errorMessage(error));
      }
    } finally {
      setExporting(null);
    }
  };

  if (examsQuery.isLoading) {
    return (
      <>
        <PageHeader
          eyebrow="Reports"
          title="Results & analysis"
          description="Pass rates, per-question difficulty and a searchable marksheet for every published exam."
        />
        <SummarySkeleton />
      </>
    );
  }

  if (examsQuery.isError) {
    return (
      <>
        <PageHeader
          eyebrow="Reports"
          title="Results & analysis"
          description="Pass rates, per-question difficulty and a searchable marksheet for every published exam."
        />
        <div className="mt-8">
          <ErrorState message={errorMessage(examsQuery.error)} onRetry={() => void examsQuery.refetch()} />
        </div>
      </>
    );
  }

  if (eligibleExams.length === 0) {
    return (
      <>
        <PageHeader
          eyebrow="Reports"
          title="Results & analysis"
          description="Pass rates, per-question difficulty and a searchable marksheet for every published exam."
        />
        <div className="mt-8">
          <EmptyState
            icon={<ChartIcon />}
            title="No reports yet"
            description="Reports appear here as soon as an exam is published. Publish a draft, and results will flow in automatically as students submit their attempts."
            action={
              <Link
                to="/instructor/exams?new=1"
                className="inline-flex h-10 items-center justify-center rounded-[10px] bg-moss-700 px-4 text-sm font-medium text-paper-50 shadow-sm transition duration-200 ease-smooth hover:bg-moss-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500"
              >
                Go to exams
              </Link>
            }
          />
        </div>
      </>
    );
  }

  const graded = summary?.graded ?? 0;
  const reportReady = summary !== undefined && !reportMissing;
  const canExport = reportReady && graded > 0;
  const passRate = summary?.passRate ?? null;
  const ringTone = passRate === null ? 'gold' : passRate >= 50 ? 'moss' : 'clay';
  const attemptsLabel = summary
    ? `${summary.graded} graded attempt${summary.graded === 1 ? '' : 's'}`
    : '';
  const passRateLabel =
    passRate === null ? 'Pass rate: no graded attempts yet' : `Pass rate ${formatPercent(passRate, 0)}`;

  return (
    <>
      <PageHeader
        eyebrow="Reports"
        title="Results & analysis"
        description="Pass rates, per-question difficulty and a searchable marksheet. Numbers refresh on their own every ten seconds."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => void handleExport('xlsx')}
              loading={exporting === 'xlsx'}
              disabled={!canExport || exporting !== null}
            >
              {exporting === 'xlsx' ? null : <DownloadIcon width={16} height={16} />}
              Export XLSX
            </Button>
            <Button
              variant="secondary"
              onClick={() => void handleExport('pdf')}
              loading={exporting === 'pdf'}
              disabled={!canExport || exporting !== null}
            >
              {exporting === 'pdf' ? null : <DownloadIcon width={16} height={16} />}
              Export PDF
            </Button>
          </>
        }
      />

      {/* Selection and filters */}
      <Card className="mt-8 p-4">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.7fr)_minmax(0,0.7fr)_auto] lg:items-end">
          <Field
            label="Exam"
            htmlFor="report-exam"
            hint={
              selectedExam
                ? `${formatWindow(selectedExam.windowStart, selectedExam.windowEnd)} · pass at ${formatNumber(selectedExam.passPercentage)}%`
                : 'Choose a published or closed exam.'
            }
          >
            <select
              id="report-exam"
              className={fieldClass}
              value={selectedExamId}
              onChange={(event) => {
                const next = new URLSearchParams(searchParams);
                next.set('examId', event.target.value);
                setSearchParams(next, { replace: true });
              }}
            >
              {eligibleExams.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.title} ({exam.status === 'PUBLISHED' ? 'Published' : 'Closed'})
                </option>
              ))}
            </select>
          </Field>

          <Field label="Submitted from" htmlFor="report-from">
            <input
              id="report-from"
              type="date"
              className={fieldClass}
              value={fromDate}
              max={toDate || undefined}
              onChange={(event) => setFromDate(event.target.value)}
            />
          </Field>

          <Field label="Submitted to" htmlFor="report-to">
            <input
              id="report-to"
              type="date"
              className={fieldClass}
              value={toDate}
              min={fromDate || undefined}
              onChange={(event) => setToDate(event.target.value)}
            />
          </Field>

          <div className="flex flex-wrap items-center gap-2 lg:pb-1">
            {hasRange ? (
              <Button variant="ghost" onClick={clearRange}>
                <XIcon width={16} height={16} />
                Clear dates
              </Button>
            ) : null}
            <Button
              variant="secondary"
              onClick={refreshAll}
              loading={summaryQuery.isFetching || questionsQuery.isFetching || studentsQuery.isFetching}
              aria-label="Refresh report now"
            >
              {summaryQuery.isFetching ? null : <RefreshIcon width={16} height={16} />}
              Refresh
            </Button>
          </div>
        </div>

        {rangeError ? (
          <div className="mt-4">
            <Alert tone="error">{rangeError}</Alert>
          </div>
        ) : hasRange ? (
          <p className="mt-3 text-xs leading-relaxed text-ink-faint">
            Showing attempts submitted between {fromDate ? formatDateTime(range.from) : 'the beginning'} and{' '}
            {toDate ? formatDateTime(range.to) : 'now'}. Summary and question analysis follow this range.
          </p>
        ) : null}
      </Card>

      {reportMissing ? (
        <ReportPreparing
          onRefresh={refreshAll}
          refreshing={summaryQuery.isFetching || questionsQuery.isFetching || studentsQuery.isFetching}
        />
      ) : summaryQuery.isLoading ? (
        <SummarySkeleton />
      ) : summaryQuery.isError ? (
        <div className="mt-8">
          <ErrorState message={errorMessage(summaryQuery.error)} onRetry={refreshAll} />
        </div>
      ) : summary ? (
        <>
          {hasRange && summary.graded === 0 && !hasStudentFilter ? (
            <div className="mt-6">
              <Alert tone="info">
                No attempts were submitted in this date range. Widen or clear the dates to see the full exam.
              </Alert>
            </div>
          ) : null}

          {/* Bento summary */}
          <div className="mt-8 grid gap-4 lg:grid-cols-4">
            <Card className="animate-fade-up p-2 lg:row-span-2">
              <div className="flex h-full flex-col items-center justify-center rounded-2xl bg-paper-50 px-4 py-6 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">Pass rate</p>
                <div className="mt-4">
                  <ScoreRing
                    value={passRate ?? 0}
                    tone={ringTone}
                    label={passRateLabel}
                    size={176}
                    stroke={12}
                  >
                    <span className="font-display text-4xl leading-none tracking-tight text-ink">
                      {passRate === null ? '0%' : formatPercent(passRate, 0)}
                    </span>
                    <span className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                      of graded
                    </span>
                  </ScoreRing>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">
                  <span className="font-medium text-moss-700">{summary.passed} passed</span>
                  <span className="mx-2 text-ink-faint">·</span>
                  <span className="font-medium text-clay-700">{summary.failed} failed</span>
                </p>
                <p className="mt-1 text-xs text-ink-faint">
                  {attemptsLabel}
                  {hasRange ? ' in range' : ''}
                </p>
              </div>
            </Card>

            <StatCard
              label="Graded attempts"
              value={summary.graded}
              hint="Marked and published automatically"
              icon={<InboxIcon />}
              tone="moss"
              className="animate-fade-up [animation-delay:40ms]"
            />
            <StatCard
              label="Average score"
              value={formatPercent(summary.averagePercentage)}
              hint={hasRange ? 'Mean percentage in this date range' : 'Mean percentage across all attempts'}
              icon={<ChartIcon />}
              tone="gold"
              className="animate-fade-up [animation-delay:80ms]"
            />
            <StatCard
              label="Highest score"
              value={formatPercent(summary.highestPercentage)}
              hint="Best result in this selection"
              icon={<ArrowUpIcon />}
              tone="moss"
              className="animate-fade-up [animation-delay:120ms]"
            />
            <StatCard
              label="Passed"
              value={summary.passed}
              hint="At or above the pass mark"
              icon={<GraduationIcon />}
              tone="moss"
              className="animate-fade-up [animation-delay:160ms]"
            />
            <StatCard
              label="Failed"
              value={summary.failed}
              hint="Below the pass mark and still graded"
              icon={<AlertIcon />}
              tone="clay"
              className="animate-fade-up [animation-delay:200ms]"
            />
            <StatCard
              label="Lowest score"
              value={formatPercent(summary.lowestPercentage)}
              hint="Lowest result in this selection"
              icon={<ArrowDownIcon />}
              tone="neutral"
              className="animate-fade-up [animation-delay:240ms]"
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <QuestionAnalysisCard
              rows={questionsQuery.data ?? []}
              loading={questionsQuery.isLoading}
              error={questionsQuery.isError ? questionsQuery.error : null}
              onRetry={() => void questionsQuery.refetch()}
            />

            {/* Student ledger */}
            <Card className="animate-fade-up p-4 [animation-delay:120ms] lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl leading-snug text-ink">Student results</h2>
                  <p className="mt-1 text-pretty text-sm text-ink-soft">
                    Every graded attempt for this exam, newest filters applied on the server across the whole
                    cohort.
                  </p>
                </div>
                <Badge tone="neutral">
                  {studentsQuery.data ? `${studentsQuery.data.length} row${studentsQuery.data.length === 1 ? '' : 's'}` : '...'}
                </Badge>
              </div>

              <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative min-w-0 flex-1 lg:max-w-sm">
                  <SearchIcon
                    width={16}
                    height={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"
                  />
                  <input
                    type="search"
                    aria-label="Search students or attempts"
                    className={cx(fieldClass, 'pl-10')}
                    placeholder="Search by student name or attempt id"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="inline-flex items-center gap-1 rounded-xl border border-line bg-paper-50 p-1"
                    role="tablist"
                    aria-label="Filter students by outcome"
                  >
                    {(
                      [
                        ['all', 'All'],
                        ['pass', 'Passed'],
                        ['fail', 'Failed'],
                      ] as const
                    ).map(([value, label]) => {
                      const active = status === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setStatus(value)}
                          className={cx(
                            'h-8 rounded-[10px] px-3 text-[13px] font-medium transition duration-200 ease-smooth active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500',
                            active
                              ? 'bg-moss-700 text-paper-50 shadow-sm'
                              : 'text-ink-soft hover:bg-paper-100 hover:text-ink',
                          )}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  {hasStudentFilter ? (
                    <Button variant="ghost" size="sm" onClick={clearStudentFilters}>
                      <XIcon width={16} height={16} />
                      Clear
                    </Button>
                  ) : null}
                </div>
              </div>

              <div className="mt-4">
                {studentsQuery.isLoading ? (
                  <LoadingBlock label="Loading student results..." />
                ) : studentsQuery.isError ? (
                  <ErrorState
                    message={errorMessage(studentsQuery.error)}
                    onRetry={() => void studentsQuery.refetch()}
                  />
                ) : (studentsQuery.data ?? []).length === 0 ? (
                  hasStudentFilter ? (
                    <EmptyState
                      icon={<SearchIcon />}
                      title="No students match these filters"
                      description="Try a different name, attempt id or outcome, or clear the filters to see everyone."
                      className="border-0 bg-paper-50"
                      action={
                        <Button variant="secondary" onClick={clearStudentFilters}>
                          Clear student filters
                        </Button>
                      }
                    />
                  ) : (
                    <EmptyState
                      icon={<GraduationIcon />}
                      title="No graded attempts yet"
                      description="When a student submits this exam it is graded automatically, and their row appears here within a few seconds."
                      className="border-0 bg-paper-50"
                    />
                  )
                ) : (
                  <>
                    <div className="hidden grid-cols-[minmax(0,1.7fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,0.9fr)] gap-4 border-b border-line px-4 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint sm:grid">
                      <span>Student</span>
                      <span>Score</span>
                      <span>Percentage</span>
                      <span>Outcome</span>
                      <span className="text-right">Graded</span>
                    </div>
                    <ul className="divide-y divide-line">
                      {(studentsQuery.data ?? []).map((row) => (
                        <StudentRow key={row.attemptId} row={row} />
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </Card>
          </div>
        </>
      ) : null}
    </>
  );
}
