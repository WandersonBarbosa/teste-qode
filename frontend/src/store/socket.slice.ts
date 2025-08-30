import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { SocketState } from '@/types';

const initialState: SocketState = {
  isConnected: false,
  error: null,
  typingUsers: {},
};

const socketSlice = createSlice({
  name: 'socket',
  initialState,
  reducers: {
    setConnected: (state, action: PayloadAction<boolean>) => {
      state.isConnected = action.payload;
      if (action.payload) {
        state.error = null;
      }
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    setTypingUser: (state, action: PayloadAction<{
      conversationId: string;
      userId: string;
      userName: string;
      isTyping: boolean;
    }>) => {
      const { conversationId, userId, userName, isTyping } = action.payload;
      
      if (!state.typingUsers[conversationId]) {
        state.typingUsers[conversationId] = [];
      }
      
      const existingIndex = state.typingUsers[conversationId].findIndex(
        user => user.includes(userId)
      );
      
      if (isTyping) {
        if (existingIndex === -1) {
          state.typingUsers[conversationId].push(`${userId}:${userName}`);
        }
      } else {
        if (existingIndex !== -1) {
          state.typingUsers[conversationId].splice(existingIndex, 1);
        }
      }
      
      // Clean up empty arrays
      if (state.typingUsers[conversationId].length === 0) {
        delete state.typingUsers[conversationId];
      }
    },
    clearTypingUsers: (state, action: PayloadAction<string>) => {
      delete state.typingUsers[action.payload];
    },
    reset: () => initialState,
  },
});

export const {
  setConnected,
  setError,
  setTypingUser,
  clearTypingUsers,
  reset,
} = socketSlice.actions;

export default socketSlice.reducer;