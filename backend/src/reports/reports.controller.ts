import { Body, Controller, Post, Req, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { CreateReportDto } from "../account/account.dto.js";
import { AuthGuard } from "../auth/auth.guard.js";
import { identity } from "../auth/auth.types.js";
import { ReportsService } from "./reports.service.js";

@Controller("reports")
@UseGuards(AuthGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}
  @Post()
  create(@Req() request: FastifyRequest, @Body() input: CreateReportDto) {
    return this.reports.create(identity(request).id, input, request.id.toString());
  }
}
