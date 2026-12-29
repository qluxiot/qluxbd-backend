import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { STAGES } from '../common/stages';

export class CreateProjectDto {
  @IsUUID() customerId: string;
  @IsString() @MaxLength(200) projectName: string;
  @IsString() siteLocation: string;
  @IsArray() @IsString({ each: true }) productsOffered: string[];
  @Type(() => Number) @IsNumber() @Min(0) projectValue: number;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() estimatedCompletionDate?: string;
  @IsOptional() @IsIn(STAGES) stage?: string;
  @IsOptional() @IsInt() @Min(0) @Max(100) progressPercentage?: number;
  @IsOptional() @IsString() progressRemark?: string;
  @IsOptional() @IsString() lostReason?: string;
  @IsOptional() @IsDateString() nextFollowUpDate?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(200) simulationCount?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) simulationTitles?: string[];
}

export class UpdateProjectDto {
  @IsOptional() @IsString() @MaxLength(200) projectName?: string;
  @IsOptional() @IsString() siteLocation?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) productsOffered?: string[];
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) projectValue?: number;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() estimatedCompletionDate?: string;
  @IsOptional() @IsIn(STAGES) stage?: string;
  @IsOptional() @IsInt() @Min(0) @Max(100) progressPercentage?: number;
  @IsOptional() @IsString() progressRemark?: string;
  @IsOptional() @IsString() lostReason?: string;
  @IsOptional() @IsDateString() nextFollowUpDate?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(200) simulationCount?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) simulationTitles?: string[];
}

export class CreateActivityDto {
  @IsString() @MinLength(1) remarks: string;
}
