import { Injectable, NotFoundException } from "@nestjs/common";
import { toNotification } from "../common/presenters.js";
import type { AppNotification } from "../common/types.js";
import { PrismaService } from "../database/prisma.service.js";

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<AppNotification[]> {
    const records = await this.prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 200 });
    return records.map(toNotification);
  }

  async markRead(userId: string, id: string): Promise<AppNotification> {
    const notification = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!notification) throw new NotFoundException("Notification not found for the authenticated user.");
    if (notification.readAt) return toNotification(notification);
    return toNotification(await this.prisma.notification.update({ where: { id }, data: { readAt: new Date() } }));
  }
}
