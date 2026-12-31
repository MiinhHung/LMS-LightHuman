import 'reflect-metadata';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
  validateSync,
} from 'class-validator';
import {
  validationDetails,
  validationMessages,
} from '../src/common/validation/messages';

class OptionDto {
  @IsString()
  content: unknown;
}

class FormDto {
  @IsString()
  @IsNotEmpty({ message: 'Tên không được để trống' })
  title: unknown = 'Tên';

  @IsInt()
  @Min(1)
  capacity: unknown = 1;

  @IsInt()
  @Min(0)
  @Max(100)
  passingScore: unknown = 80;

  @IsString({ each: true })
  @ArrayMinSize(1)
  @IsArray()
  roleCodes: unknown = ['LEARNER'];

  @IsString()
  name: unknown = 'Nhân sự';

  @MinLength(8, { message: 'Mật khẩu phải từ 8 đến 12 ký tự' })
  @MaxLength(12, { message: 'Mật khẩu phải từ 8 đến 12 ký tự' })
  password: unknown = 'Abc@12345';

  @IsArray()
  orderedIds: unknown = [];

  @ValidateNested({ each: true })
  @Type(() => OptionDto)
  options: unknown = [];
}

const errorsOf = (values: Partial<FormDto>) =>
  validateSync(Object.assign(new FormDto(), values));
const messagesOf = (values: Partial<FormDto>) =>
  validationMessages(errorsOf(values));

const option = (content: unknown) =>
  Object.assign(new OptionDto(), { content });

const GENERIC = 'Có dữ liệu không hợp lệ, hãy tải lại trang rồi thử lại';

describe('validationMessages', () => {
  it('names the field and what is wrong with it', () => {
    expect(messagesOf({ name: 5 })).toEqual(['Tên phòng ban không hợp lệ']);
    expect(messagesOf({ capacity: 1.5 })).toEqual(['Số chỗ phải là số nguyên']);
    expect(messagesOf({ capacity: 0 })).toEqual([
      'Số chỗ không được nhỏ hơn 1',
    ]);
    expect(messagesOf({ passingScore: 120 })).toEqual([
      'Điểm đạt không được lớn hơn 100',
    ]);
    expect(messagesOf({ roleCodes: [] })).toEqual([
      'Hãy chọn ít nhất 1 vai trò',
    ]);
  });

  it('says a value is missing instead of naming its type', () => {
    expect(messagesOf({ capacity: undefined })).toEqual(['Thiếu số chỗ']);
    expect(messagesOf({ name: null })).toEqual(['Thiếu tên phòng ban']);
  });

  it('gives one line per field, the type before the range', () => {
    expect(messagesOf({ capacity: 'abc' })).toEqual([
      'Số chỗ phải là số nguyên',
    ]);
  });

  it('prefers the text written in the DTO', () => {
    expect(messagesOf({ title: '' })).toEqual(['Tên không được để trống']);
    expect(messagesOf({ title: undefined })).toEqual([
      'Tên không được để trống',
    ]);
  });

  it('does not repeat a line', () => {
    expect(messagesOf({ password: undefined })).toEqual([
      'Mật khẩu phải từ 8 đến 12 ký tự',
    ]);
    const options = Array.from({ length: 500 }, () => option(1));
    expect(messagesOf({ options })).toEqual(['Nội dung không hợp lệ']);
  });

  it('does not name fields people cannot see', () => {
    expect(messagesOf({ orderedIds: 'x' })).toEqual([GENERIC]);
  });

  it('leaves the general line out when another one can be acted on', () => {
    expect(messagesOf({ orderedIds: 'x', capacity: 0 })).toEqual([
      'Số chỗ không được nhỏ hơn 1',
    ]);
  });

  it('answers something even when there is nothing to explain', () => {
    expect(validationMessages([])).toEqual([GENERIC]);
  });
});

describe('validationDetails', () => {
  it('keeps the original text for the server log, with the path', () => {
    expect(
      validationDetails(errorsOf({ orderedIds: 'x', options: [option(1)] })),
    ).toBe('orderedIds must be an array; options.0.content must be a string');
  });

  it('stays short however many values are wrong', () => {
    const options = Array.from({ length: 500 }, () => option(1));
    expect(validationDetails(errorsOf({ options })).split('; ')).toHaveLength(
      5,
    );
  });
});
