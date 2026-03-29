import {
  IsEmail,
  IsString,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(3)
  @MaxLength(50)
  username: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  @MaxLength(100)
  @Matches(/^[a-zA-Z\s]*$/, {
    message: 'First name can only contain letters',
  })
  firstName?: string;

  @IsString()
  @MaxLength(100)
  @Matches(/^[a-zA-Z\s]*$/, {
    message: 'Last name can only contain letters',
  })
  lastName?: string;
}
