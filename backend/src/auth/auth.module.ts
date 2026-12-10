import { Global, Module } from "@nestjs/common";
import { AuthController } from "./auth.controller.js";
import { AuthGuard, AuthRateLimitGuard, AdminGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";
import { MailService } from "./mail.service.js";
import { SessionService } from "./session.service.js";

@Global()
@Module({
  controllers: [AuthController],
  providers: [AuthService, SessionService, MailService, AuthGuard, AdminGuard, AuthRateLimitGuard],
  exports: [AuthGuard, AdminGuard, AuthRateLimitGuard, SessionService, AuthService],
})
export class AuthModule {}
