import { Body, Controller, Post, Req, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AuthGuard } from "../auth/auth.guard.js";
import { identity } from "../auth/auth.types.js";
import type { CoachReport } from "../common/types.js";
import { CoachReportDto } from "./coach.dto.js";
import { CoachService } from "./coach.service.js";

@Controller("coach")
@UseGuards(AuthGuard)
export class CoachController {
  constructor(private readonly coach: CoachService) {}
  @Post("reports")
  generate(@Req() request: FastifyRequest, @Body() input: CoachReportDto): Promise<CoachReport> { return this.coach.generate(identity(request).id, input); }
}
