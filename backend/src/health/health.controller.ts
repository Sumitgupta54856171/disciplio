import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";

@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getHealth(): Promise<{ status: "ok"; framework: "NestJS"; checks: { database: "ok" } }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: "ok", framework: "NestJS", checks: { database: "ok" } };
    } catch {
      throw new ServiceUnavailableException("Readiness failed: PostgreSQL is unavailable.");
    }
  }
}
