import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DirectoryUserDto } from '@exam/contracts';

/** Reads the user directory from auth-service (internal endpoints, never via the gateway). */
@Injectable()
export class AuthClient {
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    this.baseUrl = config.get<string>('AUTH_SERVICE_URL', 'http://localhost:3000');
  }

  async listStudents(): Promise<DirectoryUserDto[]> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/internal/users/students`, {
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new ServiceUnavailableException('Auth service is unavailable');
    }
    if (!response.ok) {
      throw new ServiceUnavailableException('Auth service returned an error');
    }
    return (await response.json()) as DirectoryUserDto[];
  }

  /** Returns null when the account does not exist. */
  async getUser(id: string): Promise<DirectoryUserDto | null> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/internal/users/${encodeURIComponent(id)}`, {
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new ServiceUnavailableException('Auth service is unavailable');
    }
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new ServiceUnavailableException('Auth service returned an error');
    }
    return (await response.json()) as DirectoryUserDto;
  }
}
