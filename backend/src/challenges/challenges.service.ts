import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { toChallenge } from "../common/presenters.js";
import type { Challenge } from "../common/types.js";
import { PrismaService } from "../database/prisma.service.js";
import type { ChallengeProgressDto } from "./challenges.dto.js";

@Injectable()
export class ChallengesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<Challenge[]> {
    const records = await this.prisma.challenge.findMany({
      where: { status: { in: ["ACTIVE", "ENDED"] } },
      include: { members: { where: { userId } }, _count: { select: { members: true } } },
      orderBy: { startsAt: "desc" },
      take: 100,
    });
    return records.map((record) => toChallenge(record, userId));
  }

  async join(userId: string, id: string): Promise<Challenge> {
    await this.prisma.$transaction(async (tx) => {
      const challenge = await tx.challenge.findUnique({ where: { id } });
      const now = new Date();
      if (!challenge || challenge.status !== "ACTIVE" || challenge.startsAt > now || challenge.endsAt <= now) {
        throw new NotFoundException("An open challenge was not found.");
      }
      const existing = await tx.challengeMember.findUnique({ where: { challengeId_userId: { challengeId: id, userId } } });
      if (existing?.status === "JOINED" || existing?.status === "COMPLETED") return;
      if (existing) {
        await tx.challengeMember.update({ where: { id: existing.id }, data: { status: "JOINED", progress: 0, completedAt: null } });
      } else {
        await tx.challengeMember.create({ data: { challengeId: id, userId } });
      }
    });
    return this.get(userId, id);
  }

  async progress(userId: string, id: string, input: ChallengeProgressDto): Promise<Challenge> {
    const member = await this.prisma.challengeMember.findUnique({ where: { challengeId_userId: { challengeId: id, userId } } });
    if (!member || member.status === "LEFT") throw new NotFoundException("Join the challenge before updating progress.");
    if (input.progress < Number(member.progress)) throw new ConflictException("Challenge progress cannot move backwards.");
    await this.prisma.challengeMember.update({
      where: { id: member.id },
      data: { progress: input.progress, status: input.progress === 100 ? "COMPLETED" : "JOINED", completedAt: input.progress === 100 ? new Date() : null },
    });
    return this.get(userId, id);
  }

  private async get(userId: string, id: string): Promise<Challenge> {
    const record = await this.prisma.challenge.findUnique({ where: { id }, include: { members: { where: { userId } }, _count: { select: { members: true } } } });
    if (!record) throw new NotFoundException("Challenge not found.");
    return toChallenge(record, userId);
  }
}
