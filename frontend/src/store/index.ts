import { configureStore } from '@reduxjs/toolkit';
import authReducer from './auth.slice';
import chatReducer from './chat.slice';
import socketReducer from './socket.slice';
import uiReducer from './ui.slice';
import whatsappReducer from './whatsapp.slice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    chat: chatReducer,
    socket: socketReducer,
    ui: uiReducer,
    whatsapp: whatsappReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['socket/setSocket'],
        ignoredPaths: ['socket.socket'],
      },
    }),
  devTools: import.meta.env.DEV,
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;