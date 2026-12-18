import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Pagination from '@mui/material/Pagination';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { UserResponseDto } from '@ump/contracts';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useSession } from '@/api/session';
import { PAGE_SIZE, useUsersPage } from '@/api/users';
import { PageError, PageLoader } from '@/shared/PageState';
import { DeleteUserDialog } from '@/features/users/DeleteUserDialog';
import { UserFormDialog } from '@/features/users/UserFormDialog';
import { UsersTable } from '@/features/users/UsersTable';

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; user: UserResponseDto }
  | { kind: 'delete'; user: UserResponseDto }
  | null;

function pageFrom(params: URLSearchParams): number {
  const page = Number(params.get('page'));
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function showingRange({
  page,
  items,
  total,
}: {
  page: number;
  items: unknown[];
  total: number;
}): string {
  const first = (page - 1) * PAGE_SIZE + 1;
  return `Showing ${first}–${first + items.length - 1} of ${total}`;
}

export function UsersPage() {
  const { data: session } = useSession();
  const [params, setParams] = useSearchParams();
  const page = pageFrom(params);
  const users = useUsersPage(page);
  const [dialog, setDialog] = useState<DialogState>(null);

  const goTo = (next: number) =>
    setParams(next === 1 ? {} : { page: String(next) }, {
      replace: next !== page,
    });

  const totalPages = users.data?.totalPages ?? 0;
  useEffect(() => {
    if (totalPages > 0 && page > totalPages) {
      setParams(totalPages === 1 ? {} : { page: String(totalPages) }, {
        replace: true,
      });
    }
  }, [page, totalPages, setParams]);

  if (!session) return null;
  const close = () => setDialog(null);

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Box>
          <Typography variant="h4" component="h1">
            Hello, {session.user.firstName}
          </Typography>
          <Typography color="text.secondary">
            Manage the users of the platform.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<PersonAddAlt1Icon />}
          onClick={() => setDialog({ kind: 'create' })}
        >
          Add user
        </Button>
      </Stack>

      {users.isPending && <PageLoader />}
      {users.isError && (
        <PageError
          message="Could not load users."
          onRetry={() => void users.refetch()}
        />
      )}
      {users.data && (
        <Paper variant="outlined" aria-busy={users.isPlaceholderData}>
          {users.isPlaceholderData && (
            <LinearProgress aria-label="Loading users" />
          )}
          {users.data.items.length === 0 ? (
            <Typography sx={{ p: 3 }} color="text.secondary">
              No users on this page.
            </Typography>
          ) : (
            <UsersTable
              users={users.data.items}
              currentUserId={session.user.id}
              onEdit={(user) => setDialog({ kind: 'edit', user })}
              onDelete={(user) => setDialog({ kind: 'delete', user })}
            />
          )}
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{
              p: 2,
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: 1,
              borderColor: 'divider',
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {users.data.total === 0 ? 'No users' : showingRange(users.data)}
            </Typography>
            {users.data.totalPages > 1 && (
              <Pagination
                count={users.data.totalPages}
                page={Math.min(page, users.data.totalPages)}
                onChange={(_event, next) => goTo(next)}
                color="primary"
                aria-label="Users pages"
              />
            )}
          </Stack>
        </Paper>
      )}

      {dialog?.kind === 'create' && (
        <UserFormDialog
          user={undefined}
          currentUserId={session.user.id}
          onClose={close}
        />
      )}
      {dialog?.kind === 'edit' && (
        <UserFormDialog
          user={dialog.user}
          currentUserId={session.user.id}
          onClose={close}
        />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteUserDialog user={dialog.user} onClose={close} />
      )}
    </Stack>
  );
}
