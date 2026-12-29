import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class PicDto {
  @IsString() @MaxLength(100) fullName: string;
  @IsString() @MaxLength(30) phoneNumber: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() @MaxLength(100) designation?: string;
  @IsOptional() @IsIn(['Consultant/Architect', 'Developer', 'Project Owner']) customerType?: string;
  @IsOptional() @IsString() remarks?: string;
}

export class CreateCustomerDto {
  @IsString() @MaxLength(200) companyName: string;
  @IsString() address: string;
  @IsOptional() @IsString() @MaxLength(100) stateRegion?: string;
  @IsOptional() @IsIn(['Consultant/Architect', 'Developer', 'Project Owner']) customerType?: string;
  @IsOptional() @IsString() remarks?: string;
  @IsOptional() @IsInt() ownerId?: number;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => PicDto)
  pics: PicDto[];
}

export class UpdateCustomerDto {
  @IsOptional() @IsString() @MaxLength(200) companyName?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() @MaxLength(100) stateRegion?: string;
  @IsOptional() @IsIn(['Consultant/Architect', 'Developer', 'Project Owner']) customerType?: string;
  @IsOptional() @IsString() remarks?: string;
  @IsOptional() @IsInt() ownerId?: number;
  @IsOptional() @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => PicDto)
  pics?: PicDto[];
}
