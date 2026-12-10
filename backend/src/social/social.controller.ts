import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Req, UseGuards } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AuthGuard } from "../auth/auth.guard.js";
import { identity } from "../auth/auth.types.js";
import type { Post as PostType } from "../common/types.js";
import { CreateCommentDto, CreatePostDto, UpdatePostDto } from "./social.dto.js";
import { SocialService } from "./social.service.js";

@Controller("posts")
@UseGuards(AuthGuard)
export class SocialController {
  constructor(private readonly social: SocialService) {}

  @Get()
  list(@Req() request: FastifyRequest): Promise<PostType[]> { return this.social.list(identity(request).id); }

  @Post()
  create(@Req() request: FastifyRequest, @Body() input: CreatePostDto): Promise<PostType> { return this.social.create(identity(request).id, input); }

  @Patch(":id")
  update(@Req() request: FastifyRequest, @Param("id") id: string, @Body() input: UpdatePostDto): Promise<PostType> { return this.social.update(identity(request).id, id, input); }

  @Delete(":id")
  remove(@Req() request: FastifyRequest, @Param("id") id: string) { return this.social.remove(identity(request).id, id); }

  @Put(":id/like")
  like(@Req() request: FastifyRequest, @Param("id") id: string): Promise<PostType> { return this.social.like(identity(request).id, id); }

  @Delete(":id/like")
  unlike(@Req() request: FastifyRequest, @Param("id") id: string): Promise<PostType> { return this.social.unlike(identity(request).id, id); }

  @Post(":id/comments")
  comment(@Req() request: FastifyRequest, @Param("id") id: string, @Body() input: CreateCommentDto): Promise<PostType> { return this.social.comment(identity(request).id, id, input); }
}

@Controller("comments")
@UseGuards(AuthGuard)
export class CommentsController {
  constructor(private readonly social: SocialService) {}
  @Delete(":id")
  remove(@Req() request: FastifyRequest, @Param("id") id: string) { return this.social.removeComment(identity(request).id, id); }
}

@Controller("users")
@UseGuards(AuthGuard)
export class FollowsController {
  constructor(private readonly social: SocialService) {}
  @Put(":id/follow")
  follow(@Req() request: FastifyRequest, @Param("id") id: string) { return this.social.follow(identity(request).id, id); }
  @Delete(":id/follow")
  unfollow(@Req() request: FastifyRequest, @Param("id") id: string) { return this.social.unfollow(identity(request).id, id); }
}

@Controller("profiles")
@UseGuards(AuthGuard)
export class ProfilesController {
  constructor(private readonly social: SocialService) {}
  @Get(":username")
  get(@Req() request: FastifyRequest, @Param("username") username: string) {
    const actor = identity(request);
    return this.social.publicProfile(username, actor.id, actor.role === "ADMIN");
  }
}
