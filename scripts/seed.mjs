#!/usr/bin/env node
/**
 * Demo seed for P12 ExamFlow.
 *
 * Creates:
 * - 2 instructors: instructor1@exam.local / Instructor123!, instructor2@exam.local / Instructor123!
 * - 5 students:    student1@exam.local .. student5@exam.local / Student123!
 * - 8 questions covering MCQ_SINGLE, MCQ_MULTI, TRUE_FALSE, NUMERIC
 * - 1 published exam (emits exam.scheduled via the scheduler service)
 *
 * Prerequisites: the stack is running (docker compose up --build).
 * Usage:
 *   node scripts/seed.mjs
 *   GATEWAY_URL=http://localhost:8080 node scripts/seed.mjs
 *
 * The script is idempotent-ish: existing users are signed in, questions/exam are
 * created fresh only when the instructor has no seeded "ExamFlow Demo" exam yet.
 */

import { execSync } from 'node:child_process';

const GATEWAY_URL = (process.env.GATEWAY_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const INSTRUCTOR_PASSWORD = process.env.SEED_INSTRUCTOR_PASSWORD ?? 'Instructor123!';
const STUDENT_PASSWORD = process.env.SEED_STUDENT_PASSWORD ?? 'Student123!';

const instructors = [
  { name: 'Dr. Amina Rahman', email: 'instructor1@exam.local' },
  { name: 'Mr. Bilal Hassan', email: 'instructor2@exam.local' },
];

const students = [
  { name: 'Sara Ahmed', email: 'student1@exam.local' },
  { name: 'Omar Khalid', email: 'student2@exam.local' },
  { name: 'Lina Youssef', email: 'student3@exam.local' },
  { name: 'Hassan Ali', email: 'student4@exam.local' },
  { name: 'Noor Mansour', email: 'student5@exam.local' },
];

function log(message) {
  console.log(`[seed] ${message}`);
}

function warn(message) {
  console.warn(`[seed] ${message}`);
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(url, label, attempts = 60) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url);
      // Any HTTP response means the service is reachable (401/404 still means up).
      if (res.status > 0 && res.status < 500) {
        log(`${label} is ready`);
        return;
      }
    } catch {
      // retry
    }
    await sleep(2000);
  }
  throw new Error(`${label} did not become ready at ${url}`);
}

