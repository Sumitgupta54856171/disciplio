import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { ConfigService } from "../config/config.service.js";
import { ACCESS_COOKIE, REFRESH_COOKIE, identity, type AuthTokens } from "./auth.types.js";
import {
  EmailDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  TokenDto,
} from "./auth.dto.js";
import { AuthGuard, AuthRateLimitGuard } from "./auth.guard.js";
import { AuthService } from "./auth.service.js";
import { SessionService } from "./session.service.js";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly config: ConfigService,
  ) {}

  @Post("register")
  @UseGuards(AuthRateLimitGuard)
  async register(@Body() input: RegisterDto, @Res() reply: FastifyReply) {
    const result = await this.auth.register(input);
    if (result.tokens) this.setCookies(reply, result.tokens);
    return reply.send({ user: result.user, verificationRequired: result.verificationRequired });
  }

  @Post("login")
  @UseGuards(AuthRateLimitGuard)
  async login(@Body() input: LoginDto, @Res() reply: FastifyReply) {
    const result = await this.auth.login(input);
    this.setCookies(reply, result.tokens);
    return reply.send({ user: result.user });
  }

  @Post("logout")
  async logout(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    await this.sessions.logout(request.cookies?.[REFRESH_COOKIE]);
    this.clearCookies(reply);
    return reply.send({ message: "Logged out." });
  }

  @Post("refresh")
  @UseGuards(AuthRateLimitGuard)
  async refresh(@Req() request: FastifyRequest, @Res() reply: FastifyReply) {
    const refreshToken = request.cookies?.[REFRESH_COOKIE];
    if (!refreshToken) throw new BadRequestException("A refresh cookie is required.");
    const result = await this.auth.refresh(refreshToken);
    this.setCookies(reply, result.tokens);
    return reply.send({ user: result.user });
  }

  @Get("me")
  @UseGuards(AuthGuard)
  me(@Req() request: FastifyRequest) {
    return this.auth.me(identity(request).id);
  }

  @Post("verify-email")
  @UseGuards(AuthRateLimitGuard)
  async verifyEmail(@Body() input: TokenDto, @Res() reply: FastifyReply) {
    const result = await this.auth.verifyEmail(input);
    this.setCookies(reply, result.tokens);
    return reply.send({ user: result.user });
  }

  @Post("resend-verification")
  @UseGuards(AuthRateLimitGuard)
  resendVerification(@Body() input: EmailDto) {
    return this.auth.resendVerification(input.email);
  }

  @Post("forgot-password")
  @UseGuards(AuthRateLimitGuard)
  forgotPassword(@Body() input: ForgotPasswordDto) {
    return this.auth.forgotPassword(input);
  }

  @Post("reset-password")
  @UseGuards(AuthRateLimitGuard)
  resetPassword(@Body() input: ResetPasswordDto) {
    return this.auth.resetPassword(input);
  }

  private setCookies(reply: FastifyReply, tokens: AuthTokens): void {
    const common = {
      httpOnly: true,
      secure: this.config.values.cookieSecure,
      sameSite: "lax" as const,
      path: "/",
      domain: this.config.values.cookieDomain,
    };
    reply.setCookie(ACCESS_COOKIE, tokens.accessToken, { ...common, maxAge: this.config.values.accessTokenTtlSeconds });
    reply.setCookie(REFRESH_COOKIE, tokens.refreshToken, { ...common, maxAge: this.config.values.refreshTokenTtlSeconds });
  }

  private clearCookies(reply: FastifyReply): void {
    const options = {
      httpOnly: true,
      secure: this.config.values.cookieSecure,
      sameSite: "lax" as const,
      path: "/",
      domain: this.config.values.cookieDomain,
    };
    reply.clearCookie(ACCESS_COOKIE, options);
    reply.clearCookie(REFRESH_COOKIE, options);
  }
}
