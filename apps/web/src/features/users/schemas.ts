import { z } from 'zod';
import { emailField, nameField, newPasswordField } from '@/shared/validation';

const userFields = z.object({
  email: emailField,
  firstName: nameField('First name'),
  lastName: nameField('Last name'),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

export const createUserSchema = userFields.extend({
  password: newPasswordField,
});
export const editUserSchema = userFields.extend({ password: z.string() });

export type UserForm = z.infer<typeof createUserSchema>;
