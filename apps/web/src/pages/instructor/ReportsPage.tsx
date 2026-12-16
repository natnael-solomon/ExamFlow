import { AppShell } from '../../components/AppShell';
import { Card, EmptyState } from '../../components/ui';

export default function ReportsPage() {
  return (
    <AppShell role="instructor">
      <Card>
        <EmptyState
          title="Reports"
          description="Exam reports will appear here once grading results are available."
        />
      </Card>
    </AppShell>
  );
}
