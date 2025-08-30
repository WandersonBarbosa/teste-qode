import React from 'react';
import { Box, Typography } from '@mui/material';

const ConversationsPage: React.FC = () => {
  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        Conversas
      </Typography>
      <Typography variant="body1" color="textSecondary">
        Lista de todas as conversas será implementada aqui.
      </Typography>
    </Box>
  );
};

export default ConversationsPage;