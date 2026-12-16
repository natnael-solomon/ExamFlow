import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireRole } from './components/RouteGuards';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import InstructorOverviewPage from './pages/instructor/InstructorOverviewPage';
import QuestionBankPage from './pages/instructor/QuestionBankPage';
import ExamsPage from './pages/instructor/ExamsPage';
import ExamDetailPage from './pages/instructor/ExamDetailPage';
import ReportsPage from './pages/instructor/ReportsPage';
import StudentExamsPage from './pages/student/StudentExamsPage';
import ExamTakingPage from './pages/student/ExamTakingPage';
import ExamResultPage from './pages/student/ExamResultPage';
import { AppShell } from './components/AppShell';

function InstructorRoute({ children }: { children: ReactNode }) {
  return (
    <RequireRole role="instructor">
      <AppShell role="instructor">{children}</AppShell>
    </RequireRole>
  );
}

function StudentRoute({ children }: { children: ReactNode }) {
  return <RequireRole role="student">{children}</RequireRole>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/instructor"
        element={
          <InstructorRoute>
            <InstructorOverviewPage />
          </InstructorRoute>
        }
      />
      <Route
        path="/instructor/questions"
        element={
          <InstructorRoute>
            <QuestionBankPage />
          </InstructorRoute>
        }
      />
      <Route
        path="/instructor/exams"
        element={
          <InstructorRoute>
            <ExamsPage />
          </InstructorRoute>
        }
      />
      <Route
        path="/instructor/exams/:examId"
        element={
          <InstructorRoute>
            <ExamDetailPage />
          </InstructorRoute>
        }
      />
      <Route
        path="/instructor/reports"
        element={
          <InstructorRoute>
            <ReportsPage />
          </InstructorRoute>
        }
      />

      <Route
        path="/student"
        element={
          <StudentRoute>
            <StudentExamsPage />
          </StudentRoute>
        }
      />
      <Route
        path="/student/attempts/:attemptId"
        element={
          <StudentRoute>
            <ExamTakingPage />
          </StudentRoute>
        }
      />
      <Route
        path="/student/results/:attemptId"
        element={
          <StudentRoute>
            <ExamResultPage />
          </StudentRoute>
        }
      />

      <Route path="/app" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
