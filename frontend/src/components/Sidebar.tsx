import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Divider,
  Box,
  Chip,
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  Chat as ChatIcon,
  WhatsApp as WhatsAppIcon,
  Settings as SettingsIcon,
  AdminPanelSettings as AdminIcon,
} from '@mui/icons-material';

import { useAppSelector } from '@/hooks/redux.hooks';

const drawerWidth = 240;

const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { sidebarOpen } = useAppSelector(state => state.ui);
  const { user } = useAppSelector(state => state.auth);
  const { isConnected: socketConnected } = useAppSelector(state => state.socket);
  const { isConnected: whatsappConnected } = useAppSelector(state => state.whatsapp);

  const menuItems = [
    {
      text: 'Dashboard',
      icon: <DashboardIcon />,
      path: '/dashboard',
      roles: ['admin', 'attendant'],
    },
    {
      text: 'Conversations',
      icon: <ChatIcon />,
      path: '/conversations',
      roles: ['admin', 'attendant'],
    },
    {
      text: 'WhatsApp',
      icon: <WhatsAppIcon />,
      path: '/whatsapp',
      roles: ['admin'],
    },
    {
      text: 'Settings',
      icon: <SettingsIcon />,
      path: '/settings',
      roles: ['admin', 'attendant'],
    },
  ];

  const filteredMenuItems = menuItems.filter(item => 
    user && item.roles.includes(user.role)
  );

  const handleItemClick = (path: string) => {
    navigate(path);
  };

  return (
    <Drawer
      variant="persistent"
      open={sidebarOpen}
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: drawerWidth,
          boxSizing: 'border-box',
        },
      }}
    >
      <Toolbar />
      
      <Box sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Chip
            label={socketConnected ? 'Socket Connected' : 'Socket Disconnected'}
            color={socketConnected ? 'success' : 'error'}
            size="small"
          />
          
          {user?.role === 'admin' && (
            <Chip
              label={whatsappConnected ? 'WhatsApp Connected' : 'WhatsApp Disconnected'}
              color={whatsappConnected ? 'success' : 'warning'}
              size="small"
            />
          )}
        </Box>
      </Box>
      
      <Divider />
      
      <List>
        {filteredMenuItems.map((item) => (
          <ListItem key={item.text} disablePadding>
            <ListItemButton
              selected={location.pathname === item.path}
              onClick={() => handleItemClick(item.path)}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.text} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Drawer>
  );
};

export default Sidebar;