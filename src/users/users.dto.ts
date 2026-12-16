import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateUserDto {
  @IsString() @MaxLength(100) fullName: string;
  @IsString() @MinLength(2) @MaxLength(150) email: string;
  @IsString() @MinLength(8) password: string;
  @IsIn(['BD', 'SUPER_ADMIN']) role: 'BD' | 'SUPER_ADMIN';
}

export class UpdateUserDto {
  @IsOptional() @IsString() @MaxLength(100) fullName?: string;
  @IsOptional() @IsIn(['BD', 'SUPER_ADMIN']) role?: 'BD' | 'SUPER_ADMIN';
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() @MinLength(8) password?: string;
}
