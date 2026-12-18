import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import type { UserResponseDto } from '@ump/contracts';
import { useDeleteUser } from '@/api/users';
import { useNotify } from '@/shared/notify';
import { fullName } from '@/features/users/format';

export function DeleteUserDialog({
  user,
  onClose,
}: {
  user: UserResponseDto;
  onClose: () => void;
}) {
  const notify = useNotify();
  const deleteUser = useDeleteUser();
  const name = fullName(user);

  const confirm = () =>
    deleteUser.mutate(user.id, {
      onSuccess: () => {
        notify(`${name} was deleted.`);
        onClose();
      },
    });

  return (
    <Dialog open onClose={onClose} aria-labelledby="delete-user-title">
      <DialogTitle id="delete-user-title">Delete {name}?</DialogTitle>
      <DialogContent>
        {deleteUser.error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {deleteUser.error.message}
          </Alert>
        )}
        <DialogContentText>
          This permanently removes {user.email} and ends all of their sessions.
        </DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          color="error"
          variant="contained"
          loading={deleteUser.isPending}
          onClick={confirm}
        >
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  );
}
