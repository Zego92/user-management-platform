export class ProblemDetailsDto {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance: string;
}

export class FieldErrorDto {
  field: string;
  messages: string[];
}

export class ValidationProblemDetailsDto extends ProblemDetailsDto {
  errors: FieldErrorDto[];
}
