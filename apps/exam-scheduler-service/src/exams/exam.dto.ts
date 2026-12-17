import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import type { ExamStatus, QuestionType } from '@exam/contracts';

export class ExamQuestionInputDto {
  @IsUUID()
  questionId!: string;

  @IsNumber()
  @Min(0.5)
  marks!: number;

  @IsInt()
  @Min(0)
  order!: number;
}

export class ExamInputDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsInt()
  @Min(1)
  durationMinutes!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  passPercentage!: number;

  @IsOptional()
  @IsISO8601()
  windowStart?: string | null;

  @IsISO8601()
  windowEnd!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ExamQuestionInputDto)
  questions!: ExamQuestionInputDto[];
}

export class ExamUpdateDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  passPercentage?: number;

  @IsOptional()
  @IsISO8601()
  windowStart?: string | null;

  @IsOptional()
  @IsISO8601()
  windowEnd?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ExamQuestionInputDto)
  questions?: ExamQuestionInputDto[];
}

export class ListExamsQueryDto {
  @IsOptional()
  @IsIn(['DRAFT', 'PUBLISHED', 'CLOSED'])
  status?: ExamStatus;
}

export interface QuestionRef {
  questionId: string;
  marks: number;
  order: number;
}

export interface SnapshotSource {
  id: string;
  type: QuestionType;
  body: string;
  tolerance: number | null;
  numericAnswer: number | null;
  version: number;
  options: Array<{ id: string; text: string; isCorrect: boolean; order: number }>;
}
