import React, { useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Chip,
  LinearProgress,
  Paper,
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  Chat as ChatIcon,
  People as PeopleIcon,
  TrendingUp as TrendingUpIcon,
  CheckCircle as CheckCircleIcon,
  Schedule as ScheduleIcon,
  Close as CloseIcon,
} from '@mui/icons-material';

import { useAppSelector } from '@/hooks/redux.hooks';

// Mock data for demonstration
const mockStats = {
  totalWaiting: 5,
  totalActive: 12,
  totalClosed: 45,
  attendantsOnline: 3,
  attendantsBusy: 1,
  averageWaitTime: 3.5,
};

const mockRecentConversations = [
  {
    id: '1',
    customer: { name: 'João Silva', whatsappId: '5511999999999' },
    status: 'active',
    startedAt: new Date().toISOString(),
    lastMessage: { content: 'Preciso de ajuda com meu pedido', timestamp: new Date().toISOString() },
  },
  {
    id: '2',
    customer: { name: 'Maria Santos', whatsappId: '5511888888888' },
    status: 'waiting',
    startedAt: new Date(Date.now() - 300000).toISOString(),
    lastMessage: { content: 'Olá, bom dia!', timestamp: new Date(Date.now() - 300000).toISOString() },
  },
  {
    id: '3',
    customer: { name: 'Pedro Costa', whatsappId: '5511777777777' },
    status: 'closed',
    startedAt: new Date(Date.now() - 600000).toISOString(),
    lastMessage: { content: 'Obrigado pela ajuda!', timestamp: new Date(Date.now() - 600000).toISOString() },
  },
];

const DashboardPage: React.FC = () => {
  const { user } = useAppSelector(state => state.auth);
  const { isConnected: socketConnected } = useAppSelector(state => state.socket);
  const { isConnected: whatsappConnected } = useAppSelector(state => state.whatsapp);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'success';
      case 'waiting': return 'warning';
      case 'closed': return 'default';
      default: return 'default';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active': return <CheckCircleIcon />;
      case 'waiting': return <ScheduleIcon />;
      case 'closed': return <CloseIcon />;
      default: return null;
    }
  };

  const formatTimeAgo = (timestamp: string) => {
    const diff = Date.now() - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'agora';
    if (minutes === 1) return '1 minuto atrás';
    if (minutes < 60) return `${minutes} minutos atrás`;
    
    const hours = Math.floor(minutes / 60);
    if (hours === 1) return '1 hora atrás';
    if (hours < 24) return `${hours} horas atrás`;
    
    const days = Math.floor(hours / 24);
    return `${days} dia${days > 1 ? 's' : ''} atrás`;
  };

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Dashboard
        </Typography>
        <Typography variant="body1" color="textSecondary">
          Bem-vindo, {user?.name}! Aqui está um resumo das atividades.
        </Typography>
      </Box>

      {/* Status Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Avatar sx={{ bgcolor: 'warning.main', mr: 2 }}>
                  <ScheduleIcon />
                </Avatar>
                <Box>
                  <Typography variant="h5" component="div">
                    {mockStats.totalWaiting}
                  </Typography>
                  <Typography color="textSecondary">
                    Aguardando
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Avatar sx={{ bgcolor: 'success.main', mr: 2 }}>
                  <ChatIcon />
                </Avatar>
                <Box>
                  <Typography variant="h5" component="div">
                    {mockStats.totalActive}
                  </Typography>
                  <Typography color="textSecondary">
                    Ativos
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Avatar sx={{ bgcolor: 'info.main', mr: 2 }}>
                  <CheckCircleIcon />
                </Avatar>
                <Box>
                  <Typography variant="h5" component="div">
                    {mockStats.totalClosed}
                  </Typography>
                  <Typography color="textSecondary">
                    Concluídos (hoje)
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Avatar sx={{ bgcolor: 'primary.main', mr: 2 }}>
                  <PeopleIcon />
                </Avatar>
                <Box>
                  <Typography variant="h5" component="div">
                    {mockStats.attendantsOnline}
                  </Typography>
                  <Typography color="textSecondary">
                    Atendentes Online
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/* System Status */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" component="div" gutterBottom>
                Status do Sistema
              </Typography>
              
              <Box sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Socket.IO</Typography>
                  <Chip
                    label={socketConnected ? 'Conectado' : 'Desconectado'}
                    color={socketConnected ? 'success' : 'error'}
                    size="small"
                  />
                </Box>
                
                {user?.role === 'admin' && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">WhatsApp</Typography>
                    <Chip
                      label={whatsappConnected ? 'Conectado' : 'Desconectado'}
                      color={whatsappConnected ? 'success' : 'warning'}
                      size="small"
                    />
                  </Box>
                )}

                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">Tempo Médio de Espera</Typography>
                  <Typography variant="body2" color="textSecondary">
                    {mockStats.averageWaitTime} min
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Conversations */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" component="div" gutterBottom>
                Conversas Recentes
              </Typography>
              
              <List>
                {mockRecentConversations.map((conversation) => (
                  <ListItem key={conversation.id} sx={{ px: 0 }}>
                    <ListItemAvatar>
                      <Avatar>
                        {getStatusIcon(conversation.status)}
                      </Avatar>
                    </ListItemAvatar>
                    
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography variant="subtitle2">
                            {conversation.customer.name || conversation.customer.whatsappId}
                          </Typography>
                          <Chip
                            label={conversation.status}
                            color={getStatusColor(conversation.status) as any}
                            size="small"
                          />
                        </Box>
                      }
                      secondary={
                        <Box>
                          <Typography variant="body2" color="textSecondary" noWrap>
                            {conversation.lastMessage?.content}
                          </Typography>
                          <Typography variant="caption" color="textSecondary">
                            {formatTimeAgo(conversation.lastMessage?.timestamp || conversation.startedAt)}
                          </Typography>
                        </Box>
                      }
                    />
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default DashboardPage;