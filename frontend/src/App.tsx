import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { CssBaseline } from '@mui/material';
import { SnackbarProvider } from 'notistack';

import { store } from '@/store';
import { useAppDispatch, useAppSelector } from '@/hooks/redux.hooks';
import { getCurrentUser } from '@/store/auth.slice';
import { setConnected } from '@/store/socket.slice';
import { socketService } from '@/services/socket.service';

// Components
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import LoadingScreen from '@/components/LoadingScreen';

// Pages
import LoginPage from '@/pages/LoginPage';
import DashboardPage from '@/pages/DashboardPage';
import ConversationsPage from '@/pages/ConversationsPage';
import ChatPage from '@/pages/ChatPage';
import SettingsPage from '@/pages/SettingsPage';
import WhatsAppPage from '@/pages/WhatsAppPage';

const AppContent: React.FC = () => {
  const dispatch = useAppDispatch();
  const { isAuthenticated, isLoading, token } = useAppSelector(state => state.auth);
  const { theme } = useAppSelector(state => state.ui);

  const muiTheme = createTheme({
    palette: {
      mode: theme,
      primary: {
        main: '#1976d2',
      },
      secondary: {
        main: '#dc004e',
      },
    },
  });

  useEffect(() => {
    // Initialize user if token exists
    if (token && !isAuthenticated) {
      dispatch(getCurrentUser());
    }
  }, [dispatch, token, isAuthenticated]);

  useEffect(() => {
    // Setup socket connection when authenticated
    if (isAuthenticated && token) {
      // Socket event handlers
      socketService.on('connected', () => {
        dispatch(setConnected(true));
      });

      socketService.on('disconnected', () => {
        dispatch(setConnected(false));
      });

      socketService.on('error', (data) => {
        console.error('Socket error:', data);
        dispatch(setConnected(false));
      });

      // Authenticate with socket
      socketService.authenticate(token);

      return () => {
        // Cleanup socket listeners
        socketService.off('connected');
        socketService.off('disconnected');
        socketService.off('error');
      };
    }
  }, [dispatch, isAuthenticated, token]);

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <Router>
        <Routes>
          <Route 
            path="/login" 
            element={
              isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />
            } 
          />
          
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="conversations" element={<ConversationsPage />} />
            <Route path="chat/:conversationId" element={<ChatPage />} />
            <Route path="whatsapp" element={<WhatsAppPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          
          <Route 
            path="*" 
            element={<Navigate to={isAuthenticated ? "/dashboard" : "/login"} replace />} 
          />
        </Routes>
      </Router>
    </ThemeProvider>
  );
};

const App: React.FC = () => {
  return (
    <Provider store={store}>
      <SnackbarProvider 
        maxSnack={3}
        anchorOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
      >
        <AppContent />
      </SnackbarProvider>
    </Provider>
  );
};

export default App;