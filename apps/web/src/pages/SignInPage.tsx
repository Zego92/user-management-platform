import { zodResolver } from '@hookform/resolvers/zod';
import TextField from '@mui/material/TextField';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { useSignIn } from '@/api/session';
import { applyServerErrors } from '@/shared/server-errors';
import { AuthForm } from '@/features/auth/AuthForm';
import { signInSchema, type SignInForm } from '@/features/auth/schemas';

export function SignInPage() {
  const navigate = useNavigate();
  const signIn = useSignIn();
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors },
  } = useForm<SignInForm>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit((values) => {
    setError(undefined);
    signIn.mutate(values, {
      onSuccess: () => void navigate('/users', { replace: true }),
      onError: (failure) =>
        setError(
          applyServerErrors(failure, ['email', 'password'], setFieldError),
        ),
    });
  });

  return (
    <AuthForm
      title="Sign in"
      submitLabel="Sign in"
      submitting={signIn.isPending}
      error={error}
      onSubmit={onSubmit}
      footer={{
        text: 'New here?',
        linkLabel: 'Create an account',
        to: '/sign-up',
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
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        error={Boolean(errors.password)}
        helperText={errors.password?.message}
        {...register('password')}
      />
    </AuthForm>
  );
}
