import { z } from 'zod';
import { emailField, nameField, newPasswordField } from '@/shared/validation';

export const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Password is required.').max(128),
});

export const signUpSchema = z
  .object({
    email: emailField,
    firstName: nameField('First name'),
    lastName: nameField('Last name'),
    password: newPasswordField,
    confirmPassword: z.string().min(1, 'Repeat the password.'),
  })
  .refine((form) => form.password === form.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export type SignInForm = z.infer<typeof signInSchema>;
export type SignUpForm = z.infer<typeof signUpSchema>;
