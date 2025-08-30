import React from 'react';
import { Box, Avatar, Typography } from '@mui/material';
import { keyframes } from '@mui/system';

const typingAnimation = keyframes`
  0%, 60%, 100% {
    transform: translateY(0);
  }
  30% {
    transform: translateY(-10px);
  }
`;

const TypingIndicator: React.FC = () => {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1,
        mb: 1,
        px: 1,
      }}
    >
      <Avatar sx={{ width: 32, height: 32 }}>
        C
      </Avatar>

      <Box
        sx={{
          bgcolor: 'background.paper',
          borderRadius: 2,
          borderTopLeftRadius: 0,
          p: 1.5,
          boxShadow: 1,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="body2" color="textSecondary">
            Digitando
          </Typography>
          
          <Box sx={{ display: 'flex', gap: 0.3 }}>
            {[0, 1, 2].map((index) => (
              <Box
                key={index}
                sx={{
                  width: 4,
                  height: 4,
                  bgcolor: 'text.secondary',
                  borderRadius: '50%',
                  animation: `${typingAnimation} 1.4s infinite ease-in-out`,
                  animationDelay: `${index * 0.16}s`,
                }}
              />
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default TypingIndicator;