import { Body, Controller, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AuthGuard } from "../auth/auth.guard.js";
import { identity } from "../auth/auth.types.js";
import type { Mission } from "../common/types.js";
import { OutcomeDto } from "./mission.dto.js";
import { MissionsService } from "./missions.service.js";

@Controller("missions")
@UseGuards(AuthGuard)
export class MissionsController {
  constructor(private readonly missions: MissionsService) {}

  @Get()
  list(@Req() request: FastifyRequest): Promise<Mission[]> {
    return this.missions.list(identity(request).id);
  }

  @Get(":id")
  get(@Req() request: FastifyRequest, @Param("id") id: string): Promise<Mission> {
    return this.missions.get(identity(request).id, id);
  }

  @Post(":id/accept")
  accept(@Req() request: FastifyRequest, @Param("id") id: string): Promise<Mission> {
    return this.missions.accept(identity(request).id, id);
  }

  @Post(":id/decline")
  decline(@Req() request: FastifyRequest, @Param("id") id: string): Promise<Mission> {
    return this.missions.decline(identity(request).id, id);
  }

  @Post(":id/outcome")
  outcome(@Req() request: FastifyRequest, @Param("id") id: string, @Body() input: OutcomeDto): Promise<Mission> {
    return this.missions.reportOutcome(identity(request).id, id, input);
  }
}
