import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { IsPolicyPassword } from '../../../common/validation/password';

export class CreateAccountRequestDto {
  @ApiProperty({ example: 'Nguyễn Thảo Vy' })
  @IsString()
  @Matches(/\S/, { message: 'Vui lòng nhập họ và tên' })
  @MaxLength(100, { message: 'Họ và tên tối đa 100 ký tự' })
  fullName: string;

  @ApiProperty({ example: 'vy.nguyen@lighthuman.vn' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  @MaxLength(254, { message: 'Email không hợp lệ' })
  email: string;

  @ApiPropertyOptional({ example: '0912 345 678' })
  @IsOptional()
  @Matches(/^[0-9+().\s-]{8,20}$/, { message: 'Số điện thoại không hợp lệ' })
  phone?: string;

  @ApiProperty({ example: '2000-05-12', description: 'yyyy-mm-dd' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Ngày sinh không hợp lệ' })
  dateOfBirth: string;

  @ApiProperty({ enum: ['MALE', 'FEMALE'] })
  @IsIn(['MALE', 'FEMALE'], { message: 'Giới tính không hợp lệ' })
  gender: 'MALE' | 'FEMALE';

  @ApiProperty({ example: 'Abc@12345', minLength: 8, maxLength: 12 })
  @IsPolicyPassword()
  password: string;
}
