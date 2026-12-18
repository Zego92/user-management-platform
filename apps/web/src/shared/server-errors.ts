import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '@/api/problem';

export function applyServerErrors<T extends FieldValues>(
  error: Error,
  fields: readonly Path<T>[],
  setError: UseFormSetError<T>,
): string | undefined {
  if (!(error instanceof ApiError))
    return 'Something went wrong. Please try again.';

  const known = new Set<string>(fields);
  let applied = false;

  for (const { field, messages } of error.problem?.errors ?? []) {
    if (known.has(field)) {
      setError(field as Path<T>, { message: messages.join(' ') });
      applied = true;
    }
  }

  if (error.code === 'email-already-taken' && known.has('email')) {
    setError('email' as Path<T>, { message: error.message });
    applied = true;
  }

  return applied ? undefined : error.message;
}
