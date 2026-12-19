import LogoutIcon from '@mui/icons-material/Logout';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { Outlet, useNavigate } from 'react-router';
import { ApiError } from '@/api/problem';
import { useSignOut } from '@/api/session';
import { useNotify } from '@/shared/notify';
import { ThemeToggle } from '@/shared/ThemeToggle';

export function AppLayout() {
  const navigate = useNavigate();
  const signOut = useSignOut();
  const notify = useNotify();

  const handleSignOut = () =>
    signOut.mutate(undefined, {
      onSuccess: () => void navigate('/sign-in', { replace: true }),
      onError: (error) => {
        const sessionAlreadyEnded =
          error instanceof ApiError && error.status === 401;
        if (!sessionAlreadyEnded)
          notify('Could not log out. Try again.', 'error');
      },
    });

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        color="default"
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        <Toolbar>
          <Typography variant="h6" component="span" sx={{ flexGrow: 1 }}>
            User Management
          </Typography>
          <ThemeToggle />
          <Button
            color="inherit"
            startIcon={<LogoutIcon />}
            loading={signOut.isPending}
            onClick={handleSignOut}
            sx={{ ml: 1 }}
          >
            Log out
          </Button>
        </Toolbar>
      </AppBar>
      <Container component="main" maxWidth="lg" sx={{ py: 4 }}>
        <Box>
          <Outlet />
        </Box>
      </Container>
    </>
  );
}
