import { Body, Controller, Get, Patch, Req, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AuthGuard } from "../auth/auth.guard.js";
import { identity } from "../auth/auth.types.js";
import type { Settings } from "../common/types.js";
import { UpdateSettingsDto } from "./settings.dto.js";
import { SettingsService } from "./settings.service.js";

@Controller("settings")
@UseGuards(AuthGuard)
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get(@Req() request: FastifyRequest): Promise<Settings> {
    return this.settings.get(identity(request).id);
  }

  @Patch()
  update(@Req() request: FastifyRequest, @Body() input: UpdateSettingsDto): Promise<Settings> {
    return this.settings.update(identity(request).id, input, request.id.toString());
  }
}
