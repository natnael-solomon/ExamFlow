import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ExamSnapshot } from '@exam/contracts';

/** Fetches the current answer-key snapshot from exam-scheduler-service (internal endpoint). */
@Injectable()
export class SchedulerClient {
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    this.baseUrl = config.get<string>('EXAM_SCHEDULER_URL', 'http://localhost:3002');
  }

  async getCurrentSnapshot(examId: string): Promise<ExamSnapshot> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/internal/exams/${examId}/current-snapshot`, {
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new ServiceUnavailableException('Exam scheduler service is unavailable');
    }
    if (response.status === 404) {
      throw new NotFoundException('Exam not found or not published');
    }
    if (!response.ok) {
      throw new ServiceUnavailableException('Exam scheduler service returned an error');
    }
    return (await response.json()) as ExamSnapshot;
  }
}
