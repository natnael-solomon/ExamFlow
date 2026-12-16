import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QuestionDto, QuestionType } from '@exam/contracts';

const QUESTION_TYPES: QuestionType[] = ['MCQ_SINGLE', 'MCQ_MULTI', 'TRUE_FALSE', 'NUMERIC'];
import { BookIcon, CheckIcon, PencilIcon, PlusIcon, SearchIcon, TrashIcon, XIcon } from '../../components/icons';
import { QuestionTypeBadge } from '../../components/ExamBits';
import { useToast } from '../../components/toast';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  SkeletonList,
  cx,
  fieldClass,
} from '../../components/ui';
import { api, errorMessage } from '../../lib/api';
import { formatNumber, questionTypeLabel } from '../../lib/format';
import { useDebouncedValue } from '../../lib/hooks';
import { QuestionFormModal } from './QuestionFormModal';

function AnswerKeyPreview({ question }: { question: QuestionDto }) {
  if (question.type === 'NUMERIC') {
    const tolerance = question.tolerance ?? 0;
    return (
      <p className="mt-2 text-xs leading-relaxed text-ink-soft">
        Answer:{' '}
        <span className="font-mono font-medium text-ink">{formatNumber(question.numericAnswer)}</span>
        {tolerance > 0 ? (
          <>
            {' '}
            · accepted within <span className="font-mono">± {formatNumber(tolerance)}</span>
          </>
        ) : (
          ' · exact match'
        )}
      </p>
    );
  }

  return (
    <ul className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2">
      {question.options.map((option, index) => (
        <li
          key={option.id}
          className={cx(
            'flex items-start gap-2 text-xs leading-relaxed',
            option.isCorrect ? 'font-medium text-moss-700' : 'text-ink-faint',
          )}
        >
          <span
            className={cx(
              'mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded',
              option.isCorrect ? 'bg-moss-600 text-paper-50' : 'bg-paper-200 text-ink-faint',
            )}
            aria-hidden="true"
          >
            {option.isCorrect ? (
              <CheckIcon width={12} height={12} strokeWidth={2.4} />
            ) : (
              <span className="font-mono text-[10px] leading-none">
                {String.fromCharCode(65 + index)}
              </span>
            )}
          </span>
          <span className="min-w-0 break-words">{option.text}</span>
        </li>
      ))}
    </ul>
  );
}

function QuestionRow({
  question,
  onEdit,
  onDelete,
}: {
  question: QuestionDto;
  onEdit: (question: QuestionDto) => void;
  onDelete: (question: QuestionDto) => void;
}) {
  return (
    <li className="px-4 py-4 transition duration-200 ease-smooth hover:bg-paper-50 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <QuestionTypeBadge type={question.type} />
            <span className="inline-flex items-center rounded-full bg-paper-100 px-3 py-1 text-xs font-medium leading-none text-ink-soft ring-1 ring-inset ring-line">
              {formatNumber(question.marks)} mark{question.marks === 1 ? '' : 's'}
            </span>
            <span className="inline-flex items-center rounded-full bg-paper-100 px-3 py-1 font-mono text-[11px] leading-none text-ink-faint ring-1 ring-inset ring-line">
              v{question.version}
            </span>
            {question.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-full px-2 py-1 text-[11px] leading-none text-moss-700 ring-1 ring-inset ring-moss-200"
              >
                #{tag}
              </span>
            ))}
          </div>

          <p className="mt-3 text-pretty text-[15px] font-medium leading-relaxed text-ink">{question.body}</p>
          <AnswerKeyPreview question={question} />
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:flex-col">
          <IconButton label="Edit question" variant="secondary" onClick={() => onEdit(question)}>
            <PencilIcon width={16} height={16} />
          </IconButton>
          <IconButton label="Delete question" variant="danger-ghost" onClick={() => onDelete(question)}>
            <TrashIcon width={16} height={16} />
          </IconButton>
        </div>
      </div>
    </li>
  );
}