async function api(path, { method = 'GET', token, body, cookie } = {}) {
  const headers = { accept: 'application/json', origin: GATEWAY_URL, referer: `${GATEWAY_URL}/` };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${GATEWAY_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const message = typeof data?.message === 'string' ? data.message : JSON.stringify(data);
    const error = new Error(`${method} ${path} failed (${res.status}): ${message}`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return { data, res };
}

function readSetCookie(res) {
  // Node fetch may expose getSetCookie() or a merged set-cookie header.
  const cookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  if (cookies.length > 0) {
    return cookies.map((value) => value.split(';')[0]).join('; ');
  }
  const single = res.headers.get('set-cookie');
  return single ? single.split(';')[0] : '';
}

async function signUpOrSignIn(user, password) {
  await sleep(1500);
  try {
    const { data, res } = await api('/api/auth/sign-up/email', {
      method: 'POST',
      body: { name: user.name, email: user.email, password },
    });
    log(`created user ${user.email}`);
    return { user: data.user, cookie: readSetCookie(res) };
  } catch (error) {
    const message = String(error?.message ?? '');
    if (error.status === 409 || error.status === 422 || /already|exists/i.test(message)) {
      const { data, res } = await api('/api/auth/sign-in/email', {
        method: 'POST',
        body: { email: user.email, password },
      });
      log(`user exists, signed in ${user.email}`);
      return { user: data.user, cookie: readSetCookie(res) };
    }
    throw error;
  }
}

async function getJwt(cookie) {
  const { data } = await api('/api/auth/token', { cookie });
  if (!data?.token) throw new Error('No JWT returned from /api/auth/token');
  return data.token;
}

function promoteInstructors() {
  const emails = instructors.map((u) => `'${u.email}'`).join(', ');
  const sql = `UPDATE "user" SET role='instructor' WHERE email IN (${emails});`;
  const cmd = `docker compose exec -T postgres psql -U exam -d exam_auth -c "${sql.replace(/"/g, '\\"')}"`;
  try {
    const output = execSync(cmd, { cwd: process.cwd(), stdio: 'pipe', encoding: 'utf8' });
    log(`promoted instructors in auth DB: ${output.trim()}`);
  } catch (error) {
    warn('Could not promote instructors via docker compose exec.');
    warn('If the stack is running in Docker, run this manually:');
    warn(`  docker compose exec -T postgres psql -U exam -d exam_auth -c "${sql}"`);
    throw error;
  }
}

async function createQuestion(token, question) {
  const { data } = await api('/api/questions', { method: 'POST', token, body: question });
  return data;
}

async function main() {
  log(`Gateway: ${GATEWAY_URL}`);
  await waitFor(`${GATEWAY_URL}/api/auth/health`, 'auth-service');
  await waitFor(`${GATEWAY_URL}/api/questions/health`, 'question-bank-service');
  await waitFor(`${GATEWAY_URL}/api/exams/health`, 'exam-scheduler-service');

  // 1) Create users (sign-up creates students by default).
  for (const instructor of instructors) {
    await signUpOrSignIn(instructor, INSTRUCTOR_PASSWORD);
  }
  for (const student of students) {
    await signUpOrSignIn(student, STUDENT_PASSWORD);
  }

  // 2) Promote instructors directly in auth DB (public sign-up cannot create instructors).
  promoteInstructors();

  // 3) Sign in as instructor1 and get a JWT.
  const { cookie } = await signUpOrSignIn(instructors[0], INSTRUCTOR_PASSWORD);
  const token = await getJwt(cookie);

  // 4) Skip if demo exam already exists.
  const { data: existingExams } = await api('/api/exams', { token });
  const existingDemo = Array.isArray(existingExams)
    ? existingExams.find((exam) => exam.title === 'ExamFlow Demo - Fundamentals of Computing')
    : null;
  if (existingDemo) {
    log(`Demo exam already exists (${existingDemo.id}, status=${existingDemo.status}).`);
    log('Seed complete (idempotent skip).');
    printSummary();
    return;
  }

  // 5) Create 8 questions.
  log('Creating 8 questions...');
  const q1 = await createQuestion(token, {
    type: 'MCQ_SINGLE',
    body: 'Which data structure uses first-in, first-out (FIFO) ordering?',
    marks: 2,
    tags: ['data-structures', 'basics'],
    options: [
      { text: 'Stack', isCorrect: false },
      { text: 'Queue', isCorrect: true },
      { text: 'Tree', isCorrect: false },
      { text: 'Graph', isCorrect: false },
    ],
  });

  const q2 = await createQuestion(token, {
    type: 'MCQ_MULTI',
    body: 'Which of the following are linear data structures? Select all that apply.',
    marks: 2,
    tags: ['data-structures'],
    options: [
      { text: 'Array', isCorrect: true },
      { text: 'Linked list', isCorrect: true },
      { text: 'Binary tree', isCorrect: false },
      { text: 'Stack', isCorrect: true },
    ],
  });

  const q3 = await createQuestion(token, {
    type: 'TRUE_FALSE',
    body: 'A binary search algorithm requires the input list to be sorted.',
    marks: 1,
    tags: ['algorithms'],
    options: [
      { text: 'True', isCorrect: true },
      { text: 'False', isCorrect: false },
    ],
  });

  const q4 = await createQuestion(token, {
    type: 'NUMERIC',
    body: 'A binary search checks a sorted list of 1024 items. What is the maximum number of comparisons needed?',
    marks: 1,
    tolerance: 0,
    numericAnswer: 10,
    tags: ['algorithms', 'numeric'],
  });

  const q5 = await createQuestion(token, {
    type: 'MCQ_SINGLE',
    body: 'Which SQL command is used to retrieve data from a database?',
    marks: 1,
    tags: ['databases'],
    options: [
      { text: 'GET', isCorrect: false },
      { text: 'SELECT', isCorrect: true },
      { text: 'PULL', isCorrect: false },
      { text: 'FETCH', isCorrect: false },
    ],
  });

  const q6 = await createQuestion(token, {
    type: 'MCQ_MULTI',
    body: 'Which of the following are HTTP methods commonly used in REST APIs? Select all that apply.',
    marks: 2,
    tags: ['web', 'api'],
    options: [
      { text: 'GET', isCorrect: true },
      { text: 'POST', isCorrect: true },
      { text: 'PUSH', isCorrect: false },
      { text: 'DELETE', isCorrect: true },
    ],
  });

  const q7 = await createQuestion(token, {
    type: 'TRUE_FALSE',
    body: 'In Git, a commit records a snapshot of staged changes in the repository history.',
    marks: 1,
    tags: ['git'],
    options: [
      { text: 'True', isCorrect: true },
      { text: 'False', isCorrect: false },
    ],
  });

  const q8 = await createQuestion(token, {
    type: 'NUMERIC',
    body: 'A 60-minute exam has a 10-second grace period. How many total seconds are in the grace period?',
    marks: 1,
    tolerance: 0,
    numericAnswer: 10,
    tags: ['general'],
  });

  const questions = [q1, q2, q3, q4, q5, q6, q7, q8];
  log(`Created ${questions.length} questions.`);

  // 6) Create and publish one exam.
  const now = new Date();
  const windowEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const examPayload = {
    title: 'ExamFlow Demo - Fundamentals of Computing',
    description:
      'A short demo exam covering data structures, algorithms, databases, APIs, and version control. All data is synthetic.',
    durationMinutes: 30,
    passPercentage: 50,
    windowStart: null,
    windowEnd: windowEnd.toISOString(),
    questions: questions.map((q, index) => ({
      questionId: q.id,
      marks: q.marks,
      order: index,
    })),
  };

  const { data: createdExam } = await api('/api/exams', { method: 'POST', token, body: examPayload });
  log(`Created exam ${createdExam.id} (${createdExam.title}).`);

  const { data: publishedExam } = await api(`/api/exams/${createdExam.id}/publish`, {
    method: 'POST',
    token,
  });
  log(`Published exam ${publishedExam.id} (version ${publishedExam.version}).`);

  printSummary();
}

function printSummary() {
  console.log('');
  console.log('Demo accounts:');
  console.log('  Instructors:');
  for (const u of instructors) console.log(`    - ${u.email} / ${INSTRUCTOR_PASSWORD}`);
  console.log('  Students:');
  for (const u of students) console.log(`    - ${u.email} / ${STUDENT_PASSWORD}`);
  console.log('');
  console.log(`Open ${GATEWAY_URL}/login`);
}

main().catch((error) => {
  console.error('[seed] failed:', error.message);
  process.exit(1);
});
