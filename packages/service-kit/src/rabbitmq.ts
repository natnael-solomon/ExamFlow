import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  EVENT_EXCHANGE,
  type DomainEvent,
  type EventEnvelope,
  type EventType,
} from '@exam/contracts';
import { connect, type Channel, type ChannelModel, type ConfirmChannel, type ConsumeMessage } from 'amqplib';
import { randomUUID } from 'node:crypto';

export const DEAD_LETTER_EXCHANGE = 'exam.events.dlx';
export const DEAD_LETTER_QUEUE = 'exam.events.dead';
export const DEAD_LETTER_ROUTING_KEY = 'dead';
export const RETRY_DELAY_MS = 5_000;
export const MAX_CONSUMER_RETRIES = 3;

function rabbitUrl(): string {
  return process.env.RABBITMQ_URL ?? 'amqp://exam:exam_local_password@localhost:5672';
}

async function connectWithRetry(logger: Logger, label: string): Promise<ChannelModel> {
  const attempts = Number(process.env.RABBITMQ_CONNECT_ATTEMPTS ?? '15');
  const delayMs = Number(process.env.RABBITMQ_CONNECT_DELAY_MS ?? '2000');
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await connect(rabbitUrl());
    } catch (error) {
      lastError = error;
      logger.warn(`${label}: RabbitMQ connection attempt ${attempt}/${attempts} failed; retrying in ${delayMs} ms`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not connect to RabbitMQ');
}

export interface PublishOptions {
  /** Reuse an existing id when republishing the same logical event. */
  eventId?: string;
  occurredAt?: string;
}

/**
 * Publishes domain events to the durable `exam.events` topic exchange.
 * Routing key = event type. Messages are persistent and published on a confirm channel.
 */
@Injectable()
export class EventPublisher implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventPublisher.name);
  private connection?: ChannelModel;
  private channel?: ConfirmChannel;

  async onModuleInit(): Promise<void> {
    this.connection = await connectWithRetry(this.logger, 'EventPublisher');
    this.connection.on('error', (error) => this.logger.error(`RabbitMQ connection error: ${String(error)}`));
    this.channel = await this.connection.createConfirmChannel();
    await this.channel.assertExchange(EVENT_EXCHANGE, 'topic', { durable: true });
    this.logger.log(`Connected to RabbitMQ; publishing to ${EVENT_EXCHANGE}`);
  }

  async publish<TType extends EventType, TData>(
    type: TType,
    data: TData,
    options: PublishOptions = {},
  ): Promise<EventEnvelope<TType, TData>> {
    const channel = this.channel;
    if (!channel) {
      throw new Error('Event publisher is not connected');
    }
    const eventId = options.eventId ?? randomUUID();
    const event: EventEnvelope<TType, TData> = {
      eventId,
      type,
      version: 1,
      occurredAt: options.occurredAt ?? new Date().toISOString(),
      data,
    };
    const body = Buffer.from(JSON.stringify(event), 'utf8');
    await new Promise<void>((resolve, reject) => {
      channel.publish(
        EVENT_EXCHANGE,
        type,
        body,
        {
          persistent: true,
          contentType: 'application/json',
          messageId: eventId,
          type,
          timestamp: Date.now(),
        },
        (error) => (error ? reject(error) : resolve()),
      );
    });
    this.logger.log(`Published ${type} (${eventId})`);
    return event;
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.channel?.close();
      await this.connection?.close();
    } catch (error) {
      this.logger.warn(`Error while closing RabbitMQ publisher: ${String(error)}`);
    }
  }
}

export type EventHandler = (event: DomainEvent) => Promise<void>;

interface ConsumerEnvelope {
  [key: string]: unknown;
}

/**
 * Base class for idempotent RabbitMQ consumers.
 *
 * Topology (per consuming service):
 *   - main queue `<queueName>` bound to `exam.events` for the service's routing keys
 *   - retry queue `<queueName>.retry` (5 s TTL, dead-letters back to the main queue)
 *   - shared dead-letter queue `exam.events.dead` via `exam.events.dlx` after 3 failed attempts
 *
 * Subclasses implement `handleEvent` and must make their database work idempotent using a
 * `processed_event` table keyed by `eventId`.
 */
export abstract class EventConsumer implements OnModuleInit, OnModuleDestroy {
  protected readonly logger = new Logger(this.constructor.name);
  private connection?: ChannelModel;
  private channel?: Channel;

  protected abstract readonly queueName: string;
  protected abstract readonly routingKeys: readonly EventType[];
  protected abstract handleEvent(event: DomainEvent): Promise<void>;

