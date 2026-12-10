import { Controller, Get, Param, Patch, Req, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AuthGuard } from "../auth/auth.guard.js";
import { identity } from "../auth/auth.types.js";
import type { AppNotification } from "../common/types.js";
import { NotificationsService } from "./notifications.service.js";

@Controller("notifications")
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}
  @Get()
  list(@Req() request: FastifyRequest): Promise<AppNotification[]> { return this.notifications.list(identity(request).id); }
  @Patch(":id/read")
  markRead(@Req() request: FastifyRequest, @Param("id") id: string): Promise<AppNotification> { return this.notifications.markRead(identity(request).id, id); }
}
