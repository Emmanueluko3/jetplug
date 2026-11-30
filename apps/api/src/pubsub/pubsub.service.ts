import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Booking } from "@prisma/client";
import { RedisPubSub } from "graphql-redis-subscriptions";
import Redis from "ioredis";

export const REDIS_PUBSUB = Symbol("REDIS_PUBSUB");
export const REDIS_CLIENT = Symbol("REDIS_CLIENT");
const BOOKING_STATUS_CHANGED = "booking:status-changed";

export interface BookingStatusChangedPayload {
  bookingStatusChanged: Booking;
}

@Injectable()
export class RedisService implements OnModuleDestroy {
  readonly client: Redis;

  constructor(config: ConfigService) {
    this.client = new Redis(config.getOrThrow<string>("redis.url"), {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
    });
  }

  async onModuleDestroy() {
    await this.client.quit();
  }
}

@Injectable()
export class PubSubService implements OnModuleDestroy {
  readonly pubSub: RedisPubSub;
  private readonly publisher: Redis;
  private readonly subscriber: Redis;

  constructor(config: ConfigService) {
    const redisUrl = config.getOrThrow<string>("redis.url");
    this.publisher = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });
    this.subscriber = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });
    this.pubSub = new RedisPubSub({
      publisher: this.publisher,
      subscriber: this.subscriber,
    });
  }

  publishBookingStatusChanged(booking: Booking) {
    return this.pubSub.publish<BookingStatusChangedPayload>(
      this.bookingStatusChangedChannel(booking.id),
      { bookingStatusChanged: booking },
    );
  }

  bookingStatusChangedIterator(bookingId: string) {
    return this.pubSub.asyncIterator<BookingStatusChangedPayload>(
      this.bookingStatusChangedChannel(bookingId),
    );
  }

  async onModuleDestroy() {
    await Promise.all([this.publisher.quit(), this.subscriber.quit()]);
  }

  private bookingStatusChangedChannel(bookingId: string): string {
    return `${BOOKING_STATUS_CHANGED}:${bookingId}`;
  }
}
