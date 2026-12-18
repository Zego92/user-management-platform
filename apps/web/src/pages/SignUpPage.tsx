import { zodResolver } from '@hookform/resolvers/zod';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { useSignUp } from '@/api/session';
import { applyServerErrors } from '@/shared/server-errors';
import { AuthForm } from '@/features/auth/AuthForm';
import { signUpSchema, type SignUpForm } from '@/features/auth/schemas';

const SERVER_FIELDS = ['email', 'firstName', 'lastName', 'password'] as const;

export function SignUpPage() {
  const navigate = useNavigate();
  const signUp = useSignUp();
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors },
  } = useForm<SignUpForm>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      email: '',
      firstName: '',
      lastName: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = handleSubmit(({ confirmPassword: _confirm, ...account }) => {
    setError(undefined);
    signUp.mutate(account, {
      onSuccess: () => void navigate('/users', { replace: true }),
      onError: (failure) =>
        setError(applyServerErrors(failure, SERVER_FIELDS, setFieldError)),
    });
  });

  return (
    <AuthForm
      title="Create your account"
      submitLabel="Sign up"
      submitting={signUp.isPending}
      error={error}
      onSubmit={onSubmit}
      footer={{
        text: 'Already have an account?',
        linkLabel: 'Sign in',
        to: '/sign-in',
      }}
    >
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        autoFocus
        error={Boolean(errors.email)}
        helperText={errors.email?.message}
        {...register('email')}
      />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          label="First name"
          autoComplete="given-name"
          fullWidth
          error={Boolean(errors.firstName)}
          helperText={errors.firstName?.message}
          {...register('firstName')}
        />
        <TextField
          label="Last name"
          autoComplete="family-name"
          fullWidth
          error={Boolean(errors.lastName)}
          helperText={errors.lastName?.message}
          {...register('lastName')}
        />
      </Stack>
      <TextField
        label="Password"
        type="password"
        autoComplete="new-password"
        error={Boolean(errors.password)}
        helperText={errors.password?.message ?? 'At least 8 characters.'}
        {...register('password')}
      />
      <TextField
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        error={Boolean(errors.confirmPassword)}
        helperText={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
    </AuthForm>
  );
}
