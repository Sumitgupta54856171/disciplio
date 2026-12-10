import { randomBytes, randomUUID } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import bcrypt from "bcryptjs";
import { ConfigService } from "../config/config.service.js";
import { PrismaService } from "../database/prisma.service.js";
import { isValidTimeZone } from "../common/date.util.js";
import { accountInclude, toProfile, toSettings } from "../common/presenters.js";
import type { Profile, Settings } from "../common/types.js";
import type { AuthTokens } from "./auth.types.js";
import type { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto, TokenDto } from "./auth.dto.js";
import { MailService } from "./mail.service.js";
import { SessionService } from "./session.service.js";

export interface AuthenticatedResult {
  user: Profile;
  tokens: AuthTokens;
}

@Injectable()
export class AuthService {
  private readonly dummyPasswordHash: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly sessions: SessionService,
    private readonly mail: MailService,
  ) {
    this.dummyPasswordHash = bcrypt.hashSync(randomUUID(), config.values.bcryptRounds);
  }

  async register(input: RegisterDto): Promise<{ user: Profile; verificationRequired: boolean; tokens?: AuthTokens }> {
    const email = input.email.trim().toLowerCase();
    const username = input.username.trim();
    this.validatePassword(input.password);
    if (!isValidTimeZone(input.timezone)) throw new BadRequestException("timezone must be a valid IANA identifier.");
    const [emailUsed, usernameUsed] = await Promise.all([
      this.prisma.user.findUnique({ where: { email }, select: { id: true } }),
      this.prisma.userProfile.findUnique({ where: { username }, select: { id: true } }),
    ]);
    if (emailUsed) throw new ConflictException("An account with this email already exists.");
    if (usernameUsed) throw new ConflictException("This username is already in use.");

    const verificationRequired = this.config.values.requireEmailVerification;
    const account = await this.prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(input.password, this.config.values.bcryptRounds),
        verifiedAt: verificationRequired ? null : new Date(),
        profile: { create: { username, name: input.name.trim(), timezone: input.timezone } },
        settings: {
          create: {
            timezone: input.timezone,
            notificationPrefs: { emailReminders: true, deadlineReminders: true, weeklyDigest: true },
            privacyPrefs: { publicProfile: false, showStats: false, aiConsent: false },
          },
        },
        streak: { create: {} },
      },
      include: accountInclude,
    });

    if (verificationRequired) {
      const token = randomBytes(32).toString("base64url");
      await this.sessions.putOneTimeToken("verify", token, account.id, this.config.values.verificationTokenTtlSeconds);
      try {
        await this.mail.sendVerification(email, token);
      } catch {
        throw new ServiceUnavailableException("The account was created, but its verification email could not be sent. Use resend-verification after configuring email delivery.");
      }
      return { user: toProfile(account), verificationRequired: true };
    }
    const { accessToken, refreshToken } = await this.sessions.createSession(account.id);
    return {
      user: toProfile(account),
      verificationRequired: false,
      tokens: { accessToken, refreshToken },
    };
  }

  async login(input: LoginDto): Promise<AuthenticatedResult> {
    if (Buffer.byteLength(input.password, "utf8") > 72) throw new UnauthorizedException("Invalid email or password.");
    const account = await this.prisma.user.findUnique({ where: { email: input.email.trim().toLowerCase() }, include: accountInclude });
    const valid = await bcrypt.compare(input.password, account?.passwordHash ?? this.dummyPasswordHash);
    if (!account || !account.passwordHash || !valid) throw new UnauthorizedException("Invalid email or password.");
    if (account.status !== "ACTIVE") throw new ForbiddenException("The account is not active.");
    if (this.config.values.requireEmailVerification && !account.verifiedAt) {
      throw new ForbiddenException("Email verification is required before login.");
    }
    const { accessToken, refreshToken } = await this.sessions.createSession(account.id);
    return { user: toProfile(account), tokens: { accessToken, refreshToken } };
  }

  async refresh(refreshToken: string): Promise<AuthenticatedResult> {
    const rotated = await this.sessions.rotate(refreshToken);
    const account = await this.prisma.user.findUnique({ where: { id: rotated.userId }, include: accountInclude });
    if (!account || account.status !== "ACTIVE") {
      await this.sessions.revokeAll(rotated.userId);
      throw new UnauthorizedException("The account is not active.");
    }
    return {
      user: toProfile(account),
      tokens: { accessToken: rotated.accessToken, refreshToken: rotated.refreshToken },
    };
  }

  async verifyEmail(input: TokenDto): Promise<AuthenticatedResult> {
    const userId = await this.sessions.consumeOneTimeToken("verify", input.token);
    if (!userId) throw new BadRequestException("The verification token is invalid or expired.");
    const account = await this.prisma.user.update({ where: { id: userId }, data: { verifiedAt: new Date() }, include: accountInclude });
    const { accessToken, refreshToken } = await this.sessions.createSession(userId);
    return { user: toProfile(account), tokens: { accessToken, refreshToken } };
  }

  async resendVerification(emailInput: string): Promise<{ message: string }> {
    const account = await this.prisma.user.findUnique({ where: { email: emailInput.trim().toLowerCase() } });
    if (account && !account.verifiedAt && account.status === "ACTIVE") {
      try {
        const token = randomBytes(32).toString("base64url");
        await this.sessions.putOneTimeToken("verify", token, account.id, this.config.values.verificationTokenTtlSeconds);
        await this.mail.sendVerification(account.email, token);
      } catch {
        console.error("Verification email delivery failed.");
      }
    }
    return { message: "If an unverified account exists, verification instructions have been requested." };
  }

  async forgotPassword(input: ForgotPasswordDto): Promise<{ message: string }> {
    const account = await this.prisma.user.findUnique({ where: { email: input.email.trim().toLowerCase() } });
    if (account?.passwordHash && account.status === "ACTIVE") {
      try {
        const token = randomBytes(32).toString("base64url");
        await this.sessions.putOneTimeToken("reset", token, account.id, this.config.values.resetTokenTtlSeconds);
        await this.mail.sendPasswordReset(account.email, token);
      } catch {
        console.error("Password reset email delivery failed.");
      }
    }
    return { message: "If an eligible account exists, password reset instructions have been requested." };
  }

  async resetPassword(input: ResetPasswordDto): Promise<{ message: string }> {
    this.validatePassword(input.password);
    const userId = await this.sessions.consumeOneTimeToken("reset", input.token);
    if (!userId) throw new BadRequestException("The reset token is invalid or expired.");
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await bcrypt.hash(input.password, this.config.values.bcryptRounds) },
    });
    await this.sessions.revokeAll(userId);
    return { message: "Password reset complete. Existing sessions have been revoked." };
  }

  async me(userId: string): Promise<{ profile: Profile; settings: Settings }> {
    const [account, settings] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: accountInclude }),
      this.prisma.userSettings.findUniqueOrThrow({ where: { userId } }),
    ]);
    return { profile: toProfile(account), settings: toSettings(settings) };
  }

  private validatePassword(password: string): void {
    if (Buffer.byteLength(password, "utf8") > 72) {
      throw new BadRequestException("Password must not exceed 72 UTF-8 bytes.");
    }
  }
}
