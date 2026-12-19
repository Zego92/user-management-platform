import { applyDecorators } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import { STATUS_CODES } from 'node:http';
import {
  ProblemDetailsDto,
  ValidationProblemDetailsDto,
} from './problem-details.dto.js';

const problem = { $ref: getSchemaPath(ProblemDetailsDto) };
const validationProblem = { $ref: getSchemaPath(ValidationProblemDetailsDto) };

export function ApiProblems(...statuses: number[]) {
  return applyDecorators(
    ApiExtraModels(ProblemDetailsDto, ValidationProblemDetailsDto),
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: STATUS_CODES[status],
        content: {
          'application/problem+json': {
            schema:
              status === 400
                ? { anyOf: [validationProblem, problem] }
                : problem,
          },
        },
      }),
    ),
  );
}
