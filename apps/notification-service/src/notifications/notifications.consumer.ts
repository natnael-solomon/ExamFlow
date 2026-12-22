import { Injectable } from '@nestjs/common';
import { EventConsumer } from '@exam/service-kit';
import {
  EVENT_TYPES,
  QUEUES,
  type AttemptGradedEvent,
  type DomainEvent,
  type ExamScheduledEvent,
} from '@exam/contracts';
import { NotificationsService } from './notifications.service';

/** Subscribes to `exam.scheduled` and `attempt.graded`. */
@Injectable()
export class NotificationsConsumer extends EventConsumer {
  protected readonly queueName = QUEUES.notification;
  protected readonly routingKeys = [EVENT_TYPES.ExamScheduled, EVENT_TYPES.AttemptGraded] as const;

  constructor(private readonly notifications: NotificationsService) {
    super();
  }

  protected async handleEvent(event: DomainEvent): Promise<void> {
    if (event.type === EVENT_TYPES.ExamScheduled) {
      const scheduled = event as ExamScheduledEvent;
      await this.notifications.onExamScheduled(scheduled.eventId, scheduled.data);
      return;
    }
    if (event.type === EVENT_TYPES.AttemptGraded) {
      const graded = event as AttemptGradedEvent;
      await this.notifications.onAttemptGraded(graded.eventId, graded.data);
    }
  }
}
