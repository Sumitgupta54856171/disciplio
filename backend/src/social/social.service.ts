import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { objectValue } from "../common/presenters.js";
import type { Post } from "../common/types.js";
import { PrismaService } from "../database/prisma.service.js";
import type { CreateCommentDto, CreatePostDto, UpdatePostDto } from "./social.dto.js";

function postInclude(userId: string) {
  return {
    user: { include: { profile: true } },
    comments: {
      where: { status: "PUBLISHED" as const },
      include: { user: { include: { profile: true } } },
      orderBy: { createdAt: "asc" as const },
      take: 100,
    },
    likes: { where: { userId } },
    _count: { select: { likes: true } },
  } as const;
}
type PostRecord = Prisma.PostGetPayload<{ include: ReturnType<typeof postInclude> }>;

@Injectable()
export class SocialService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<Post[]> {
    const records = await this.prisma.post.findMany({
      where: this.visibleWhere(userId),
      include: postInclude(userId),
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return records.map((record) => this.toPost(record, userId));
  }

  async create(userId: string, input: CreatePostDto): Promise<Post> {
    const created = await this.prisma.post.create({
      data: { userId, body: input.body.trim(), visibility: input.visibility ?? "PUBLIC" },
      select: { id: true },
    });
    return this.getVisible(userId, created.id);
  }

  async update(userId: string, id: string, input: UpdatePostDto): Promise<Post> {
    await this.findOwnedPost(userId, id);
    await this.prisma.post.update({ where: { id }, data: { body: input.body?.trim(), visibility: input.visibility } });
    return this.getVisible(userId, id);
  }

  async remove(userId: string, id: string): Promise<{ id: string; deleted: true }> {
    await this.findOwnedPost(userId, id);
    await this.prisma.post.update({ where: { id }, data: { status: "DELETED" } });
    return { id, deleted: true };
  }

  async like(userId: string, id: string): Promise<Post> {
    await this.getVisible(userId, id);
    try {
      await this.prisma.like.create({ data: { userId, postId: id } });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
    }
    return this.getVisible(userId, id);
  }

  async unlike(userId: string, id: string): Promise<Post> {
    await this.getVisible(userId, id);
    await this.prisma.like.deleteMany({ where: { userId, postId: id } });
    return this.getVisible(userId, id);
  }

  async comment(userId: string, id: string, input: CreateCommentDto): Promise<Post> {
    await this.getVisible(userId, id);
    if (input.parentId) {
      const parent = await this.prisma.comment.findFirst({ where: { id: input.parentId, postId: id, status: "PUBLISHED" } });
      if (!parent) throw new BadRequestException("The parent comment must belong to the same visible post.");
    }
    await this.prisma.comment.create({ data: { postId: id, userId, parentId: input.parentId, body: input.body.trim() } });
    return this.getVisible(userId, id);
  }

  async removeComment(userId: string, commentId: string): Promise<{ id: string; deleted: true }> {
    const comment = await this.prisma.comment.findFirst({ where: { id: commentId, userId, status: "PUBLISHED" } });
    if (!comment) throw new NotFoundException("Comment not found for the authenticated user.");
    await this.prisma.comment.update({ where: { id: commentId }, data: { status: "DELETED" } });
    return { id: commentId, deleted: true };
  }

  async follow(userId: string, targetUserId: string): Promise<{ following: true; userId: string }> {
    if (userId === targetUserId) throw new BadRequestException("Users cannot follow themselves.");
    const target = await this.prisma.user.findFirst({ where: { id: targetUserId, status: "ACTIVE" } });
    if (!target) throw new NotFoundException("User not found.");
    try {
      await this.prisma.follower.create({ data: { followerId: userId, followingId: targetUserId } });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
    }
    return { following: true, userId: targetUserId };
  }

  async unfollow(userId: string, targetUserId: string): Promise<{ following: false; userId: string }> {
    await this.prisma.follower.deleteMany({ where: { followerId: userId, followingId: targetUserId } });
    return { following: false, userId: targetUserId };
  }

  async publicProfile(username: string, viewerId: string, viewerIsAdmin: boolean) {
    const account = await this.prisma.user.findFirst({
      where: { profile: { username }, status: "ACTIVE" },
      include: {
        profile: true,
        settings: true,
        streak: true,
        earnedBadges: { include: { badge: true }, orderBy: { earnedAt: "desc" } },
        weeklyRows: { where: { finalizedAt: { not: null } }, orderBy: { weekStart: "desc" }, take: 1 },
      },
    });
    if (!account?.profile || !account.settings) throw new NotFoundException("Profile not found.");
    const self = account.id === viewerId;
    const privacy = objectValue(account.settings.privacyPrefs);
    if (!self && !viewerIsAdmin && privacy.publicProfile !== true) throw new NotFoundException("Profile not found.");
    const canViewStats = self || viewerIsAdmin || privacy.showStats === true;
    const posts = await this.prisma.post.findMany({
      where: { AND: [this.visibleWhere(viewerId), { userId: account.id }] },
      include: postInclude(viewerId),
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return {
      profile: {
        id: account.id,
        username: account.profile.username,
        name: account.profile.name,
        bio: account.profile.bio,
        country: account.profile.country,
        avatarUrl: null,
      },
      stats: canViewStats ? {
        honestyScore: account.profile.honestyScore,
        disciplineScore: account.profile.disciplineScore,
        xp: Number(account.profile.xp),
        level: account.profile.level,
        streak: account.streak?.currentDays ?? 0,
        longestStreak: account.streak?.longestDays ?? 0,
        consistency: account.profile.consistencyScore === null ? null : Number(account.profile.consistencyScore),
        weeklyRank: account.weeklyRows[0]?.rank ?? null,
      } : null,
      badges: canViewStats ? account.earnedBadges.map((earned) => ({ code: earned.badge.code, name: earned.badge.name, earnedAt: earned.earnedAt.toISOString(), weekStart: earned.weekStart?.toISOString().slice(0, 10) ?? null })) : [],
      posts: posts.map((post) => this.toPost(post, viewerId)),
    };
  }

  private visibleWhere(userId: string): Prisma.PostWhereInput {
    return {
      status: "PUBLISHED",
      OR: [
        { visibility: "PUBLIC" },
        { userId },
        { visibility: "FOLLOWERS", user: { followers: { some: { followerId: userId } } } },
      ],
    };
  }

  private async getVisible(userId: string, id: string): Promise<Post> {
    const record = await this.prisma.post.findFirst({ where: { id, AND: [this.visibleWhere(userId)] }, include: postInclude(userId) });
    if (!record) throw new NotFoundException("Post not found or not visible.");
    return this.toPost(record, userId);
  }

  private async findOwnedPost(userId: string, id: string): Promise<void> {
    const post = await this.prisma.post.findFirst({ where: { id, userId, status: "PUBLISHED" }, select: { id: true } });
    if (!post) throw new ForbiddenException("Only the author can modify this published post.");
  }

  private toPost(record: PostRecord, userId: string): Post {
    if (!record.user.profile) throw new Error("Post author profile is missing.");
    return {
      id: record.id,
      author: { username: record.user.profile.username, name: record.user.profile.name },
      body: record.body,
      createdAt: record.createdAt.toISOString(),
      likes: record._count.likes,
      comments: record.comments.map((comment) => ({
        id: comment.id,
        author: comment.user.profile?.name ?? "Unavailable user",
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
      })),
      likedByMe: record.likes.some((like) => like.userId === userId),
      visibility: record.visibility,
    };
  }
}
