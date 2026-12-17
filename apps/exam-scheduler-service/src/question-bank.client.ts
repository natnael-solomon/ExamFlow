import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { QuestionDto } from '@exam/contracts';

/** Server-to-server client for the question-bank batch endpoint (includes answer keys). */
@Injectable()
export class QuestionBankClient {
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    this.baseUrl = config.get<string>('QUESTION_BANK_URL', 'http://localhost:3001');
  }

  async fetchByIds(ids: string[]): Promise<QuestionDto[]> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/internal/questions/batch`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids }),
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new ServiceUnavailableException('Question bank service is unavailable');
    }
    if (!response.ok) {
      throw new ServiceUnavailableException('Question bank service returned an error');
    }
    return (await response.json()) as QuestionDto[];
  }
}
