import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { QUESTION_TYPES, type QuestionType } from '@exam/contracts';

export class QuestionOptionInputDto {
  @IsString()
  @IsNotEmpty()
  text!: string;

  @IsBoolean()
  isCorrect!: boolean;
}

export class QuestionInputDto {
  @IsIn(QUESTION_TYPES)
  type!: QuestionType;

  @IsString()
  @IsNotEmpty()
  body!: string;

  @IsNumber()
  @Min(0.5)
  marks!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  tolerance?: number | null;

  @IsOptional()
  @IsNumber()
  numericAnswer?: number | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuestionOptionInputDto)
  options?: QuestionOptionInputDto[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class ListQuestionsQueryDto {
  @IsOptional()
  @IsIn(QUESTION_TYPES)
  type?: QuestionType;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  tag?: string;
}

export class QuestionBatchDto {
  @IsArray()
  @IsString({ each: true })
  ids!: string[];
}
