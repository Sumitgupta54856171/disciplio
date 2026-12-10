import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import type { MissionOutcome } from "../common/types.js";

export class OutcomeDto {
  @IsIn(["COMPLETED", "FAILED"]) outcome!: MissionOutcome;
  @IsString() @IsNotEmpty() @MaxLength(128) idempotencyKey!: string;
  @IsOptional() @IsString() @MaxLength(2000) reflection?: string;
}

export class ScheduleDto {
  @IsOptional() @IsInt() @Min(0) @Max(23) preferredStartHour?: number;
  @IsOptional() @IsInt() @Min(1) @Max(24) preferredEndHour?: number;
  @IsOptional() @IsInt() @Min(5) @Max(480) availableMinutes?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) @MaxLength(16, { each: true }) days?: string[];
}

export class OnboardingPrivacyDto {
  @IsOptional() @IsBoolean() publicProfile?: boolean;
  @IsOptional() @IsBoolean() showStats?: boolean;
}

export class OnboardingDto {
  @IsArray() @IsString({ each: true }) @MaxLength(200, { each: true }) goals!: string[];
  @IsArray() @IsString({ each: true }) @MaxLength(100, { each: true }) interests!: string[];
  @IsObject() @ValidateNested() @Type(() => ScheduleDto) schedule!: ScheduleDto;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => OnboardingPrivacyDto) privacy?: OnboardingPrivacyDto;
  @IsOptional() @IsString() @MaxLength(64) timezone?: string;
}
