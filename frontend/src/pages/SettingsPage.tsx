import React from 'react';
import { Box, Typography } from '@mui/material';

const SettingsPage: React.FC = () => {
  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        Configurações
      </Typography>
      <Typography variant="body1" color="textSecondary">
        Configurações do sistema e do usuário serão implementadas aqui.
      </Typography>
    </Box>
  );
};

export default SettingsPage;