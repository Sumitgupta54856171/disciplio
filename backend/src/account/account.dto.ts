import { IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from "class-validator";

export class UpdateProfileDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100) name?: string;
  @IsOptional() @Matches(/^[a-zA-Z0-9_]{3,30}$/) username?: string;
  @IsOptional() @IsString() @MaxLength(2000) bio?: string | null;
  @IsOptional() @Matches(/^[A-Z]{2}$/) country?: string | null;
  @IsOptional() @IsString() @MaxLength(64) timezone?: string;
  @IsOptional() @IsString() @MaxLength(500) avatarKey?: string | null;
}

export class DeletionRequestDto {
  @IsOptional() @IsString() @MaxLength(2000) reason?: string;
}

export class CreateReportDto {
  @IsIn(["abuse", "appeal", "review"]) kind!: "abuse" | "appeal" | "review";
  @IsString() @MinLength(5) @MaxLength(5000) reason!: string;
  @IsOptional() @IsUUID() targetUserId?: string;
  @IsOptional() @IsUUID() postId?: string;
  @IsOptional() @IsUUID() taskId?: string;
  @IsOptional() @IsUUID() honestyLogId?: string;
  @IsOptional() @IsUUID() paymentId?: string;
}