export default function QuestionBankPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [typeFilter, setTypeFilter] = useState<'ALL' | QuestionType>('ALL');
  const [tagFilter, setTagFilter] = useState('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<QuestionDto | null>(null);
  const [deleting, setDeleting] = useState<QuestionDto | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Support deep links such as /instructor/questions?new=1 from the overview page.
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditing(null);
      setFormOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const allQuery = useQuery({
    queryKey: ['questions'],
    queryFn: () => api<QuestionDto[]>('/api/questions'),
  });

  const filtersActive = debouncedSearch.trim() !== '' || typeFilter !== 'ALL' || tagFilter !== 'ALL';

  const filteredQuery = useQuery({
    queryKey: ['questions', 'list', debouncedSearch.trim(), typeFilter, tagFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (debouncedSearch.trim()) {
        params.set('search', debouncedSearch.trim());
      }
      if (typeFilter !== 'ALL') {
        params.set('type', typeFilter);
      }
      if (tagFilter !== 'ALL') {
        params.set('tag', tagFilter);
      }
      const qs = params.toString();
      return api<QuestionDto[]>(`/api/questions${qs ? `?${qs}` : ''}`);
    },
    enabled: filtersActive,
  });

  const activeQuery = filtersActive ? filteredQuery : allQuery;
  const questions = activeQuery.data ?? [];
  const allQuestions = allQuery.data ?? [];

  const tags = useMemo(
    () => [...new Set(allQuestions.flatMap((question) => question.tags))].sort((a, b) => a.localeCompare(b)),
    [allQuestions],
  );

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('ALL');
    setTagFilter('ALL');
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api<void>(`/api/questions/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Question deleted', 'It was removed from the bank. Published exams keep their frozen copy.');
      setDeleting(null);
      setDeleteError(null);
      void queryClient.invalidateQueries({ queryKey: ['questions'] });
    },
    onError: (error) => setDeleteError(errorMessage(error)),
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (question: QuestionDto) => {
    setEditing(question);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const handleSaved = () => {
    closeForm();
    void queryClient.invalidateQueries({ queryKey: ['questions'] });
  };

  const openDelete = (question: QuestionDto) => {
    setDeleteError(null);
    setDeleting(question);
  };

  return (
    <>
      <PageHeader
        eyebrow="Question bank"
        title="Questions"
        description="Write once, reuse across exams. Every edit bumps the version, and published exams keep the snapshot they were published with."
        actions={
          <Button onClick={openCreate}>
            <PlusIcon width={16} height={16} />
            New question
          </Button>
        }
      />

      <Card className="mt-8 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <SearchIcon
              width={16}
              height={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"
            />
            <input
              type="search"
              aria-label="Search questions"
              className={cx(fieldClass, 'pl-10')}
              placeholder="Search question text..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              aria-label="Filter by type"
              className={cx(fieldClass, 'sm:w-48')}
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as 'ALL' | QuestionType)}
            >
              <option value="ALL">All types</option>
              {QUESTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {questionTypeLabel(type)}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by tag"
              className={cx(fieldClass, 'sm:w-44')}
              value={tagFilter}
              onChange={(event) => setTagFilter(event.target.value)}
            >
              <option value="ALL">All tags</option>
              {tags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>

            {filtersActive ? (
              <Button variant="ghost" onClick={clearFilters} className="shrink-0">
                <XIcon width={16} height={16} />
                Clear
              </Button>
            ) : null}
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-ink-faint" role="status">
          {activeQuery.isLoading || activeQuery.isFetching
            ? 'Updating results...'
            : filtersActive
              ? `${questions.length} of ${allQuestions.length} question${allQuestions.length === 1 ? '' : 's'} match your filters.`
              : `${allQuestions.length} question${allQuestions.length === 1 ? '' : 's'} in the bank.`}
        </p>
      </Card>

      <div className="mt-4">
        {activeQuery.isLoading ? (
          <SkeletonList rows={4} />
        ) : activeQuery.isError ? (
          <ErrorState message={errorMessage(activeQuery.error)} onRetry={() => void activeQuery.refetch()} />
        ) : questions.length === 0 ? (
          filtersActive ? (
            <EmptyState
              icon={<SearchIcon />}
              title="No questions match these filters"
              description="Try a different search, question type or tag  -  or clear the filters to see the whole bank."
              action={
                <Button variant="secondary" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<BookIcon />}
              title="Your question bank is empty"
              description="Start with one objective question. You can mix single answer, multiple answers with partial credit, true/false and numeric questions."
              action={
                <Button onClick={openCreate}>
                  <PlusIcon width={16} height={16} />
                  Add your first question
                </Button>
              }
            />
          )
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-line">
              {questions.map((question) => (
                <QuestionRow key={question.id} question={question} onEdit={openEdit} onDelete={openDelete} />
              ))}
            </ul>
          </Card>
        )}
      </div>

      <QuestionFormModal open={formOpen} question={editing} onClose={closeForm} onSaved={handleSaved} />

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this question?"
        tone="danger"
        confirmLabel="Delete question"
        loading={deleteMutation.isPending}
        error={deleteError}
        onCancel={() => {
          if (!deleteMutation.isPending) {
            setDeleting(null);
            setDeleteError(null);
          }
        }}
        onConfirm={() => {
          if (deleting) {
            deleteMutation.mutate(deleting.id);
          }
        }}
        message={
          deleting ? (
            <div className="space-y-3">
              <p className="rounded-[10px] border border-line bg-surface px-4 py-3 text-[15px] font-medium leading-relaxed text-ink">
                {deleting.body.length > 160 ? `${deleting.body.slice(0, 160)}...` : deleting.body}
              </p>
              <p>
                It will be removed from the question bank and can no longer be added to new exams. Exams
                that already include it keep their frozen copy, so papers and results are unaffected.
              </p>
            </div>
          ) : null
        }
      />
    </>
  );
}
