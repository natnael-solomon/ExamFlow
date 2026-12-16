import type { QuestionDto } from '@exam/contracts';
import { Modal } from '../../components/ui';

export function QuestionFormModal(props: {
  open: boolean;
  question: QuestionDto | null;
  onClose: () => void;
  onSaved: (question: QuestionDto) => void;
}) {
  return (
    <Modal
      open={props.open}
      title={props.question ? 'Edit question' : 'New question'}
      onClose={props.onClose}
      size="md"
    >
      <p className="text-sm leading-relaxed text-ink-soft">
        The question form will be connected in the next update.
      </p>
    </Modal>
  );
}
