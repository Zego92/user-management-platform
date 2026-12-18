import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ReactNode, SubmitEventHandler } from 'react';
import { Link as RouterLink } from 'react-router';

export function AuthForm({
  title,
  submitLabel,
  submitting,
  error,
  onSubmit,
  footer,
  children,
}: {
  title: string;
  submitLabel: string;
  submitting: boolean;
  error: string | undefined;
  onSubmit: SubmitEventHandler<HTMLFormElement>;
  footer: { text: string; linkLabel: string; to: string };
  children: ReactNode;
}) {
  return (
    <Stack component="form" noValidate spacing={2.5} onSubmit={onSubmit}>
      <Typography variant="h5" component="h1">
        {title}
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {children}
      <Button
        type="submit"
        variant="contained"
        size="large"
        loading={submitting}
      >
        {submitLabel}
      </Button>
      <Typography variant="body2" sx={{ textAlign: 'center' }}>
        {footer.text}{' '}
        <Link component={RouterLink} to={footer.to}>
          {footer.linkLabel}
        </Link>
      </Typography>
    </Stack>
  );
}
