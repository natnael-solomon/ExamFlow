
/** RabbitMQ topic exchange that carries every domain event. */
export const EVENT_EXCHANGE = 'exam.events' as const;

export const EVENT_TYPES = {
  ExamScheduled: 'exam.scheduled',
  AttemptSubmitted: 'attempt.submitted',
  AttemptGraded: 'attempt.graded',
} as const;

export type EventType = (typeof EVENT_TYPES)[keyof typeof EVENT_TYPES];

/** One durable queue per consuming service. Routing key = event type. */
export const QUEUES = {
  autoGrading: 'auto-grading-service.events',
  notification: 'notification-service.events',
  report: 'report-service.events',
} as const;

export const API_PREFIXES = {
  auth: '/api/auth',
  users: '/api/users',
  questions: '/api/questions',
  exams: '/api/exams',
  attempts: '/api/attempts',
  results: '/api/results',
  notifications: '/api/notifications',
  reports: '/api/reports',
} as const;
