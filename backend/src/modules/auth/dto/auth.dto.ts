import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  PASSWORD_LENGTH_MSG,
  PASSWORD_PATTERN_MSG,
  PASSWORD_REGEX,
} from '../../../common/validation/password';

export class LoginDto {
  @ApiProperty({
    example: 'admin@lighthuman.vn',
    description: 'Email đăng nhập',
  })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @ApiProperty({
    example: 'Password@123',
    description: 'Mật khẩu (8-12 ký tự, gồm số và ký tự đặc biệt)',
    minLength: 8,
    maxLength: 12,
  })
  @IsString()
  @MinLength(8, { message: PASSWORD_LENGTH_MSG })
  @MaxLength(12, { message: PASSWORD_LENGTH_MSG })
  @Matches(PASSWORD_REGEX, { message: PASSWORD_PATTERN_MSG })
  password: string;
}

export class ChangePasswordDto {
  @ApiProperty({
    example: 'Password@123',
    description: 'Mật khẩu hiện tại',
    minLength: 8,
    maxLength: 12,
  })
  @IsString()
  @MinLength(8, { message: PASSWORD_LENGTH_MSG })
  @MaxLength(12, { message: PASSWORD_LENGTH_MSG })
  @Matches(PASSWORD_REGEX, { message: PASSWORD_PATTERN_MSG })
  currentPassword: string;

  @ApiProperty({
    example: 'NewPass@456',
    description: 'Mật khẩu mới (8-12 ký tự, gồm số và ký tự đặc biệt)',
    minLength: 8,
    maxLength: 12,
  })
  @IsString()
  @MinLength(8, { message: 'Mật khẩu mới phải từ 8 đến 12 ký tự' })
  @MaxLength(12, { message: 'Mật khẩu mới phải từ 8 đến 12 ký tự' })
  @Matches(PASSWORD_REGEX, {
    message: 'Mật khẩu mới phải chứa ít nhất 1 chữ số và 1 ký tự đặc biệt',
  })
  newPassword: string;
}

export class RefreshTokenDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIs...',
    description: 'Refresh token',
  })
  @IsString()
  refreshToken: string;
}
