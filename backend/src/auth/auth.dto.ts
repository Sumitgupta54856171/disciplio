import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class RegisterDto {
  @IsEmail() @MaxLength(254) email!: string;
  @IsString() @MinLength(12) @MaxLength(72) password!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) name!: string;
  @Matches(/^[a-zA-Z0-9_]{3,30}$/) username!: string;
  @IsString() @MaxLength(64) timezone!: string;
}

export class LoginDto {
  @IsEmail() @MaxLength(254) email!: string;
  @IsString() @IsNotEmpty() @MaxLength(72) password!: string;
}

export class TokenDto {
  @IsString() @IsNotEmpty() @MaxLength(512) token!: string;
}

export class ForgotPasswordDto {
  @IsEmail() @MaxLength(254) email!: string;
}

export class ResetPasswordDto extends TokenDto {
  @IsString() @MinLength(12) @MaxLength(72) password!: string;
}

export class EmailDto {
  @IsEmail() @MaxLength(254) email!: string;
}
