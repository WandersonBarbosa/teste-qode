import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import {
  Box,
  Typography,
  TextField,
  IconButton,
  Paper,
  Avatar,
  List,
  ListItem,
  Chip,
  CircularProgress,
  Alert,
  Fab,
  Menu,
  MenuItem,
} from '@mui/material';
import {
  Send as SendIcon,
  AttachFile as AttachFileIcon,
  Image as ImageIcon,
  Description as DocumentIcon,
  AudioFile as AudioIcon,
  VideoFile as VideoIcon,
  EmojiEmotions as EmojiIcon,
  MoreVert as MoreVertIcon,
  Close as CloseIcon,
  Assignment as AssignIcon,
} from '@mui/icons-material';
import { format, isToday, isYesterday } from 'date-fns';
import { ptBR } from 'date-fns/locale';

import { useAppDispatch, useAppSelector } from '@/hooks/redux.hooks';
import { 
  fetchConversationById, 
  fetchMessages, 
  assignConversation,
  closeConversation,
  addMessage 
} from '@/store/chat.slice';
import { socketService } from '@/services/socket.service';
import type { Message } from '@/types';
import MessageBubble from '@/components/chat/MessageBubble';
import TypingIndicator from '@/components/chat/TypingIndicator';
import FileUploadDialog from '@/components/chat/FileUploadDialog';
import CloseConversationDialog from '@/components/chat/CloseConversationDialog';

