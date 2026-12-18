import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: { palette: { contrastThreshold: 4.5 } },
    dark: { palette: { contrastThreshold: 4.5 } },
  },
  shape: { borderRadius: 8 },
});
