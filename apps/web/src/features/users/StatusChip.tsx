import Chip from '@mui/material/Chip';
import type { UserStatus } from '@ump/contracts';

export function StatusChip({ status }: { status: UserStatus }) {
  return status === 'ACTIVE' ? (
    <Chip label="Active" color="success" size="small" variant="outlined" />
  ) : (
    <Chip label="Inactive" size="small" variant="outlined" />
  );
}
