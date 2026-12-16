import type { ExamDto, QuestionDto } from '@exam/contracts';
import { Modal } from '../../components/ui';

export function ExamFormModal(props: {
  open: boolean;
  exam: ExamDto | null;
  questions: QuestionDto[];
  questionsLoading: boolean;
  questionsError: unknown;
  onRetryQuestions: () => void;
  onClose: () => void;
  onSaved: (exam: ExamDto) => void;
}) {
  return (
    <Modal
      open={props.open}
      title={props.exam ? 'Edit exam' : 'New exam'}
      onClose={props.onClose}
      size="md"
    >
      <p className="text-sm leading-relaxed text-ink-soft">
        The exam form will be connected in the next update.
      </p>
    </Modal>
  );
}
