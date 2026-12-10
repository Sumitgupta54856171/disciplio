import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AuthGuard } from "../auth/auth.guard.js";
import { identity } from "../auth/auth.types.js";
import { OnboardingDto } from "../missions/mission.dto.js";
import { MissionsService } from "../missions/missions.service.js";
import { UpdateSettingsDto } from "../settings/settings.dto.js";
import { SettingsService } from "../settings/settings.service.js";
import { DeletionRequestDto, UpdateProfileDto } from "./account.dto.js";
import { AccountService } from "./account.service.js";

@Controller("me")
@UseGuards(AuthGuard)
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly settings: SettingsService,
    private readonly missions: MissionsService,
  ) {}

  @Patch("profile")
  updateProfile(@Req() request: FastifyRequest, @Body() input: UpdateProfileDto) {
    return this.account.updateProfile(identity(request).id, input);
  }

  @Get("settings")
  getSettings(@Req() request: FastifyRequest) { return this.settings.get(identity(request).id); }

  @Patch("settings")
  updateSettings(@Req() request: FastifyRequest, @Body() input: UpdateSettingsDto) {
    return this.settings.update(identity(request).id, input, request.id.toString());
  }

  @Patch("onboarding")
  onboarding(@Req() request: FastifyRequest, @Body() input: OnboardingDto) {
    return this.missions.completeOnboarding(identity(request).id, input);
  }

  @Get("export")
  export(@Req() request: FastifyRequest) { return this.account.export(identity(request).id); }

  @Post("deletion-request")
  deletionRequest(@Req() request: FastifyRequest, @Body() input: DeletionRequestDto) {
    return this.account.deletionRequest(identity(request).id, input, request.id.toString());
  }
}

@Controller("billing")
@UseGuards(AuthGuard)
export class BillingController {
  constructor(private readonly account: AccountService) {}
  @Get()
  get(@Req() request: FastifyRequest) { return this.account.billing(identity(request).id); }

  @Post("checkout")
  checkout(): never {
    throw new ServiceUnavailableException("Billing checkout is unavailable. No charge or payment attempt was created.");
  }
}
