import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AnswerValue, AttemptDetailDto, ExamDto, ExamPaperQuestion, SaveAnswerAckDto, SubmitAckDto } from '@exam/contracts';
import {
  AlertIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ClockIcon,
  InfoIcon,
} from '../../components/icons';
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  ErrorState,
  LoadingBlock,
  Modal,
  cx,
} from '../../components/ui';

import { ApiError, api, errorMessage } from '../../lib/api';
import { formatCountdown, formatDateTime } from '../../lib/format';

type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

function sameAnswer(a: AnswerValue | undefined, b: AnswerValue | undefined): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((value, index) => value === b[index]);
  }
  return a === b;
}

function isAnswered(question: ExamPaperQuestion, value: AnswerValue | undefined): boolean {
  if (value === undefined || value === null) return false;
  if (question.type === 'MCQ_MULTI') return Array.isArray(value) && value.length > 0;
  if (question.type === 'NUMERIC') return typeof value === 'number' && Number.isFinite(value);
  return typeof value === 'string' && value.length > 0;
}

function parseNumericInput(raw: string): { value: number | null; invalid: boolean } {
  const trimmed = raw.trim();
  if (trimmed === '') return { value: null, invalid: false };
  // Accept plain decimal input; reject partial nonsense.
  if (!/^-?\d*(\.\d+)?$/.test(trimmed) || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
    return { value: null, invalid: true };
  }
  const number = Number(trimmed);
  if (!Number.isFinite(number)) return { value: null, invalid: true };
  return { value: number, invalid: false };
}

function inputForValue(value: AnswerValue | undefined): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function questionLabel(index: number): string {
  return `Question ${index + 1}`;
}

