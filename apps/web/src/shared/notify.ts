import type { AlertColor } from '@mui/material/Alert';
import { createContext, useContext } from 'react';

export type Notify = (message: string, severity?: AlertColor) => void;

export const NotifyContext = createContext<Notify>(() => undefined);

export function useNotify(): Notify {
  return useContext(NotifyContext);
}
