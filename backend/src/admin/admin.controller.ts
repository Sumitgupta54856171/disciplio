import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AdminGuard, AuthGuard } from "../auth/auth.guard.js";
import { identity } from "../auth/auth.types.js";
import { AnnualFinalizationDto, FeatureFlagDto, PaymentReviewDto, PostModerationDto, RestoreMissionDto, ReviewReportDto, ReverseHonestyDto, UserStatusDto, WeeklyFinalizationDto } from "./admin.dto.js";
import { AdminService } from "./admin.service.js";

@Controller("admin")
@UseGuards(AuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get("overview")
  overview() { return this.admin.overview(); }

  @Patch("reports/:id")
  reviewReport(@Req() request: FastifyRequest, @Param("id") id: string, @Body() input: ReviewReportDto) {
    return this.admin.reviewReport(identity(request).id, id, input, request.id.toString());
  }

  @Post("missions/:id/restore")
  restoreMission(@Req() request: FastifyRequest, @Param("id") id: string, @Body() input: RestoreMissionDto) {
    return this.admin.restoreMission(identity(request).id, id, input, request.id.toString());
  }

  @Post("honesty/:id/reverse")
  reverseHonesty(@Req() request: FastifyRequest, @Param("id") id: string, @Body() input: ReverseHonestyDto) {
    return this.admin.reverseHonesty(identity(request).id, id, input, request.id.toString());
  }

  @Patch("feature-flags/:key")
  featureFlag(@Req() request: FastifyRequest, @Param("key") key: string, @Body() input: FeatureFlagDto) {
    return this.admin.updateFeatureFlag(identity(request).id, key, input, request.id.toString());
  }

  @Patch("users/:id/status")
  userStatus(@Req() request: FastifyRequest, @Param("id") id: string, @Body() input: UserStatusDto) {
    return this.admin.setUserStatus(identity(request).id, id, input, request.id.toString());
  }

  @Patch("posts/:id/status")
  moderatePost(@Req() request: FastifyRequest, @Param("id") id: string, @Body() input: PostModerationDto) {
    return this.admin.moderatePost(identity(request).id, id, input, request.id.toString());
  }

  @Patch("payments/:id/review")
  reviewPayment(@Req() request: FastifyRequest, @Param("id") id: string, @Body() input: PaymentReviewDto) {
    return this.admin.reviewPayment(identity(request).id, id, input, request.id.toString());
  }

  @Post("finalize/weekly")
  finalizeWeekly(@Req() request: FastifyRequest, @Body() input: WeeklyFinalizationDto) {
    return this.admin.finalizeWeekly(identity(request).id, input.weekStart, input.reason, request.id.toString());
  }

  @Post("finalize/annual")
  finalizeAnnual(@Req() request: FastifyRequest, @Body() input: AnnualFinalizationDto) {
    return this.admin.finalizeAnnual(identity(request).id, input.year, input.reason, request.id.toString());
  }
}
