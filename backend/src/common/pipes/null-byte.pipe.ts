import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import { hasNullByte } from '../validation/null-bytes';

/** Body, query and route values that the database would refuse with a server error. */
@Injectable()
export class NullBytePipe implements PipeTransform {
  transform(value: unknown, { type }: ArgumentMetadata) {
    // 'custom' is our own data, such as the signed-in user
    if (type !== 'custom' && hasNullByte(value)) {
      throw new BadRequestException(
        'Dữ liệu chứa ký tự không hợp lệ, hãy nhập lại',
      );
    }
    return value;
  }
}
