import { IsIn, IsISO8601, IsOptional, IsString } from 'class-validator';

export class ReportRangeQueryDto {
  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class StudentResultsQueryDto extends ReportRangeQueryDto {
  @IsOptional()
  @IsIn(['pass', 'fail'])
  status?: 'pass' | 'fail';

  @IsOptional()
  @IsString()
  search?: string;
}

export class ExportReportQueryDto extends StudentResultsQueryDto {
  @IsOptional()
  @IsIn(['xlsx', 'pdf'])
  format?: 'xlsx' | 'pdf';
}
