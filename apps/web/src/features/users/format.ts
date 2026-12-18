import type { UserResponseDto } from '@ump/contracts';

const dateFormat = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function fullName(user: UserResponseDto): string {
  return `${user.firstName} ${user.lastName}`;
}

export function formatDate(value: string): string {
  return dateFormat.format(new Date(value));
}
