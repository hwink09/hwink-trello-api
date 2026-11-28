import { Type } from 'class-transformer';
import { IsEmail, IsString, IsUrl, Matches, MaxLength } from 'class-validator';

export class SendAuthEmailDto {
  @IsEmail()
  @MaxLength(320)
  to: string;

  // Preserve the input type despite the global pipe's implicit conversion.
  @Type(() => Object)
  @IsString()
  @Matches(/\S/, { message: 'name must contain a non-whitespace character' })
  @MaxLength(255)
  name: string;

  @IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
    require_tld: false,
  })
  @MaxLength(2048)
  url: string;
}
