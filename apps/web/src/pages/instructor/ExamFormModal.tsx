import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  type ExamDto,
  type ExamInputPayload,
  type QuestionDto,
} from '@exam/contracts';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BookIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  XIcon,
} from '../../components/icons';
import { QuestionTypeBadge } from '../../components/ExamBits';
import { useToast } from '../../components/toast';
import {
  Alert,
  Button,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  Modal,
  Skeleton,
  cx,
  fieldClass,
  textareaClass,
} from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import {
  formatNumber,
  localInputFromDate,
  fromLocalInput,
  questionTypeLabel,
  toLocalInput,
} from '../../lib/format';

interface SelectedQuestion {
  questionId: string;
  marks: string;
}

interface FormErrors {
  title?: string;
  duration?: string;
  pass?: string;
  window?: string;
  questions?: string;
  marks?: string;
}

function defaultEnd(): string {
  const end = new Date();
  end.setDate(end.getDate() + 7);
  end.setMinutes(0, 0, 0);
  end.setHours(end.getHours() + 1);
  return localInputFromDate(end);
}

export function ExamFormModal({
  open,
  exam,
  questions,
  questionsLoading,
  questionsError,
  onRetryQuestions,
  onClose,
  onSaved,
}: {
  open: boolean;
  exam: ExamDto | null;
  questions: QuestionDto[];
  questionsLoading: boolean;
  questionsError: unknown;
  onRetryQuestions: () => void;
  onClose: () => void;
  onSaved: (exam: ExamDto) => void;
}) {
  const toast = useToast();
  const isEdit = exam !== null;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [passPercentage, setPassPercentage] = useState('50');
  const [windowStart, setWindowStart] = useState('');
  const [windowEnd, setWindowEnd] = useState('');
  const [selected, setSelected] = useState<SelectedQuestion[]>([]);
  const [bankSearch, setBankSearch] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});

  const mutation = useMutation({
    mutationFn: (payload: ExamInputPayload) =>
      exam
        ? api<ExamDto>(`/api/exams/${exam.id}`, { method: 'PATCH', body: payload })
        : api<ExamDto>('/api/exams', { method: 'POST', body: payload }),
    onSuccess: (saved) => {
      toast.success(
        isEdit ? 'Draft saved' : 'Draft created',
        isEdit
          ? 'Your changes are saved. Publish when the paper is ready.'
          : 'Add it to the calendar whenever you are ready  -  students only see it once published.',
      );
      onSaved(saved);
    },
  });

  const { reset: resetMutation } = mutation;

  useEffect(() => {
    if (!open) {
      return;
    }
    resetMutation();
    setErrors({});
    setBankSearch('');
    if (exam) {
      setTitle(exam.title);
      setDescription(exam.description ?? '');
      setDurationMinutes(String(exam.durationMinutes));
      setPassPercentage(String(exam.passPercentage));
      setWindowStart(toLocalInput(exam.windowStart));
      setWindowEnd(toLocalInput(exam.windowEnd));
      setSelected(
        [...exam.questions]
          .sort((a, b) => a.order - b.order)
          .map((item) => ({ questionId: item.questionId, marks: String(item.marks) })),
      );
    } else {
      setTitle('');
      setDescription('');
      setDurationMinutes('60');
      setPassPercentage('50');
      setWindowStart('');
      setWindowEnd(defaultEnd());
      setSelected([]);
    }
  }, [open, exam, resetMutation]);

  const bankById = useMemo(() => new Map(questions.map((question) => [question.id, question])), [questions]);
  const selectedIds = useMemo(() => new Set(selected.map((item) => item.questionId)), [selected]);

  const filteredBank = useMemo(() => {
    const needle = bankSearch.trim().toLowerCase();
    if (!needle) {
      return questions;
    }
    return questions.filter(
      (question) =>
        question.body.toLowerCase().includes(needle) ||
        questionTypeLabel(question.type).toLowerCase().includes(needle) ||
        question.tags.some((tag) => tag.toLowerCase().includes(needle)),
    );
  }, [questions, bankSearch]);

  const totalMarks = selected.reduce((sum, item) => {
    const value = Number(item.marks);
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);

  const addQuestion = (question: QuestionDto) => {
    setSelected((current) =>
      current.some((item) => item.questionId === question.id)
        ? current
        : [...current, { questionId: question.id, marks: String(question.marks) }],
    );
    setErrors((current) => ({ ...current, questions: undefined }));
  };

  const removeQuestion = (questionId: string) => {
    setSelected((current) => current.filter((item) => item.questionId !== questionId));
  };

  const setMarks = (questionId: string, marks: string) => {
    setSelected((current) => current.map((item) => (item.questionId === questionId ? { ...item, marks } : item)));
  };

  const moveQuestion = (index: number, direction: -1 | 1) => {
    setSelected((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) {
        return current;
      }
      const next = [...current];
      const [item] = next.splice(index, 1);
      if (item) {
        next.splice(target, 0, item);
      }
      return next;
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      nextErrors.title = 'Give the exam a title.';
    }

    const durationValue = Number(durationMinutes);
    if (!Number.isInteger(durationValue) || durationValue < 1) {
      nextErrors.duration = 'Enter a whole number of minutes (at least 1).';
    }

    const passValue = Number(passPercentage);
    if (!passPercentage.trim() || !Number.isFinite(passValue) || passValue < 0 || passValue > 100) {
      nextErrors.pass = 'Pass mark must be between 0 and 100.';
    }

    const endIso = fromLocalInput(windowEnd);
    const startIso = fromLocalInput(windowStart);
    if (!endIso) {
      nextErrors.window = 'Set the date and time the exam window closes.';
    } else if (windowStart && !startIso) {
      nextErrors.window = 'The opening date and time is not valid.';
    } else if (startIso && endIso && new Date(startIso).getTime() >= new Date(endIso).getTime()) {
      nextErrors.window = 'The window must open before it closes.';
    } else if (endIso && new Date(endIso).getTime() <= Date.now()) {
      nextErrors.window = 'The closing time must be in the future.';
    }

    if (selected.length === 0) {
      nextErrors.questions = 'Add at least one question from the bank.';
    }
    const badMarks = selected.find((item) => {
      const value = Number(item.marks);
      return !item.marks.trim() || !Number.isFinite(value) || value < 0.5;
    });
    if (badMarks) {
      nextErrors.marks = 'Every question needs marks of at least 0.5.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !endIso) {
      return;
    }

    mutation.mutate({
      title: trimmedTitle,
      description: description.trim() ? description.trim() : null,
      durationMinutes: durationValue,
      passPercentage: passValue,
      windowStart: startIso,
      windowEnd: endIso,
      questions: selected.map((item, index) => ({
        questionId: item.questionId,
        marks: Number(item.marks),
        order: index,
      })),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={isEdit ? 'Edit draft exam' : 'New exam'}
      description={
        isEdit
          ? 'Draft exams can still change. Publishing freezes the paper and notifies every student.'
          : 'Compose a paper from your question bank, set the clock and pass mark, then save it as a draft.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="exam-form" loading={mutation.isPending}>
            {isEdit ? 'Save draft' : 'Create draft'}
          </Button>
        </>
      }
    >
      <form id="exam-form" className="space-y-6" onSubmit={handleSubmit} noValidate>
        {mutation.isError ? <Alert tone="error">{errorMessage(mutation.error)}</Alert> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" htmlFor="exam-title" required error={errors.title} className="sm:col-span-2">
            <input
              id="exam-title"
              type="text"
              className={fieldClass}
              placeholder="e.g. Data Structures  -  Midterm"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>

          <Field
            label="Description"
            htmlFor="exam-description"
            hint="Optional. Shown to students before they start."
            className="sm:col-span-2"
          >
            <textarea
              id="exam-description"
              rows={2}
              className={textareaClass}
              placeholder="Covers weeks 1-6: arrays, lists, stacks, queues, trees and complexity."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </Field>

          <Field
            label="Duration (minutes)"
            htmlFor="exam-duration"
            required
            error={errors.duration}
            hint="Students get this long, or until the window closes  -  whichever comes first."
          >
            <input
              id="exam-duration"
              type="number"
              min={1}
              step={1}
              className={fieldClass}
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(event.target.value)}
            />
          </Field>

          <Field
            label="Pass mark (%)"
            htmlFor="exam-pass"
            required
            error={errors.pass}
            hint="A student passes at or above this percentage of the total marks."
          >
            <input
              id="exam-pass"
              type="number"
              min={0}
              max={100}
              step={1}
              className={fieldClass}
              value={passPercentage}
              onChange={(event) => setPassPercentage(event.target.value)}
            />
          </Field>

          <Field
            label="Window opens"
            htmlFor="exam-window-start"
            hint="Leave blank to open from the moment it is published."
          >
            <input
              id="exam-window-start"
              type="datetime-local"
              className={fieldClass}
              value={windowStart}
              onChange={(event) => setWindowStart(event.target.value)}
            />
          </Field>

          <Field label="Window closes" htmlFor="exam-window-end" required error={errors.window}>
            <input
              id="exam-window-end"
              type="datetime-local"
              className={fieldClass}
              value={windowEnd}
              onChange={(event) => setWindowEnd(event.target.value)}
            />
          </Field>
        </div>

        {/* Paper builder */}
        <div>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-sm font-medium text-ink">
                Paper <span className="text-clay-700">*</span>
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-faint">
                Add questions from the bank and arrange them in the order students will see them.
              </p>
            </div>
            <p className="text-xs text-ink-soft" role="status">
              <span className="font-mono font-medium text-ink">{selected.length}</span> question
              {selected.length === 1 ? '' : 's'} ·{' '}
              <span className="font-mono font-medium text-ink">{formatNumber(totalMarks)}</span> marks
            </p>
          </div>

          {errors.questions || errors.marks ? (
            <p className="mt-2 text-xs font-medium leading-relaxed text-clay-700" role="alert">
              {errors.questions ?? errors.marks}
            </p>
          ) : null}

          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            {/* Bank column */}
            <div className="flex min-h-0 flex-col rounded-2xl border border-line bg-surface p-2">
              <div className="flex items-center justify-between gap-2 px-2 py-2">
                <p className="text-[13px] font-medium text-ink">Question bank</p>
                <span className="font-mono text-[11px] text-ink-faint">{questions.length} available</span>
              </div>
              <div className="px-2 pb-2">
                <div className="relative">
                  <SearchIcon
                    width={16}
                    height={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"
                  />
                  <input
                    type="search"
                    aria-label="Search the question bank"
                    className={cx(fieldClass, 'pl-10')}
                    placeholder="Search by text, type or tag..."
                    value={bankSearch}
                    onChange={(event) => setBankSearch(event.target.value)}
                  />
                </div>
              </div>

              <div className="max-h-80 min-h-40 flex-1 overflow-y-auto px-2 pb-2">
                {questionsLoading ? (
                  <div className="space-y-2 px-2 py-2" aria-hidden="true">
                    {[0, 1, 2, 3].map((row) => (
                      <div key={row} className="flex items-center gap-3 rounded-[10px] border border-line p-3">
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-1/2" />
                          <Skeleton className="h-3 w-3/4" />
                        </div>
                        <Skeleton className="h-8 w-8" />
                      </div>
                    ))}
                  </div>
                ) : questionsError ? (
                  <div className="px-2 py-2">
                    <ErrorState message={errorMessage(questionsError)} onRetry={onRetryQuestions} />
                  </div>
                ) : questions.length === 0 ? (
                  <EmptyState
                    icon={<BookIcon />}
                    title="No questions yet"
                    description="Add questions to the bank first, then come back to build the paper."
                    className="border-0 bg-transparent px-4 py-8"
                  />
                ) : filteredBank.length === 0 ? (
                  <p className="px-2 py-8 text-center text-sm text-ink-soft">
                    No bank questions match “{bankSearch.trim()}”.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {filteredBank.map((question) => {
                      const added = selectedIds.has(question.id);
                      return (
                        <li
                          key={question.id}
                          className={cx(
                            'flex items-start gap-3 rounded-[10px] border px-3 py-2 transition duration-200 ease-smooth',
                            added ? 'border-moss-200 bg-moss-50' : 'border-line bg-paper-50 hover:border-line-strong',
                          )}
                        >
                          <div className="min-w-0 flex-1 py-1">
                            <p className="line-clamp-2 text-[13px] font-medium leading-snug text-ink">
                              {question.body}
                            </p>
                            <p className="mt-1 text-[11px] text-ink-faint">
                              {questionTypeLabel(question.type)} · {formatNumber(question.marks)} mark
                              {question.marks === 1 ? '' : 's'}
                            </p>
                          </div>
                          <IconButton
                            label={added ? 'Already in the paper' : `Add “${question.body.slice(0, 40)}” to the paper`}
                            variant={added ? 'ghost' : 'secondary'}
                            onClick={() => addQuestion(question)}
                            disabled={added}
                            className={added ? 'mt-1 text-moss-700' : 'mt-1'}
                          >
                            {added ? <XIcon width={16} height={16} /> : <PlusIcon width={16} height={16} />}
                          </IconButton>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            {/* Selected column */}
            <div className="flex min-h-0 flex-col rounded-2xl border border-line bg-surface p-2">
              <div className="flex items-center justify-between gap-2 px-2 py-2">
                <p className="text-[13px] font-medium text-ink">In this paper</p>
                <span className="font-mono text-[11px] text-ink-faint">in order</span>
              </div>

              <div className="max-h-80 min-h-40 flex-1 overflow-y-auto px-2 pb-2">
                {selected.length === 0 ? (
                  <div className="flex h-full min-h-40 flex-col items-center justify-center px-4 py-8 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-paper-200 text-ink-soft">
                      <BookIcon />
                    </span>
                    <p className="mt-3 font-display text-xl text-ink">The paper is empty</p>
                    <p className="mt-1 max-w-xs text-pretty text-xs leading-relaxed text-ink-faint">
                      Add questions from the bank on the left. You can reorder them and adjust marks here.
                    </p>
                  </div>
                ) : (
                  <ol className="space-y-2">
                    {selected.map((item, index) => {
                      const question = bankById.get(item.questionId);
                      return (
                        <li
                          key={item.questionId}
                          className="rounded-[10px] border border-line bg-paper-50 px-3 py-3"
                        >
                          <div className="flex items-start gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-xs text-paper-50">
                              {index + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="line-clamp-2 text-[13px] font-medium leading-snug text-ink">
                                {question?.body ?? 'Question snapshot kept with the exam'}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                {question ? <QuestionTypeBadge type={question.type} /> : null}
                                <label className="inline-flex items-center gap-2 text-[11px] text-ink-faint">
                                  <span>Marks</span>
                                  <input
                                    type="number"
                                    min={0.5}
                                    step={0.5}
                                    aria-label={`Marks for question ${index + 1}`}
                                    className="h-8 w-20 rounded-[10px] border border-line-strong bg-surface px-2 font-mono text-xs text-ink transition duration-200 ease-smooth focus:border-moss-500 focus:outline-none focus:ring-2 focus:ring-moss-200"
                                    value={item.marks}
                                    onChange={(event) => setMarks(item.questionId, event.target.value)}
                                  />
                                </label>
                              </div>
                            </div>
                            <div className="flex shrink-0 flex-col gap-1">
                              <IconButton
                                label={`Move question ${index + 1} up`}
                                variant="ghost"
                                onClick={() => moveQuestion(index, -1)}
                                disabled={index === 0}
                                className="h-8 w-8"
                              >
                                <ArrowUpIcon width={16} height={16} />
                              </IconButton>
                              <IconButton
                                label={`Move question ${index + 1} down`}
                                variant="ghost"
                                onClick={() => moveQuestion(index, 1)}
                                disabled={index === selected.length - 1}
                                className="h-8 w-8"
                              >
                                <ArrowDownIcon width={16} height={16} />
                              </IconButton>
                              <IconButton
                                label={`Remove question ${index + 1} from the paper`}
                                variant="danger-ghost"
                                onClick={() => removeQuestion(item.questionId)}
                                className="h-8 w-8"
                              >
                                <TrashIcon width={16} height={16} />
                              </IconButton>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
