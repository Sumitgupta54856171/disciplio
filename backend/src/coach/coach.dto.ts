import { IsIn } from "class-validator";

export class CoachReportDto {
  @IsIn(["week", "month"])
  period!: "week" | "month";
}
