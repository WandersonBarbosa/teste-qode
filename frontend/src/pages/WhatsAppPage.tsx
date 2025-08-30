import React, { useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Alert,
  CircularProgress,
  Grid,
} from '@mui/material';
import { QrCode, Refresh, Link, LinkOff } from '@mui/icons-material';

import { useAppDispatch, useAppSelector } from '@/hooks/redux.hooks';
import {
  fetchWhatsAppStatus,
  getQRCode,
  connectWhatsApp,
  disconnectWhatsApp,
} from '@/store/whatsapp.slice';

const WhatsAppPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isConnected, qrCode, needsQR, isLoading, error } = useAppSelector(
    state => state.whatsapp
  );

  useEffect(() => {
    dispatch(fetchWhatsAppStatus());
  }, [dispatch]);

  const handleConnect = () => {
    dispatch(connectWhatsApp());
  };

  const handleDisconnect = () => {
    dispatch(disconnectWhatsApp());
  };

  const handleGetQR = () => {
    dispatch(getQRCode());
  };

  const handleRefreshStatus = () => {
    dispatch(fetchWhatsAppStatus());
  };

  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        WhatsApp Integration
      </Typography>
      
      <Typography variant="body1" color="textSecondary" sx={{ mb: 3 }}>
        Gerencie a conexão do WhatsApp com o sistema de chatbot.
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" component="div" gutterBottom>
                Status da Conexão
              </Typography>
              
              <Box sx={{ mb: 2 }}>
                <Alert severity={isConnected ? 'success' : 'warning'}>
                  WhatsApp está {isConnected ? 'conectado' : 'desconectado'}
                </Alert>
              </Box>

              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <Button
                  variant="outlined"
                  startIcon={<Refresh />}
                  onClick={handleRefreshStatus}
                  disabled={isLoading}
                >
                  Atualizar Status
                </Button>
                
                {!isConnected && (
                  <Button
                    variant="contained"
                    startIcon={<Link />}
                    onClick={handleConnect}
                    disabled={isLoading}
                  >
                    Conectar
                  </Button>
                )}
                
                {isConnected && (
                  <Button
                    variant="contained"
                    color="error"
                    startIcon={<LinkOff />}
                    onClick={handleDisconnect}
                    disabled={isLoading}
                  >
                    Desconectar
                  </Button>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" component="div" gutterBottom>
                QR Code
              </Typography>
              
              {isConnected ? (
                <Alert severity="success">
                  WhatsApp já está conectado. Nenhum QR code necessário.
                </Alert>
              ) : (
                <Box>
                  {needsQR && qrCode ? (
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                        Escaneie o QR code com seu WhatsApp:
                      </Typography>
                      <img
                        src={qrCode}
                        alt="WhatsApp QR Code"
                        style={{ maxWidth: '200px', width: '100%' }}
                      />
                    </Box>
                  ) : (
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                        Clique para gerar um novo QR code:
                      </Typography>
                      
                      <Button
                        variant="outlined"
                        startIcon={isLoading ? <CircularProgress size={20} /> : <QrCode />}
                        onClick={handleGetQR}
                        disabled={isLoading}
                      >
                        {isLoading ? 'Gerando...' : 'Gerar QR Code'}
                      </Button>
                    </Box>
                  )}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default WhatsAppPage;