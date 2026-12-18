import Alert, { type AlertColor } from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import { useCallback, useState, type ReactNode } from 'react';
import { NotifyContext, type Notify } from '@/shared/notify';

interface Notification {
  key: number;
  message: string;
  severity: AlertColor;
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [notification, setNotification] = useState<Notification | null>(null);

  const notify = useCallback<Notify>((message, severity = 'success') => {
    setNotification({ key: Date.now(), message, severity });
  }, []);

  const close = () => setNotification(null);

  return (
    <NotifyContext value={notify}>
      {children}
      <Snackbar
        key={notification?.key}
        open={notification !== null}
        autoHideDuration={4000}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={close}
          severity={notification?.severity ?? 'success'}
          variant="filled"
        >
          {notification?.message}
        </Alert>
      </Snackbar>
    </NotifyContext>
  );
}
