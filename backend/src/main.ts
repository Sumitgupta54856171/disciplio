import "./config/load-env.js";
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import fastifyCookie from "@fastify/cookie";
import fastifyHelmet from "@fastify/helmet";
import fastifyRateLimit from "@fastify/rate-limit";
import { AppModule } from "./app.module.js";
import { ConsistentExceptionFilter } from "./common/exception.filter.js";
import { ConfigService } from "./config/config.service.js";
import { RedisService } from "./redis/redis.service.js";

async function bootstrap(): Promise<void> {
  const adapter = new FastifyAdapter({
    logger: process.env.NODE_ENV !== "test",
    bodyLimit: 1_048_576,
    trustProxy: process.env.TRUST_PROXY === "true",
    genReqId: () => randomUUID(),
  });
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter);
  const config = app.get(ConfigService).values;
  const redis = app.get(RedisService).client;
  app.setGlobalPrefix("v1");
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new ConsistentExceptionFilter());
  await app.register(fastifyCookie);
  await app.register(fastifyHelmet, { contentSecurityPolicy: false });
  await app.register(fastifyRateLimit, { global: true, max: 120, timeWindow: "1 minute", redis });
  app.enableCors({ origin: config.corsOrigins, credentials: true, methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"] });
  app.getHttpAdapter().getInstance().addHook("onRequest", async (request, reply) => {
    reply.header("x-request-id", request.id);
    const origin = request.headers.origin?.replace(/\/$/, "");
    const mutating = !["GET", "HEAD", "OPTIONS"].includes(request.method);
    if (mutating && origin && !config.corsOrigins.includes(origin)) {
      return reply.code(403).send({ statusCode: 403, error: { code: "ORIGIN_REJECTED", message: "The request origin is not allowed." }, requestId: request.id });
    }
  });
  app.enableShutdownHooks();
  await app.listen({ port: config.port, host: config.host });
  console.log(`Honora NestJS API listening on port ${config.port} (global prefix /v1)`);
}

await bootstrap();
