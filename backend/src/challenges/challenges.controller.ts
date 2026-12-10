import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AuthGuard } from "../auth/auth.guard.js";
import { identity } from "../auth/auth.types.js";
import type { Challenge } from "../common/types.js";
import { ChallengeProgressDto } from "./challenges.dto.js";
import { ChallengesService } from "./challenges.service.js";

@Controller("challenges")
@UseGuards(AuthGuard)
export class ChallengesController {
  constructor(private readonly challenges: ChallengesService) {}
  @Get()
  list(@Req() request: FastifyRequest): Promise<Challenge[]> { return this.challenges.list(identity(request).id); }
  @Post(":id/join")
  join(@Req() request: FastifyRequest, @Param("id") id: string): Promise<Challenge> { return this.challenges.join(identity(request).id, id); }
  @Patch(":id/progress")
  progress(@Req() request: FastifyRequest, @Param("id") id: string, @Body() input: ChallengeProgressDto): Promise<Challenge> { return this.challenges.progress(identity(request).id, id, input); }
}
