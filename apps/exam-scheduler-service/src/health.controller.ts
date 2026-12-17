import { Controller, Get } from '@nestjs/common';
import { Public } from '@exam/service-kit';

export const SERVICE_NAME = 'exam-scheduler-service';

@Public()
@Controller('health')
export class HealthController {
  @Get()
  check(): { status: string; service: string } {
    return { status: 'ok', service: SERVICE_NAME };
  }
}
