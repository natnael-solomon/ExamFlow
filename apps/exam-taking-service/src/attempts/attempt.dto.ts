import { IsBoolean, IsDefined, IsInt, IsOptional, IsUUID, Min } from 'class-validator';

export class StartAttemptDto {
  @IsUUID()
  examId!: string;
}

export class SaveAnswerDto {
  @IsDefined()
  response!: unknown;

  @IsInt()
  @Min(1)
  savedSeq!: number;
}

export class SubmitAttemptDto {
  @IsOptional()
  @IsBoolean()
  autoSubmitted?: boolean;
}
