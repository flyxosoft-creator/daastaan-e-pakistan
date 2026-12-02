import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsEmail,
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  IsBoolean,
  Matches,
} from 'class-validator'

export class SignupDto {
  @ApiProperty({ example: 'Zoya Khan' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string

  @ApiProperty({ example: 'zoya@example.com' })
  @IsEmail()
  email: string

  @ApiProperty({ example: 'StrongPass123' })
  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[A-Z])(?=.*\d).+$/, {
    message: 'Password must contain at least one uppercase letter and one number',
  })
  password: string

  @ApiPropertyOptional({ example: 'ZOYA-PK26' })
  @IsOptional()
  @IsString()
  referralCode?: string
}

export class LoginDto {
  @ApiProperty({ example: 'zoya@example.com' })
  @IsEmail()
  email: string

  @ApiProperty({ example: 'StrongPass123' })
  @IsString()
  @MinLength(1)
  password: string

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  rememberMe?: boolean
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'zoya@example.com' })
  @IsEmail()
  email: string
}

export class ResetPasswordDto {
  @ApiProperty()
  @IsString()
  @MinLength(10)
  token: string

  @ApiProperty()
  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[A-Z])(?=.*\d).+$/, {
    message: 'Password must contain at least one uppercase letter and one number',
  })
  newPassword: string
}

export class VerifyEmailDto {
  @ApiProperty()
  @IsString()
  @MinLength(10)
  token: string
}

export class GoogleSyncDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  googleId: string

  @ApiProperty({ example: 'zoya@gmail.com' })
  @IsEmail()
  email: string

  @ApiProperty({ example: 'Dr. Zoya Khan' })
  @IsString()
  @MinLength(1)
  name: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  avatarUrl?: string
}

export class AdminLoginDto {
  @ApiProperty({ example: 'admin@daastaan-e-pakistan.com' })
  @IsEmail()
  email: string

  @ApiProperty()
  @IsString()
  @MinLength(6)
  password: string

  @ApiPropertyOptional({ example: '123456' })
  @IsOptional()
  @IsString()
  totpCode?: string
}

export class AdminInviteDto {
  @ApiProperty({ example: 'ops@daastaanpakistan.com' })
  @IsEmail()
  email: string

  @ApiProperty({ example: 'OPS_ADMIN' })
  @IsString()
  role: string
}

export class AdminAcceptInviteDto {
  @ApiProperty()
  @IsString()
  @MinLength(10)
  token: string

  @ApiProperty()
  @IsString()
  @MinLength(2)
  name: string

  @ApiProperty()
  @IsString()
  @MinLength(8)
  password: string
}
