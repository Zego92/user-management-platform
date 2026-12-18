import { zodResolver } from '@hookform/resolvers/zod';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import type { UpdateUserDto, UserResponseDto } from '@ump/contracts';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useCreateUser, useUpdateUser } from '@/api/users';
import { useNotify } from '@/shared/notify';
import { applyServerErrors } from '@/shared/server-errors';
import {
  createUserSchema,
  editUserSchema,
  type UserForm,
} from '@/features/users/schemas';
import { fullName } from '@/features/users/format';

const SERVER_FIELDS = [
  'email',
  'firstName',
  'lastName',
  'status',
  'password',
] as const;

function changedFields(
  values: UserForm,
  dirty: Partial<Record<keyof UserForm, boolean | undefined>>,
): UpdateUserDto {
  return {
    ...(dirty.email ? { email: values.email } : {}),
    ...(dirty.firstName ? { firstName: values.firstName } : {}),
    ...(dirty.lastName ? { lastName: values.lastName } : {}),
    ...(dirty.status ? { status: values.status } : {}),
  };
}

export function UserFormDialog({
  user,
  currentUserId,
  onClose,
}: {
  user: UserResponseDto | undefined;
  currentUserId: string;
  onClose: () => void;
}) {
  const editing = user !== undefined;
  const isSelf = user?.id === currentUserId;
  const namesLocked = user?.status === 'INACTIVE';
  const notify = useNotify();
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const [error, setError] = useState<string>();

  const {
    register,
    control,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, dirtyFields, isDirty },
  } = useForm<UserForm>({
    resolver: zodResolver(editing ? editUserSchema : createUserSchema),
    defaultValues: {
      email: user?.email ?? '',
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
      status: user?.status ?? 'ACTIVE',
      password: '',
    },
  });

  const handleFailure = (failure: Error) =>
    setError(applyServerErrors(failure, SERVER_FIELDS, setFieldError));

  const onSubmit = handleSubmit((values) => {
    setError(undefined);
    if (!editing) {
      createUser.mutate(values, {
        onSuccess: (created) => {
          notify(`${fullName(created)} was created.`);
          onClose();
        },
        onError: handleFailure,
      });
      return;
    }
    updateUser.mutate(
      { id: user.id, changes: changedFields(values, dirtyFields) },
      {
        onSuccess: (updated) => {
          notify(`${fullName(updated)} was updated.`);
          onClose();
        },
        onError: handleFailure,
      },
    );
  });

  const submitting = createUser.isPending || updateUser.isPending;
  const title = editing ? `Edit ${fullName(user)}` : 'Add user';

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="user-form-title"
    >
      <form noValidate onSubmit={onSubmit}>
        <DialogTitle id="user-form-title">{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {namesLocked && (
              <Alert severity="info">
                Inactive users cannot be renamed. Reactivate the user first,
                then change the name.
              </Alert>
            )}
            <TextField
              label="Email"
              type="email"
              autoComplete="off"
              autoFocus
              error={Boolean(errors.email)}
              helperText={errors.email?.message}
              {...register('email')}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="First name"
                fullWidth
                disabled={namesLocked}
                error={Boolean(errors.firstName)}
                helperText={errors.firstName?.message}
                {...register('firstName')}
              />
              <TextField
                label="Last name"
                fullWidth
                disabled={namesLocked}
                error={Boolean(errors.lastName)}
                helperText={errors.lastName?.message}
                {...register('lastName')}
              />
            </Stack>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <TextField
                  select
                  label="Status"
                  disabled={isSelf}
                  helperText={
                    isSelf
                      ? 'You cannot deactivate your own account.'
                      : undefined
                  }
                  {...field}
                >
                  <MenuItem value="ACTIVE">Active</MenuItem>
                  <MenuItem value="INACTIVE">Inactive</MenuItem>
                </TextField>
              )}
            />
            {!editing && (
              <TextField
                label="Initial password"
                type="password"
                autoComplete="new-password"
                error={Boolean(errors.password)}
                helperText={
                  errors.password?.message ?? 'At least 8 characters.'
                }
                {...register('password')}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            type="submit"
            variant="contained"
            loading={submitting}
            disabled={editing && !isDirty}
          >
            {editing ? 'Save changes' : 'Create user'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
