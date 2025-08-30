import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Avatar,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  Download as DownloadIcon,
  Image as ImageIcon,
  Description as DocumentIcon,
  AudioFile as AudioIcon,
  VideoFile as VideoIcon,
} from '@mui/icons-material';

import type { Message } from '@/types';

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  showTime: string;
  showSender?: boolean;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isOwn,
  showTime,
  showSender = false,
}) => {
  const getFileIcon = (messageType: string) => {
    switch (messageType) {
      case 'image':
        return <ImageIcon />;
      case 'document':
        return <DocumentIcon />;
      case 'audio':
        return <AudioIcon />;
      case 'video':
        return <VideoIcon />;
      default:
        return <DocumentIcon />;
    }
  };

  const handleDownload = () => {
    if (message.mediaUrl) {
      window.open(message.mediaUrl, '_blank');
    }
  };

  const renderMessageContent = () => {
    if (message.messageType === 'text') {
      return (
        <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
          {message.content}
        </Typography>
      );
    }

    if (message.messageType === 'image' && message.mediaUrl) {
      return (
        <Box>
          <img
            src={message.mediaUrl}
            alt={message.fileName || 'Imagem'}
            style={{
              maxWidth: '300px',
              maxHeight: '300px',
              width: '100%',
              height: 'auto',
              borderRadius: '8px',
              marginBottom: message.content ? '8px' : 0,
            }}
          />
          {message.content && (
            <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
              {message.content}
            </Typography>
          )}
        </Box>
      );
    }

    if (['document', 'audio', 'video'].includes(message.messageType) && message.mediaUrl) {
      return (
        <Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              p: 1,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1,
              bgcolor: 'background.paper',
              mb: message.content ? 1 : 0,
            }}
          >
            {getFileIcon(message.messageType)}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" noWrap>
                {message.fileName || `${message.messageType} file`}
              </Typography>
              {message.fileSize && (
                <Typography variant="caption" color="textSecondary">
                  {(message.fileSize / 1024 / 1024).toFixed(2)} MB
                </Typography>
              )}
            </Box>
            <Tooltip title="Download">
              <IconButton size="small" onClick={handleDownload}>
                <DownloadIcon />
              </IconButton>
            </Tooltip>
          </Box>
          
          {message.content && (
            <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
              {message.content}
            </Typography>
          )}
        </Box>
      );
    }

    return (
      <Typography variant="body1" color="textSecondary">
        [Tipo de mensagem não suportado]
      </Typography>
    );
  };

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: isOwn ? 'flex-end' : 'flex-start',
        mb: 1,
        px: 1,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: isOwn ? 'row-reverse' : 'row',
          alignItems: 'flex-start',
          gap: 1,
          maxWidth: '70%',
        }}
      >
        {!isOwn && showSender && (
          <Avatar 
            sx={{ width: 32, height: 32 }}
            alt={message.senderName}
          >
            {message.senderName?.[0] || 'C'}
          </Avatar>
        )}

        <Box>
          {!isOwn && showSender && (
            <Typography variant="caption" color="textSecondary" sx={{ ml: 1 }}>
              {message.senderName || 'Cliente'}
            </Typography>
          )}

          <Paper
            elevation={1}
            sx={{
              p: 1.5,
              bgcolor: isOwn ? 'primary.main' : 'background.paper',
              color: isOwn ? 'primary.contrastText' : 'text.primary',
              borderRadius: 2,
              borderTopLeftRadius: !isOwn && showSender ? 0 : 16,
              borderTopRightRadius: isOwn && showSender ? 0 : 16,
              position: 'relative',
            }}
          >
            {renderMessageContent()}

            <Box
              sx={{
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: 0.5,
                mt: 0.5,
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  color: isOwn ? 'primary.contrastText' : 'text.secondary',
                  opacity: 0.7,
                }}
              >
                {showTime}
              </Typography>

              {isOwn && (
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  {message.isRead && (
                    <Typography
                      variant="caption"
                      sx={{
                        color: 'primary.contrastText',
                        opacity: 0.7,
                        fontSize: '0.7rem',
                      }}
                    >
                      ✓✓
                    </Typography>
                  )}
                </Box>
              )}
            </Box>
          </Paper>
        </Box>
      </Box>
    </Box>
  );
};

export default MessageBubble;