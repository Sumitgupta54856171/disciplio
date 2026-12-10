import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from "class-validator";

export class CreatePostDto {
  @IsString() @IsNotEmpty() @MaxLength(2000) body!: string;
  @IsOptional() @IsIn(["PUBLIC", "FOLLOWERS"]) visibility?: "PUBLIC" | "FOLLOWERS";
}

export class UpdatePostDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(2000) body?: string;
  @IsOptional() @IsIn(["PUBLIC", "FOLLOWERS"]) visibility?: "PUBLIC" | "FOLLOWERS";
}

export class CreateCommentDto {
  @IsString() @IsNotEmpty() @MaxLength(1000) body!: string;
  @IsOptional() @IsUUID() parentId?: string;
}
