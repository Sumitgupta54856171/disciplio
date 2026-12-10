import "./config/load-env.js";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Queue, Worker as BullWorker } from "bullmq";
import { Redis } from "ioredis";
import { AppModule } from "./app.module.js";
import { ConfigService } from "./config/config.service.js";
import { JobsService } from "./jobs/jobs.service.js";

const context = await NestFactory.createApplicationContext(AppModule);
const config = context.get(ConfigService).values;
const jobs = context.get(JobsService);
const connection = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
const queue = new Queue("honora", { connection });
const worker = new BullWorker("honora", async (job) => {
  if (job.name === "deadline-sweep") return { processed: await jobs.deadlineSweep() };
  if (job.name === "weekly-finalize") return jobs.finalizePreviousWeek();
  if (job.name === "annual-finalize") return jobs.finalizePreviousYear();
  throw new Error(`Unknown Honora job: ${job.name}`);
}, { connection, concurrency: 2 });

async function enqueueScheduledJobs(): Promise<void> {
  const now = new Date();
  const fiveMinuteBucket = Math.floor(now.getTime() / 300_000);
  const hourlyBucket = Math.floor(now.getTime() / 3_600_000);
  await queue.add("deadline-sweep", {}, { jobId: `deadline:${fiveMinuteBucket}`, removeOnComplete: 100, removeOnFail: 500, attempts: 3, backoff: { type: "exponential", delay: 5000 } });
  await queue.add("weekly-finalize", {}, { jobId: `weekly:${hourlyBucket}`, removeOnComplete: 100, removeOnFail: 500, attempts: 2 });
  await queue.add("annual-finalize", {}, { jobId: `annual:${hourlyBucket}`, removeOnComplete: 100, removeOnFail: 500, attempts: 2 });
}

await enqueueScheduledJobs();
const timer = setInterval(() => {
  enqueueScheduledJobs().catch((error) => console.error("Scheduled job enqueue failed", error));
}, 60_000);
worker.on("failed", (job, error) => console.error(`Job ${job?.id} failed`, error));

async function shutdown(): Promise<void> {
  clearInterval(timer);
  await worker.close();
  await queue.close();
  await connection.quit();
  await context.close();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
console.log("Honora BullMQ worker running for deadline, weekly and annual jobs.");