export default function ExamTakingPage() {
  const { attemptId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [index, setIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, AnswerValue | undefined>>({});
  const [numericInputs, setNumericInputs] = useState<Record<string, string>>({});
  const [saveStates, setSaveStates] = useState<Record<string, SaveState>>({});
  const [saveErrors, setSaveErrors] = useState<Record<string, string | null>>({});
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [autoSubmitStarted, setAutoSubmitStarted] = useState(false);

  const responsesRef = useRef(responses);
  const savedRef = useRef<Record<string, AnswerValue | undefined>>({});
  const seqRef = useRef<Record<string, number>>({});
  const dirtyRef = useRef<Record<string, boolean>>({});
  const timersRef = useRef<Record<string, number>>({});
  const inFlightRef = useRef<Record<string, Promise<boolean> | undefined>>({});
  const mountedRef = useRef(true);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    responsesRef.current = responses;
  }, [responses]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      for (const timer of Object.values(timersRef.current)) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const attemptQuery = useQuery({
    queryKey: ['attempt', attemptId],
    queryFn: () => api<AttemptDetailDto>(`/api/attempts/${attemptId}`),
    enabled: attemptId !== '',
    retry: (failureCount, error) => {
      if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return false;
      return failureCount < 1;
    },
  });

  const attempt = attemptQuery.data;

  const examQuery = useQuery({
    queryKey: ['exam', attempt?.examId],
    queryFn: () => api<ExamDto>(`/api/exams/${attempt?.examId ?? ''}`),
    enabled: Boolean(attempt?.examId),
    retry: false,
  });

  // Initialize local state from the server attempt once.
  useEffect(() => {
    if (!attempt) return;
    const nextResponses: Record<string, AnswerValue | undefined> = {};
    const nextInputs: Record<string, string> = {};
    const nextStates: Record<string, SaveState> = {};
    for (const answer of attempt.answers) {
      nextResponses[answer.questionId] = answer.response;
      nextInputs[answer.questionId] = typeof answer.response === 'number' ? String(answer.response) : '';
      nextStates[answer.questionId] = 'saved';
      seqRef.current[answer.questionId] = Math.max(seqRef.current[answer.questionId] ?? 0, answer.savedSeq);
      savedRef.current[answer.questionId] = answer.response;
    }
    for (const question of attempt.questions) {
      if (!(question.questionId in nextResponses)) {
        nextResponses[question.questionId] = null;
        nextStates[question.questionId] = 'idle';
        if (question.type === 'NUMERIC') nextInputs[question.questionId] = '';
      }
    }
    setResponses(nextResponses);
    setNumericInputs((current) => ({ ...nextInputs, ...current }));
    setSaveStates((current) => ({ ...nextStates, ...current }));
  }, [attempt]);

  useEffect(() => {
    if (attempt?.status === 'SUBMITTED') {
      navigate(`/student/results/${attempt.id}`, { replace: true });
    }
  }, [attempt, navigate]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const deadlineMs = attempt ? new Date(attempt.deadlineAt).getTime() : 0;
  const remainingSeconds = attempt ? Math.max(0, (deadlineMs - nowMs) / 1000) : 0;
  const urgent = remainingSeconds <= 60;
  const critical = remainingSeconds <= 10;

  const runSave = useCallback(
    async (questionId: string): Promise<boolean> => {
      if (inFlightRef.current[questionId]) {
        return inFlightRef.current[questionId] as Promise<boolean>;
      }
      if (!dirtyRef.current[questionId]) return true;

      const response = responsesRef.current[questionId] ?? null;
      if (sameAnswer(savedRef.current[questionId], response)) {
        dirtyRef.current[questionId] = false;
        if (mountedRef.current) {
          setSaveStates((current) => ({ ...current, [questionId]: 'saved' }));
        }
        return true;
      }

      const nextSeq = (seqRef.current[questionId] ?? 0) + 1;
      seqRef.current[questionId] = nextSeq;
      dirtyRef.current[questionId] = false;
      if (mountedRef.current) {
        setSaveStates((current) => ({ ...current, [questionId]: 'saving' }));
        setSaveErrors((current) => ({ ...current, [questionId]: null }));
      }

      const promise = (async () => {
        try {
          const ack = await api<SaveAnswerAckDto>(`/api/attempts/${attemptId}/answers/${questionId}`, {
            method: 'PUT',
            body: { response, savedSeq: nextSeq },
          });
          // Only mark saved if this ack matches the latest sequence we know.
          if ((seqRef.current[questionId] ?? 0) === ack.savedSeq) {
            savedRef.current[questionId] = response;
            if (!dirtyRef.current[questionId] && mountedRef.current) {
              setSaveStates((current) => ({ ...current, [questionId]: 'saved' }));
            }
          }
          return true;
        } catch (error) {
          // Mark dirty again so the next change/flush retries; keep the response.
          dirtyRef.current[questionId] = true;
          if (mountedRef.current) {
            setSaveStates((current) => ({ ...current, [questionId]: 'error' }));
            setSaveErrors((current) => ({ ...current, [questionId]: errorMessage(error) }));
          }
          return false;
        } finally {
          inFlightRef.current[questionId] = undefined;
        }
      })();

      inFlightRef.current[questionId] = promise;
      return promise;
    },
    [attemptId],
  );

  const queueSave = useCallback(
    (questionId: string, delayMs: number) => {
      const existing = timersRef.current[questionId];
      if (existing) window.clearTimeout(existing);
      if (delayMs <= 0) {
        void runSave(questionId);
        return;
      }
      timersRef.current[questionId] = window.setTimeout(() => {
        delete timersRef.current[questionId];
        void runSave(questionId);
      }, delayMs);
    },
    [runSave],
  );

  const flushAll = useCallback(async (): Promise<boolean> => {
    for (const timer of Object.values(timersRef.current)) {
      window.clearTimeout(timer);
    }
    timersRef.current = {};
    const ids = Object.keys(dirtyRef.current).filter((id) => dirtyRef.current[id]);
    if (ids.length === 0) return true;
    const results = await Promise.all(ids.map((id) => runSave(id)));
    return results.every(Boolean);
  }, [runSave]);

  const setAnswer = useCallback(
    (questionId: string, value: AnswerValue, saveDelayMs: number) => {
      setResponses((current) => ({ ...current, [questionId]: value }));
      responsesRef.current = { ...responsesRef.current, [questionId]: value };
      dirtyRef.current[questionId] = true;
      setSaveStates((current) => ({ ...current, [questionId]: 'dirty' }));
      queueSave(questionId, saveDelayMs);
    },
    [queueSave],
  );

  const handleSubmit = useCallback(
    async (autoSubmitted: boolean) => {
      if (submitting || autoSubmittedRef.current) return;
      if (autoSubmitted) autoSubmittedRef.current = true;
      setSubmitting(true);
      setSubmitError(null);
      const savedAll = await flushAll();
      // Even if a save failed, attempt submission. The server is authoritative and may
      // have already auto-submitted after the grace period.
      if (!savedAll && !autoSubmitted) {
        setSubmitError('Some answers could not be saved. Trying to submit anyway...');
      }
      try {
        await api<SubmitAckDto>(`/api/attempts/${attemptId}/submit`, {
          method: 'POST',
          body: { autoSubmitted },
        });
        void queryClient.invalidateQueries({ queryKey: ['attempt', attemptId] });
        void queryClient.invalidateQueries({ queryKey: ['attempts', 'mine'] });
        navigate(`/student/results/${attemptId}`, { replace: true });
      } catch (error) {
        if (autoSubmitted) {
          // Let the server-side sweeper or the next tick retry.
          autoSubmittedRef.current = false;
          setAutoSubmitStarted(false);
        }
        setSubmitError(errorMessage(error));
        setSubmitting(false);
      }
    },
    [attemptId, flushAll, navigate, queryClient, submitting],
  );

  // Auto-submit when the deadline passes.
  useEffect(() => {
    if (!attempt || attempt.status !== 'IN_PROGRESS') return;
    if (remainingSeconds > 0) return;
    if (autoSubmitStarted) return;
    setAutoSubmitStarted(true);
    setConfirmSubmit(false);
    void handleSubmit(true);
  }, [attempt, autoSubmitStarted, handleSubmit, remainingSeconds]);

  const questions = attempt?.questions ?? [];
  const current = questions[index];
  const answeredCount = useMemo(
    () => questions.filter((question) => isAnswered(question, responses[question.questionId])).length,
    [questions, responses],
  );
  const unansweredCount = questions.length - answeredCount;

  const goTo = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(questions.length - 1, nextIndex));
    setIndex(clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (attemptQuery.isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper-50 px-6">
        <LoadingBlock label="Loading your exam..." />
      </main>
    );
  }

  if (attemptQuery.isError || !attempt) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper-50 px-6 py-16">
        <div className="w-full max-w-lg">
          <ErrorState
            message={errorMessage(attemptQuery.error, 'This attempt could not be loaded.')}
            onRetry={() => void attemptQuery.refetch()}
          />
          <div className="mt-4 flex justify-center">
            <Button variant="secondary" onClick={() => navigate('/student')}>
              <ArrowLeftIcon width={16} height={16} />
              Back to exams
            </Button>
          </div>
        </div>
      </main>
    );
  }

  // Redirect effect handles submitted state; render a calm handoff.
  if (attempt.status === 'SUBMITTED' || !current) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper-50 px-6">
        <LoadingBlock label="Opening your result..." />
      </main>
    );
  }

  const currentResponse = responses[current.questionId];
  const currentSave = saveStates[current.questionId] ?? 'idle';
  const currentError = saveErrors[current.questionId];
  const currentNumeric = numericInputs[current.questionId] ?? inputForValue(currentResponse);
  const numericParsed = parseNumericInput(currentNumeric);

  return (
    <div className="min-h-screen bg-paper-50">
      <header className="sticky top-0 z-40 border-b border-line/80 bg-paper-50/92 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">Exam in progress</p>
            <h1 className="truncate font-display text-2xl leading-tight tracking-tight text-ink">
              {examQuery.data?.title ?? 'Your exam'}
            </h1>
            <p className="mt-1 text-xs text-ink-faint">
              Question {index + 1} of {questions.length} · {answeredCount} answered
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className={cx(
                'inline-flex items-center gap-2 rounded-full border px-4 py-2 font-mono text-sm',
                critical
                  ? 'border-clay-200 bg-clay-50 text-clay-700'
                  : urgent
                    ? 'border-gold-200 bg-gold-50 text-gold-700'
                    : 'border-line bg-surface text-ink',
              )}
              role="timer"
              aria-live={urgent ? 'assertive' : 'off'}
              aria-label={`Time remaining ${formatCountdown(remainingSeconds)}`}
            >
              <ClockIcon width={16} height={16} />
              <span className="min-w-12 text-center">{formatCountdown(remainingSeconds)}</span>
            </div>
            <Button variant="primary" onClick={() => setConfirmSubmit(true)} disabled={submitting || autoSubmitStarted}>
              Submit exam
            </Button>
          </div>
        </div>
        <div className="h-1 w-full bg-paper-200" aria-hidden="true">
          <span
            className="block h-full bg-moss-500 transition-[width] duration-300 ease-smooth"
            style={{ width: `${questions.length === 0 ? 0 : ((index + 1) / questions.length) * 100}%` }}
          />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:py-8">
        <section className="animate-fade-up rounded-[24px] border border-line bg-surface p-2 shadow-card">
          <div className="rounded-2xl bg-paper-50 p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-moss-600">
                  {questionLabel(index)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">
                    {current.marks} mark{current.marks === 1 ? '' : 's'}
                  </Badge>
                  <Badge tone="neutral">
                    {current.type === 'MCQ_SINGLE'
                      ? 'Single answer'
                      : current.type === 'MCQ_MULTI'
                        ? 'Select all that apply'
                        : current.type === 'TRUE_FALSE'
                          ? 'True or false'
                          : 'Numeric answer'}
                  </Badge>
                </div>
              </div>

              <div className="text-right text-xs" aria-live="polite">
                {currentSave === 'saving' ? (
                  <span className="inline-flex items-center gap-2 text-ink-faint">Saving...</span>
                ) : currentSave === 'saved' ? (
                  <span className="inline-flex items-center gap-2 text-moss-700">
                    <CheckIcon width={16} height={16} /> Saved
                  </span>
                ) : currentSave === 'dirty' ? (
                  <span className="inline-flex items-center gap-2 text-ink-faint">Unsaved changes</span>
                ) : currentSave === 'error' ? (
                  <span className="inline-flex items-center gap-2 text-clay-700">
                    <AlertIcon width={16} height={16} /> Save failed
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 text-ink-faint">Not answered yet</span>
                )}
              </div>
            </div>

            <h2 className="mt-6 text-pretty font-display text-3xl leading-snug text-ink">{current.body}</h2>

            {current.type === 'NUMERIC' ? (
              <div className="mt-8 max-w-sm">
                <label htmlFor="numeric-answer" className="block text-sm font-medium text-ink">
                  Your answer
                </label>
                <input
                  id="numeric-answer"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  className={cx(
                    'mt-2 h-12 w-full rounded-[10px] border bg-surface px-4 font-mono text-base text-ink transition duration-200 ease-smooth placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-moss-200',
                    numericParsed.invalid
                      ? 'border-clay-500 focus:border-clay-500'
                      : 'border-line-strong hover:border-ink-faint focus:border-moss-500',
                  )}
                  placeholder={current.tolerance ? `Number (accepted within +/- ${current.tolerance})` : 'Enter a number'}
                  value={currentNumeric}
                  onChange={(event) => {
                    const nextRaw = event.target.value;
                    setNumericInputs((state) => ({ ...state, [current.questionId]: nextRaw }));
                    const parsed = parseNumericInput(nextRaw);
                    if (parsed.invalid) {
                      // Do not save invalid intermediate text.
                      setSaveStates((state) => ({ ...state, [current.questionId]: 'dirty' }));
                      return;
                    }
                    setAnswer(current.questionId, parsed.value, 500);
                  }}
                  onBlur={() => {
                    if (!numericParsed.invalid) {
                      queueSave(current.questionId, 0);
                    }
                  }}
                />
                {numericParsed.invalid ? (
                  <p className="mt-2 text-xs font-medium leading-relaxed text-clay-700" role="alert">
                    Enter a valid number, for example 42 or 3.14.
                  </p>
                ) : (
                  <p className="mt-2 text-xs leading-relaxed text-ink-faint">
                    {current.tolerance ? `Answers within +/- ${current.tolerance} are accepted.` : 'Enter the exact value.'} Your answer saves automatically.
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-8 space-y-3" role={current.type === 'MCQ_MULTI' ? 'group' : 'radiogroup'} aria-label={current.body}>
                {current.options.map((option, optionIndex) => {
                  const selected =
                    current.type === 'MCQ_MULTI'
                      ? Array.isArray(currentResponse) && currentResponse.includes(option.id)
                      : currentResponse === option.id;
                  const letter = String.fromCharCode(65 + optionIndex);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role={current.type === 'MCQ_MULTI' ? 'checkbox' : 'radio'}
                      aria-checked={selected}
                      onClick={() => {
                        if (current.type === 'MCQ_MULTI') {
                          const currentList = Array.isArray(currentResponse) ? currentResponse : [];
                          const next = currentList.includes(option.id)
                            ? currentList.filter((id) => id !== option.id)
                            : [...currentList, option.id];
                          setAnswer(current.questionId, next, 0);
                        } else {
                          setAnswer(current.questionId, option.id, 0);
                        }
                      }}
                      className={cx(
                        'flex w-full items-start gap-4 rounded-xl border px-4 py-4 text-left transition duration-200 ease-smooth active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2',
                        selected
                          ? 'border-moss-500 bg-moss-50 shadow-sm'
                          : 'border-line bg-surface hover:border-line-strong hover:bg-paper-50',
                      )}
                    >
                      <span
                        className={cx(
                          'mt-1 flex h-5 w-5 shrink-0 items-center justify-center border transition duration-200 ease-spring',
                          current.type === 'MCQ_MULTI' ? 'rounded' : 'rounded-full',
                          selected ? 'border-moss-600 bg-moss-600 text-paper-50' : 'border-line-strong bg-surface text-transparent',
                        )}
                        aria-hidden="true"
                      >
                        {current.type === 'MCQ_MULTI' ? (
                          <CheckIcon width={12} height={12} strokeWidth={2.4} className={cx('transition duration-200 ease-spring', selected ? 'scale-100 opacity-100' : 'scale-50 opacity-0')} />
                        ) : (
                          <span className={cx('h-2 w-2 rounded-full bg-paper-50 transition duration-200 ease-spring', selected ? 'scale-100 opacity-100' : 'scale-0 opacity-0')} />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint">{letter}</span>
                        <span className={cx('mt-1 block text-[15px] leading-relaxed', selected ? 'font-medium text-moss-900' : 'text-ink')}>
                          {option.text}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {currentError ? (
              <div className="mt-4">
                <Alert
                  tone="error"
                  action={
                    <Button variant="secondary" size="sm" onClick={() => void runSave(current.questionId)}>
                      Retry save
                    </Button>
                  }
                >
                  {currentError}
                </Alert>
              </div>
            ) : null}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
              <Button variant="secondary" onClick={() => goTo(index - 1)} disabled={index === 0}>
                <ArrowLeftIcon width={16} height={16} />
                Previous
              </Button>
              <p className="text-xs text-ink-faint">Deadline {formatDateTime(attempt.deadlineAt)}</p>
              {index < questions.length - 1 ? (
                <Button onClick={() => goTo(index + 1)}>
                  Next
                  <ArrowRightIcon width={16} height={16} />
                </Button>
              ) : (
                <Button onClick={() => setConfirmSubmit(true)} disabled={submitting || autoSubmitStarted}>
                  Review and submit
                </Button>
              )}
            </div>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-[24px] border border-line bg-surface p-2 shadow-card">
            <div className="rounded-2xl bg-paper-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl leading-snug text-ink">Questions</h2>
                <Badge tone={unansweredCount === 0 ? 'green' : 'neutral'}>
                  {answeredCount}/{questions.length}
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink-faint">
                Jump to any question. Your place and answers are saved.
              </p>
              <div className="mt-4 grid grid-cols-5 gap-2">
                {questions.map((question, questionIndex) => {
                  const answered = isAnswered(question, responses[question.questionId]);
                  const active = questionIndex === index;
                  const state = saveStates[question.questionId];
                  return (
                    <button
                      key={question.questionId}
                      type="button"
                      onClick={() => goTo(questionIndex)}
                      aria-label={`Go to question ${questionIndex + 1}${answered ? ', answered' : ', not answered'}`}
                      aria-current={active ? 'step' : undefined}
                      className={cx(
                        'relative flex h-10 items-center justify-center rounded-[10px] border text-sm font-medium transition duration-200 ease-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500',
                        active
                          ? 'border-moss-700 bg-moss-700 text-paper-50 shadow-sm'
                          : answered
                            ? 'border-moss-200 bg-moss-50 text-moss-800 hover:bg-moss-100'
                            : 'border-line bg-surface text-ink-soft hover:bg-paper-100 hover:text-ink',
                      )}
                    >
                      {questionIndex + 1}
                      {state === 'error' ? (
                        <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-clay-600 ring-2 ring-paper-50" aria-hidden="true" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 space-y-2 border-t border-line pt-4 text-[11px] text-ink-faint">
                <p className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-moss-200 bg-moss-50" /> Answered</p>
                <p className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-line bg-surface" /> Not answered</p>
                <p className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-moss-700" /> Current</p>
              </div>
            </div>
          </div>

          <div className="rounded-[24px] border border-line bg-surface p-2 shadow-card">
            <div className="rounded-2xl bg-paper-50 p-4">
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-moss-600">
                <InfoIcon width={16} height={16} />
                Before you submit
              </p>
              <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-ink-soft">
                <li>Answers save automatically while you work.</li>
                <li>You can move between questions until you submit.</li>
                <li>When time runs out, the server submits your attempt.</li>
              </ul>
            </div>
          </div>
        </aside>
      </main>

      <ConfirmDialog
        open={confirmSubmit}
        title="Submit this exam?"
        confirmLabel={submitting ? 'Submitting...' : 'Submit exam'}
        cancelLabel="Keep working"
        loading={submitting}
        error={submitError}
        onCancel={() => {
          if (!submitting) {
            setConfirmSubmit(false);
            setSubmitError(null);
          }
        }}
        onConfirm={() => void handleSubmit(false)}
        message={
          <div className="space-y-3">
            <p>
              {unansweredCount === 0
                ? 'You have answered every question. You will not be able to change your answers after submitting.'
                : `You have ${unansweredCount} unanswered question${unansweredCount === 1 ? '' : 's'}. Unanswered questions score zero, but you can still submit now.`}
            </p>
            <p className="text-xs leading-relaxed text-ink-faint">
              Time remaining: {formatCountdown(remainingSeconds)}. Deadline {formatDateTime(attempt.deadlineAt)}.
            </p>
          </div>
        }
      />

      <Modal
        open={autoSubmitStarted}
        title="Time is up"
        description="Your exam is being submitted automatically."
        onClose={() => undefined}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-ink-soft">
            The deadline passed. We are saving any final answer and submitting your attempt now.
          </p>
          {submitError ? (
            <Alert
              tone="error"
              action={
                <Button size="sm" variant="secondary" onClick={() => void handleSubmit(true)}>
                  Retry
                </Button>
              }
            >
              {submitError}
            </Alert>
          ) : (
            <LoadingBlock label="Submitting your attempt..." />
          )}
        </div>
      </Modal>
    </div>
  );
}