const ChatPage: React.FC = () => {
  const { conversationId } = useParams<{ conversationId: string }>();
  const dispatch = useAppDispatch();
  const { activeConversation, messages, isLoading, error } = useAppSelector(state => state.chat);
  const { user } = useAppSelector(state => state.auth);
  const { typingUsers } = useAppSelector(state => state.socket);
  
  const [messageText, setMessageText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [fileUploadOpen, setFileUploadOpen] = useState(false);
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const conversationMessages = conversationId ? messages[conversationId] || [] : [];
  const isTyping = conversationId ? typingUsers[conversationId]?.length > 0 : false;

  useEffect(() => {
    if (conversationId) {
      // Fetch conversation details and messages
      dispatch(fetchConversationById(conversationId));
      dispatch(fetchMessages({ conversationId, page: 1, limit: 50 }));

      // Join conversation room via socket
      socketService.joinConversation(conversationId);

      // Setup socket listeners
      const handleNewMessage = (message: Message) => {
        if (message.conversationId === conversationId) {
          dispatch(addMessage(message));
          
          // Mark message as read if it's from customer
          if (message.senderType === 'customer') {
            socketService.markAsRead(conversationId, message.id);
          }
        }
      };

      socketService.on('message-received', handleNewMessage);

      return () => {
        // Cleanup
        socketService.off('message-received', handleNewMessage);
        socketService.leaveConversation(conversationId);
        
        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current);
        }
      };
    }
  }, [conversationId, dispatch]);

  useEffect(() => {
    // Auto-scroll to bottom when new messages arrive
    scrollToBottom();
  }, [conversationMessages.length]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async () => {
    if (!messageText.trim() || !conversationId || isSending) return;

    setIsSending(true);
    
    try {
      // Send via socket
      socketService.sendMessage({
        conversationId,
        content: messageText.trim(),
        messageType: 'text',
      });

      setMessageText('');
      messageInputRef.current?.focus();
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSendMessage();
    }
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setMessageText(event.target.value);

    // Handle typing indicators
    if (conversationId) {
      socketService.startTyping(conversationId);

      // Clear previous timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      // Stop typing after 3 seconds of inactivity
      typingTimeoutRef.current = setTimeout(() => {
        socketService.stopTyping(conversationId);
      }, 3000);
    }
  };

  const handleAssignToMe = async () => {
    if (conversationId && user) {
      await dispatch(assignConversation({ conversationId, attendantId: user.id }));
      setAnchorEl(null);
    }
  };

  const handleCloseConversation = () => {
    setCloseDialogOpen(true);
    setAnchorEl(null);
  };

  const formatMessageTime = (timestamp: string) => {
    const date = new Date(timestamp);
    
    if (isToday(date)) {
      return format(date, 'HH:mm');
    } else if (isYesterday(date)) {
      return `Ontem ${format(date, 'HH:mm')}`;
    } else {
      return format(date, 'dd/MM/yyyy HH:mm', { locale: ptBR });
    }
  };

  const groupMessagesByDate = (messages: Message[]) => {
    const groups: { [date: string]: Message[] } = {};
    
    messages.forEach(message => {
      const date = format(new Date(message.timestamp), 'yyyy-MM-dd');
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(message);
    });
    
    return groups;
  };

  const formatDateHeader = (dateString: string) => {
    const date = new Date(dateString);
    
    if (isToday(date)) {
      return 'Hoje';
    } else if (isYesterday(date)) {
      return 'Ontem';
    } else {
      return format(date, 'dd \'de\' MMMM \'de\' yyyy', { locale: ptBR });
    }
  };

  if (error) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  if (isLoading && !activeConversation) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!activeConversation) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <Typography variant="h6" color="textSecondary">
          Conversa não encontrada
        </Typography>
      </Box>
    );
  }

  const messageGroups = groupMessagesByDate(conversationMessages);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Header */}
      <Paper 
        elevation={1} 
        sx={{ 
          p: 2, 
          borderRadius: 0,
          borderBottom: '1px solid',
          borderBottomColor: 'divider',
          zIndex: 1
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar 
              src={activeConversation.customer.profilePicUrl} 
              alt={activeConversation.customer.name}
            >
              {activeConversation.customer.name?.[0] || activeConversation.customer.whatsappId[0]}
            </Avatar>
            
            <Box>
              <Typography variant="h6">
                {activeConversation.customer.name || activeConversation.customer.whatsappId}
              </Typography>
              
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Chip
                  label={activeConversation.status}
                  color={
                    activeConversation.status === 'active' ? 'success' :
                    activeConversation.status === 'waiting' ? 'warning' : 'default'
                  }
                  size="small"
                />
                
                <Chip
                  label={activeConversation.priority}
                  color={
                    activeConversation.priority === 'high' ? 'error' :
                    activeConversation.priority === 'medium' ? 'warning' : 'default'
                  }
                  size="small"
                />
                
                {activeConversation.attendant && (
                  <Typography variant="caption" color="textSecondary">
                    Atendido por: {activeConversation.attendant.name}
                  </Typography>
                )}
              </Box>
            </Box>
          </Box>

          <IconButton
            onClick={(e) => setAnchorEl(e.currentTarget)}
            disabled={activeConversation.status === 'closed'}
          >
            <MoreVertIcon />
          </IconButton>
          
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={() => setAnchorEl(null)}
          >
            {activeConversation.status === 'waiting' && (
              <MenuItem onClick={handleAssignToMe}>
                <AssignIcon sx={{ mr: 1 }} />
                Assumir Conversa
              </MenuItem>
            )}
            
            {activeConversation.status === 'active' && (
              <MenuItem onClick={handleCloseConversation}>
                <CloseIcon sx={{ mr: 1 }} />
                Finalizar Conversa
              </MenuItem>
            )}
          </Menu>
        </Box>
      </Paper>

      {/* Messages Area */}
      <Box 
        sx={{ 
          flex: 1, 
          overflowY: 'auto', 
          p: 1,
          bgcolor: 'grey.50'
        }}
      >
        {Object.entries(messageGroups).map(([date, dayMessages]) => (
          <Box key={date}>
            {/* Date Header */}
            <Box sx={{ display: 'flex', justifyContent: 'center', my: 2 }}>
              <Chip 
                label={formatDateHeader(date)} 
                size="small" 
                sx={{ bgcolor: 'background.paper' }}
              />
            </Box>

            {/* Messages for this date */}
            {dayMessages.map((message, index) => (
              <MessageBubble
                key={message.id}
                message={message}
                isOwn={message.senderType === 'attendant'}
                showTime={formatMessageTime(message.timestamp)}
                showSender={
                  index === 0 || 
                  dayMessages[index - 1].senderType !== message.senderType
                }
              />
            ))}
          </Box>
        ))}

        {/* Typing Indicator */}
        {isTyping && <TypingIndicator />}

        {/* Auto-scroll anchor */}
        <div ref={messagesEndRef} />
      </Box>

      {/* Message Input */}
      {activeConversation.status !== 'closed' && (
        <Paper 
          elevation={2} 
          sx={{ 
            p: 2, 
            borderRadius: 0,
            borderTop: '1px solid',
            borderTopColor: 'divider'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1 }}>
            <IconButton 
              color="primary"
              onClick={() => setFileUploadOpen(true)}
              disabled={isSending}
            >
              <AttachFileIcon />
            </IconButton>

            <TextField
              ref={messageInputRef}
              fullWidth
              multiline
              maxRows={4}
              placeholder="Digite sua mensagem..."
              value={messageText}
              onChange={handleInputChange}
              onKeyPress={handleKeyPress}
              disabled={isSending}
              variant="outlined"
              size="small"
            />

            <IconButton
              color="primary"
              onClick={handleSendMessage}
              disabled={!messageText.trim() || isSending}
            >
              {isSending ? <CircularProgress size={24} /> : <SendIcon />}
            </IconButton>
          </Box>
        </Paper>
      )}

      {/* File Upload Dialog */}
      <FileUploadDialog
        open={fileUploadOpen}
        onClose={() => setFileUploadOpen(false)}
        conversationId={conversationId!}
      />

      {/* Close Conversation Dialog */}
      <CloseConversationDialog
        open={closeDialogOpen}
        onClose={() => setCloseDialogOpen(false)}
        conversationId={conversationId!}
      />
    </Box>
  );
};

export default ChatPage;