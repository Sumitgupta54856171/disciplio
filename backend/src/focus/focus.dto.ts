import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

export class CreateFocusSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  missionId?: string;

  @IsInt()
  @Min(5)
  @Max(180)
  plannedMinutes!: number;
}

export class UpdateFocusSessionDto {
  @IsIn(["PAUSE", "RESUME", "FINISH"])
  action!: "PAUSE" | "RESUME" | "FINISH";
}
