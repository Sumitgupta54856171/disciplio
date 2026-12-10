import { Injectable } from "@nestjs/common";
import { Redis } from "ioredis";
import { ConfigService } from "../config/config.service.js";

@Injectable()
export class RedisService {
  readonly client: Redis;

  constructor(config: ConfigService) {
    this.client = new Redis(config.values.redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
    });
  }

  async onModuleInit(): Promise<void> {
    if (this.client.status === "wait") await this.client.connect();
    await this.client.ping();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.status === "end") return;
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }
}