  async onModuleInit(): Promise<void> {
    this.connection = await connectWithRetry(this.logger, `EventConsumer(${this.queueName})`);
    this.connection.on('error', (error) => this.logger.error(`RabbitMQ connection error: ${String(error)}`));
    const channel = await this.connection.createChannel();
    this.channel = channel;
    await channel.prefetch(5);

    await channel.assertExchange(EVENT_EXCHANGE, 'topic', { durable: true });
    await channel.assertExchange(DEAD_LETTER_EXCHANGE, 'topic', { durable: true });
    await channel.assertQueue(DEAD_LETTER_QUEUE, { durable: true });
    await channel.bindQueue(DEAD_LETTER_QUEUE, DEAD_LETTER_EXCHANGE, '#');

    const retryQueue = `${this.queueName}.retry`;
    await channel.assertQueue(retryQueue, {
      durable: true,
      arguments: {
        'x-message-ttl': RETRY_DELAY_MS,
        'x-dead-letter-exchange': '',
        'x-dead-letter-routing-key': this.queueName,
      },
    });
    await channel.assertQueue(this.queueName, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': DEAD_LETTER_EXCHANGE,
        'x-dead-letter-routing-key': DEAD_LETTER_ROUTING_KEY,
      },
    });
    for (const routingKey of this.routingKeys) {
      await channel.bindQueue(this.queueName, EVENT_EXCHANGE, routingKey);
    }

    await channel.consume(
      this.queueName,
      (message) => {
        void this.onMessage(message);
      },
      { noAck: false },
    );
    this.logger.log(`Consuming ${this.routingKeys.join(', ')} from ${this.queueName}`);
  }

  protected parseMessage(message: ConsumeMessage): DomainEvent {
    const parsed = JSON.parse(message.content.toString('utf8')) as Partial<DomainEvent> & ConsumerEnvelope;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.eventId !== 'string' ||
      typeof parsed.type !== 'string' ||
      parsed.version !== 1 ||
      typeof parsed.occurredAt !== 'string' ||
      parsed.data === null ||
      typeof parsed.data !== 'object'
    ) {
      throw new Error('Malformed event envelope');
    }
    if (!(this.routingKeys as readonly string[]).includes(parsed.type)) {
      throw new Error(`Unexpected event type on ${this.queueName}: ${parsed.type}`);
    }
    return parsed as DomainEvent;
  }

  private async onMessage(message: ConsumeMessage | null): Promise<void> {
    if (!message || !this.channel) {
      return;
    }
    const channel = this.channel;
    let event: DomainEvent;
    try {
      event = this.parseMessage(message);
    } catch (error) {
      this.logger.error(`Dead-lettering malformed message on ${this.queueName}: ${String(error)}`);
      channel.publish(DEAD_LETTER_EXCHANGE, DEAD_LETTER_ROUTING_KEY, message.content, {
        persistent: true,
        contentType: 'application/json',
        headers: { ...message.properties.headers, 'x-original-queue': this.queueName, 'x-last-error': String(error) },
      });
      channel.ack(message);
      return;
    }

    try {
      await this.handleEvent(event);
      channel.ack(message);
    } catch (error) {
      const headers = (message.properties.headers ?? {}) as Record<string, unknown>;
      const retries = Number(headers['x-retry-count'] ?? 0);
      const detail = error instanceof Error ? error.message : String(error);
      if (retries >= MAX_CONSUMER_RETRIES) {
        this.logger.error(
          `Event ${event.type} (${event.eventId}) failed after ${retries} retries; dead-lettering: ${detail}`,
        );
        channel.publish(DEAD_LETTER_EXCHANGE, DEAD_LETTER_ROUTING_KEY, message.content, {
          persistent: true,
          contentType: 'application/json',
          messageId: message.properties.messageId,
          headers: {
            ...headers,
            'x-original-queue': this.queueName,
            'x-last-error': detail.slice(0, 500),
          },
        });
        channel.ack(message);
        return;
      }
      this.logger.warn(
        `Event ${event.type} (${event.eventId}) failed on ${this.queueName} (attempt ${retries + 1}/${
          MAX_CONSUMER_RETRIES + 1
        }); retrying in ${RETRY_DELAY_MS} ms: ${detail}`,
      );
      channel.sendToQueue(`${this.queueName}.retry`, message.content, {
        persistent: true,
        contentType: 'application/json',
        messageId: message.properties.messageId,
        headers: { ...headers, 'x-retry-count': retries + 1 },
      });
      channel.ack(message);
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.channel?.close();
      await this.connection?.close();
    } catch (error) {
      this.logger.warn(`Error while closing RabbitMQ consumer: ${String(error)}`);
    }
  }
}
