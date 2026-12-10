import { Module } from "@nestjs/common";
import { CommentsController, FollowsController, ProfilesController, SocialController } from "./social.controller.js";
import { SocialService } from "./social.service.js";

@Module({ controllers: [SocialController, CommentsController, FollowsController, ProfilesController], providers: [SocialService], exports: [SocialService] })
export class SocialModule {}
