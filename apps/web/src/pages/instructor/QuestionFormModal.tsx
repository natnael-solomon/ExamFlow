import { useEffect, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { QuestionDto, QuestionInput, QuestionType } from '@exam/contracts';

const QUESTION_TYPES: QuestionType[] = ['MCQ_SINGLE', 'MCQ_MULTI', 'TRUE_FALSE', 'NUMERIC'];
import { CheckIcon, MinusIcon, PlusIcon, TrashIcon } from '../../components/icons';
import { useToast } from '../../components/toast';
import {
  Alert,
  Button,
  Field,
  IconButton,
  Modal,
  cx,
  fieldClass,
  textareaClass,
} from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { questionTypeLabel } from '../../lib/format';

interface OptionDraft {
  text: string;
  isCorrect: boolean;
}

interface FormErrors {
  body?: string;
  marks?: string;
  options?: string;
  numericAnswer?: string;
  tolerance?: string;
}

const TYPE_DESCRIPTIONS: Record<QuestionType, string> = {
  MCQ_SINGLE: 'One correct option',
  MCQ_MULTI: 'Partial credit',
  TRUE_FALSE: 'True or false',
  NUMERIC: 'With tolerance',
};

function emptyOptions(count = 4): OptionDraft[] {
  return Array.from({ length: count }, () => ({ text: '', isCorrect: false }));
}

function optionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

export function QuestionFormModal({
  open,
  question,
  onClose,
  onSaved,
}: {
  open: boolean;
  question: QuestionDto | null;
  onClose: () => void;
  onSaved: (question: QuestionDto) => void;
}) {
  const toast = useToast();
  const isEdit = question !== null;

  const [type, setType] = useState<QuestionType>('MCQ_SINGLE');
  const [body, setBody] = useState('');
  const [marks, setMarks] = useState('1');
  const [tags, setTags] = useState('');
  const [options, setOptions] = useState<OptionDraft[]>(emptyOptions());
  const [trueFalse, setTrueFalse] = useState(true);
  const [numericAnswer, setNumericAnswer] = useState('');
  const [tolerance, setTolerance] = useState('0');
  const [errors, setErrors] = useState<FormErrors>({});

  const mutation = useMutation({
    mutationFn: (input: QuestionInput) =>
      question
        ? api<QuestionDto>(`/api/questions/${question.id}`, { method: 'PUT', body: input })
        : api<QuestionDto>('/api/questions', { method: 'POST', body: input }),
    onSuccess: (saved) => {
      toast.success(
        isEdit ? 'Question updated' : 'Question added',
        isEdit
          ? `Version ${saved.version} is now in your bank. Published exams keep their older snapshot.`
          : 'It is ready to be added to an exam.',
      );
      onSaved(saved);
    },
  });

  const { reset: resetMutation } = mutation;

  // Re-initialise the form each time the modal opens.
  useEffect(() => {
    if (!open) {
      return;
    }
    resetMutation();
    setErrors({});
    if (question) {
      setType(question.type);
      setBody(question.body);
      setMarks(String(question.marks));
      setTags(question.tags.join(', '));
      if (question.type === 'NUMERIC') {
        setNumericAnswer(question.numericAnswer === null ? '' : String(question.numericAnswer));
        setTolerance(String(question.tolerance ?? 0));
        setOptions(emptyOptions());
        setTrueFalse(true);
      } else if (question.type === 'TRUE_FALSE') {
        const correct = question.options.find((option) => option.isCorrect);
        setTrueFalse((correct?.text ?? 'True').toLowerCase() === 'true');
        setOptions(emptyOptions());
        setNumericAnswer('');
        setTolerance('0');
      } else {
        setOptions(
          question.options.length >= 2
            ? question.options.map((option) => ({ text: option.text, isCorrect: option.isCorrect }))
            : emptyOptions(),
        );
        setTrueFalse(true);
        setNumericAnswer('');
        setTolerance('0');
      }
    } else {
      setType('MCQ_SINGLE');
      setBody('');
      setMarks('1');
      setTags('');
      setOptions(emptyOptions());
      setTrueFalse(true);
      setNumericAnswer('');
      setTolerance('0');
    }
  }, [open, question, resetMutation]);

  const changeType = (next: QuestionType) => {
    if (next === type) {
      return;
    }
    setErrors({});
    setType(next);
    const wasChoice = type === 'MCQ_SINGLE' || type === 'MCQ_MULTI';
    const isChoice = next === 'MCQ_SINGLE' || next === 'MCQ_MULTI';
    if (isChoice && !wasChoice) {
      setOptions(emptyOptions());
    } else if (next === 'MCQ_SINGLE') {
      setOptions((current) => {
        const firstCorrect = current.findIndex((option) => option.isCorrect);
        return current.map((option, index) => ({ ...option, isCorrect: index === firstCorrect }));
      });
    }
  };

  const setOptionText = (index: number, text: string) => {
    setOptions((current) => current.map((option, i) => (i === index ? { ...option, text } : option)));
  };

  const markCorrect = (index: number) => {
    setOptions((current) =>
      current.map((option, i) => ({
        ...option,
        isCorrect: type === 'MCQ_SINGLE' ? i === index : i === index ? !option.isCorrect : option.isCorrect,
      })),
    );
  };

  const addOption = () => {
    setOptions((current) => (current.length >= 8 ? current : [...current, { text: '', isCorrect: false }]));
  };

  const removeOption = (index: number) => {
    setOptions((current) => (current.length <= 2 ? current : current.filter((_, i) => i !== index)));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: FormErrors = {};

    const trimmedBody = body.trim();
    if (!trimmedBody) {
      nextErrors.body = 'Write the question text.';
    }

    const marksValue = Number(marks);
    if (!marks.trim() || !Number.isFinite(marksValue) || marksValue < 0.5) {
      nextErrors.marks = 'Marks must be at least 0.5.';
    }

    const cleanTags = [
      ...new Set(
        tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
      ),
    ];

    const input: QuestionInput = {
      type,
      body: trimmedBody,
      marks: Number.isFinite(marksValue) ? marksValue : 0,
      tags: cleanTags,
    };

    if (type === 'MCQ_SINGLE' || type === 'MCQ_MULTI') {
      const cleaned = options.map((option) => ({ text: option.text.trim(), isCorrect: option.isCorrect }));
      const correctCount = cleaned.filter((option) => option.isCorrect).length;
      if (cleaned.length < 2) {
        nextErrors.options = 'Add at least two options.';
      } else if (cleaned.some((option) => !option.text)) {
        nextErrors.options = 'Every option needs text. Remove the ones you do not need.';
      } else if (type === 'MCQ_SINGLE' && correctCount !== 1) {
        nextErrors.options = 'Mark exactly one option as correct.';
      } else if (type === 'MCQ_MULTI' && correctCount < 1) {
        nextErrors.options = 'Mark at least one option as correct.';
      }
      input.options = cleaned;
    } else if (type === 'TRUE_FALSE') {
      input.options = [
        { text: 'True', isCorrect: trueFalse },
        { text: 'False', isCorrect: !trueFalse },
      ];
    } else {
      const answerValue = numericAnswer.trim() === '' ? Number.NaN : Number(numericAnswer);
      if (!Number.isFinite(answerValue)) {
        nextErrors.numericAnswer = 'Enter the correct number.';
      }
      const toleranceValue = tolerance.trim() === '' ? 0 : Number(tolerance);
      if (!Number.isFinite(toleranceValue) || toleranceValue < 0) {
        nextErrors.tolerance = 'Tolerance must be zero or greater.';
      }
      input.numericAnswer = Number.isFinite(answerValue) ? answerValue : null;
      input.tolerance = Number.isFinite(toleranceValue) ? toleranceValue : 0;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    mutation.mutate(input);
  };

  const isChoiceType = type === 'MCQ_SINGLE' || type === 'MCQ_MULTI';

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Edit question' : 'New question'}
      description={
        isEdit
          ? `Saving bumps the question to version ${(question?.version ?? 0) + 1}. Published exams keep their frozen copy.`
          : 'Questions live in the bank and can be reused across any number of exams.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="question-form" loading={mutation.isPending}>
            {isEdit ? 'Save changes' : 'Add to bank'}
          </Button>
        </>
      }
    >
      <form id="question-form" className="space-y-4" onSubmit={handleSubmit} noValidate>
        {mutation.isError ? <Alert tone="error">{errorMessage(mutation.error)}</Alert> : null}

        {/* Question type */}
        <fieldset>
          <legend className="text-sm font-medium text-ink">Question type</legend>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Question type">
            {QUESTION_TYPES.map((value) => {
              const selected = type === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => changeType(value)}
                  className={cx(
                    'rounded-[10px] border px-3 py-2 text-left transition duration-200 ease-smooth active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-50',
                    selected
                      ? 'border-moss-500 bg-moss-50 text-moss-900 shadow-sm'
                      : 'border-line-strong bg-surface text-ink-soft hover:border-ink-faint hover:bg-paper-100',
                  )}
                >
                  <span className="block text-[13px] font-medium leading-snug">{questionTypeLabel(value)}</span>
                  <span
                    className={cx('mt-1 block text-[11px] leading-none', selected ? 'text-moss-700' : 'text-ink-faint')}
                  >
                    {TYPE_DESCRIPTIONS[value]}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <Field label="Question" htmlFor="question-body" required error={errors.body}>
          <textarea
            id="question-body"
            rows={3}
            className={textareaClass}
            placeholder="e.g. Which of the following are linear data structures?"
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Marks" htmlFor="question-marks" required error={errors.marks} hint="Awarded for a fully correct answer.">
            <input
              id="question-marks"
              type="number"
              min={0.5}
              step={0.5}
              className={fieldClass}
              value={marks}
              onChange={(event) => setMarks(event.target.value)}
            />
          </Field>
          <Field label="Tags" htmlFor="question-tags" hint="Comma separated, e.g. arrays, complexity">
            <input
              id="question-tags"
              type="text"
              className={fieldClass}
              placeholder="arrays, complexity"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
            />
          </Field>
        </div>

        {/* Answer key */}
        {isChoiceType ? (
          <fieldset>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <legend className="text-sm font-medium text-ink">
                  Options <span className="text-clay-700">*</span>
                </legend>
                <p className="mt-1 text-xs leading-relaxed text-ink-faint">
                  {type === 'MCQ_SINGLE'
                    ? 'Tick the single correct option.'
                    : 'Tick every correct option. Partial selections earn proportional credit; wrong picks score zero.'}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={addOption}
                disabled={options.length >= 8}
              >
                <PlusIcon width={16} height={16} />
                Add option
              </Button>
            </div>

            <div className="mt-3 space-y-2">
              {options.map((option, index) => {
                const letter = optionLetter(index);
                return (
                  <div key={index} className="flex items-center gap-2">
                    <button
                      type="button"
                      role={type === 'MCQ_SINGLE' ? 'radio' : 'checkbox'}
                      aria-checked={option.isCorrect}
                      aria-label={`Mark option ${letter} as correct`}
                      onClick={() => markCorrect(index)}
                      className={cx(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border transition duration-200 ease-smooth active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-50',
                        option.isCorrect
                          ? 'border-moss-600 bg-moss-600 text-paper-50 shadow-sm'
                          : 'border-line-strong bg-surface text-transparent hover:border-moss-500 hover:text-moss-200',
                      )}
                    >
                      {type === 'MCQ_SINGLE' ? (
                        <span
                          className={cx(
                            'flex h-4 w-4 items-center justify-center rounded-full border-2',
                            option.isCorrect ? 'border-paper-50 bg-paper-50' : 'border-line-strong',
                          )}
                        >
                          {option.isCorrect ? <span className="h-2 w-2 rounded-full bg-moss-700" /> : null}
                        </span>
                      ) : (
                        <CheckIcon width={16} height={16} strokeWidth={2.2} />
                      )}
                    </button>

                    <div className="relative flex-1">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-ink-faint"
                      >
                        {letter}
                      </span>
                      <input
                        type="text"
                        aria-label={`Option ${letter} text`}
                        className={cx(fieldClass, 'pl-8')}
                        placeholder={`Option ${letter}`}
                        value={option.text}
                        onChange={(event) => setOptionText(index, event.target.value)}
                      />
                    </div>

                    <IconButton
                      label={`Remove option ${letter}`}
                      variant="danger-ghost"
                      onClick={() => removeOption(index)}
                      disabled={options.length <= 2}
                    >
                      <TrashIcon width={16} height={16} />
                    </IconButton>
                  </div>
                );
              })}
            </div>

            {errors.options ? (
              <p className="mt-2 text-xs font-medium leading-relaxed text-clay-700" role="alert">
                {errors.options}
              </p>
            ) : null}
          </fieldset>
        ) : null}

        {type === 'TRUE_FALSE' ? (
          <fieldset>
            <legend className="text-sm font-medium text-ink">
              Correct answer <span className="text-clay-700">*</span>
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Correct answer">
              {(
                [
                  [true, 'True'],
                  [false, 'False'],
                ] as const
              ).map(([value, label]) => {
                const selected = trueFalse === value;
                return (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTrueFalse(value)}
                    className={cx(
                      'flex h-12 items-center justify-between rounded-[10px] border px-4 text-sm font-medium transition duration-200 ease-smooth active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-50',
                      selected
                        ? 'border-moss-500 bg-moss-50 text-moss-900 shadow-sm'
                        : 'border-line-strong bg-surface text-ink-soft hover:border-ink-faint hover:bg-paper-100',
                    )}
                  >
                    {label}
                    <span
                      className={cx(
                        'flex h-4 w-4 items-center justify-center rounded-full border-2',
                        selected ? 'border-moss-600' : 'border-line-strong',
                      )}
                    >
                      {selected ? <span className="h-2 w-2 rounded-full bg-moss-600" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        ) : null}

        {type === 'NUMERIC' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Correct answer" htmlFor="numeric-answer" required error={errors.numericAnswer}>
              <input
                id="numeric-answer"
                type="number"
                step="any"
                inputMode="decimal"
                className={fieldClass}
                placeholder="e.g. 42"
                value={numericAnswer}
                onChange={(event) => setNumericAnswer(event.target.value)}
              />
            </Field>
            <Field
              label="Accepted tolerance (Â±)"
              htmlFor="numeric-tolerance"
              error={errors.tolerance}
              hint="A response within Â± tolerance earns full marks. Use 0 for an exact match."
            >
              <input
                id="numeric-tolerance"
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                className={fieldClass}
                placeholder="0"
                value={tolerance}
                onChange={(event) => setTolerance(event.target.value)}
              />
            </Field>
          </div>
        ) : null}

        <p className="flex items-start gap-2 rounded-[10px] bg-paper-100 px-4 py-3 text-xs leading-relaxed text-ink-soft">
          <MinusIcon width={16} height={16} className="mt-0 shrink-0 text-ink-faint" />
          <span>
            No negative marking: a blank answer always scores zero, and a wrong selection never subtracts
            marks.
          </span>
        </p>
      </form>
    </Modal>
  );
}

