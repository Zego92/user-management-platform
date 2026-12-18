import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { UserResponseDto } from '@ump/contracts';
import { formatDate, fullName } from '@/features/users/format';
import { StatusChip } from '@/features/users/StatusChip';

const wideOnly = { display: { xs: 'none', md: 'table-cell' } } as const;
const narrowOnly = { display: { xs: 'block', md: 'none' } } as const;

export function UsersTable({
  users,
  currentUserId,
  onEdit,
  onDelete,
}: {
  users: UserResponseDto[];
  currentUserId: string;
  onEdit: (user: UserResponseDto) => void;
  onDelete: (user: UserResponseDto) => void;
}) {
  return (
    <TableContainer>
      <Table aria-label="Users">
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
            <TableCell sx={wideOnly}>Email</TableCell>
            <TableCell sx={wideOnly}>Status</TableCell>
            <TableCell align="right" sx={wideOnly}>
              Logins
            </TableCell>
            <TableCell sx={wideOnly}>Created</TableCell>
            <TableCell sx={wideOnly}>Updated</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {users.map((user) => {
            const isSelf = user.id === currentUserId;
            const name = fullName(user);
            return (
              <TableRow key={user.id} hover>
                <TableCell>
                  {isSelf ? `${name} (you)` : name}
                  <Box sx={narrowOnly}>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      {user.email}
                    </Typography>
                    <Box sx={{ mt: 0.5 }}>
                      <StatusChip status={user.status} />
                    </Box>
                  </Box>
                </TableCell>
                <TableCell sx={wideOnly}>{user.email}</TableCell>
                <TableCell sx={wideOnly}>
                  <StatusChip status={user.status} />
                </TableCell>
                <TableCell align="right" sx={wideOnly}>
                  {user.loginsCounter}
                </TableCell>
                <TableCell sx={wideOnly}>
                  {formatDate(user.createdAt)}
                </TableCell>
                <TableCell sx={wideOnly}>
                  {formatDate(user.updatedAt)}
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap', pl: 0 }}>
                  <Tooltip title="Edit">
                    <IconButton
                      aria-label={`Edit ${name}`}
                      onClick={() => onEdit(user)}
                    >
                      <EditOutlinedIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip
                    title={
                      isSelf ? 'You cannot delete your own account' : 'Delete'
                    }
                  >
                    <span>
                      <IconButton
                        aria-label={`Delete ${name}`}
                        disabled={isSelf}
                        onClick={() => onDelete(user)}
                      >
                        <DeleteOutlinedIcon />
                      </IconButton>
                    </span>
                  </Tooltip>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
