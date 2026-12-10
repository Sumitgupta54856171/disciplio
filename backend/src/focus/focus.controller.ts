import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AuthGuard } from "../auth/auth.guard.js";
import { identity } from "../auth/auth.types.js";
import type { FocusSession } from "../common/types.js";
import { CreateFocusSessionDto, UpdateFocusSessionDto } from "./focus.dto.js";
import { FocusService } from "./focus.service.js";

@Controller("focus")
@UseGuards(AuthGuard)
export class FocusController {
  constructor(private readonly focus: FocusService) {}

  @Get("sessions")
  list(@Req() request: FastifyRequest): Promise<FocusSession[]> {
    return this.focus.list(identity(request).id);
  }

  @Post("sessions")
  start(@Req() request: FastifyRequest, @Body() input: CreateFocusSessionDto): Promise<FocusSession> {
    return this.focus.start(identity(request).id, input);
  }

  @Patch("sessions/:id")
  update(@Req() request: FastifyRequest, @Param("id") id: string, @Body() input: UpdateFocusSessionDto): Promise<FocusSession> {
    return this.focus.update(identity(request).id, id, input);
  }
}
