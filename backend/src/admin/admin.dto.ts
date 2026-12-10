import { IsDateString, IsIn, IsInt, IsObject, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from "class-validator";

export class ReviewReportDto {
  @IsIn(["OPEN", "UNDER_REVIEW", "RESOLVED", "DISMISSED"]) status!: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "DISMISSED";
  @IsString() @MinLength(3) @MaxLength(2000) reason!: string;
  @IsOptional() @IsString() @MaxLength(4000) resolution?: string;
}

export class RestoreMissionDto {
  @IsString() @MinLength(3) @MaxLength(2000) reason!: string;
  @IsDateString() dueAt!: string;
}

export class ReverseHonestyDto {
  @IsString() @MinLength(3) @MaxLength(2000) reason!: string;
}

export class FeatureFlagDto {
  @IsObject() value!: Record<string, unknown>;
  @IsString() @MinLength(3) @MaxLength(2000) reason!: string;
}

export class WeeklyFinalizationDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) weekStart!: string;
  @IsString() @MinLength(3) @MaxLength(2000) reason!: string;
}

export class AnnualFinalizationDto {
  @IsInt() @Min(2000) year!: number;
  @IsString() @MinLength(3) @MaxLength(2000) reason!: string;
}

export class UserStatusDto {
  @IsIn(["ACTIVE", "SUSPENDED"]) status!: "ACTIVE" | "SUSPENDED";
  @IsString() @MinLength(3) @MaxLength(2000) reason!: string;
}

export class PostModerationDto {
  @IsIn(["PUBLISHED", "HIDDEN"]) status!: "PUBLISHED" | "HIDDEN";
  @IsString() @MinLength(3) @MaxLength(2000) reason!: string;
}

export class PaymentReviewDto {
  @IsIn(["PENDING_REVIEW", "CANCELED"]) status!: "PENDING_REVIEW" | "CANCELED";
  @IsString() @MinLength(3) @MaxLength(2000) reason!: string;
}
