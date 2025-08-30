import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { apiService } from '@/services/api.service';
import type { ChatState, Conversation, Message, ChatFilters } from '@/types';

const initialState: ChatState = {
  conversations: [],
  activeConversation: null,
  messages: {},
  isLoading: false,
  error: null,
  totalConversations: 0,
  currentPage: 1,
  hasMoreConversations: true,
};

// Async thunks
export const fetchConversations = createAsyncThunk<
  { conversations: Conversation[]; total: number; page: number },
  { filters?: ChatFilters; page?: number; limit?: number },
  { rejectValue: string }
>('chat/fetchConversations', async ({ filters = {}, page = 1, limit = 20 }, { rejectWithValue }) => {
  try {
    const params = {
      ...filters,
      page,
      limit,
      sortBy: 'startedAt',
      sortOrder: 'desc',
    };

    const response = await apiService.get<{
      conversations: Conversation[];
      total: number;
      page: number;
      limit: number;
    }>('/api/chats', params);

    if (!response.success || !response.data) {
      throw new Error(response.error || 'Failed to fetch conversations');
    }

    return {
      conversations: response.data.conversations,
      total: response.data.total,
      page: response.data.page,
    };
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to fetch conversations');
  }
});

export const fetchConversationById = createAsyncThunk<
  Conversation,
  string,
  { rejectValue: string }
>('chat/fetchConversationById', async (conversationId, { rejectWithValue }) => {
  try {
    const response = await apiService.get<Conversation>(`/api/chats/${conversationId}`);

    if (!response.success || !response.data) {
      throw new Error(response.error || 'Failed to fetch conversation');
    }

    return response.data;
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to fetch conversation');
  }
});

export const fetchMessages = createAsyncThunk<
  { messages: Message[]; conversationId: string; total: number; page: number },
  { conversationId: string; page?: number; limit?: number },
  { rejectValue: string }
>('chat/fetchMessages', async ({ conversationId, page = 1, limit = 50 }, { rejectWithValue }) => {
  try {
    const response = await apiService.get<{
      messages: Message[];
      total: number;
      page: number;
      limit: number;
    }>(`/api/chats/${conversationId}/messages`, { page, limit });

    if (!response.success || !response.data) {
      throw new Error(response.error || 'Failed to fetch messages');
    }

    return {
      messages: response.data.messages,
      conversationId,
      total: response.data.total,
      page: response.data.page,
    };
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to fetch messages');
  }
});

export const assignConversation = createAsyncThunk<
  string,
  { conversationId: string; attendantId: string },
  { rejectValue: string }
>('chat/assignConversation', async ({ conversationId, attendantId }, { rejectWithValue }) => {
  try {
    const response = await apiService.put(`/api/chats/${conversationId}/assign`, {
      attendantId,
    });

    if (!response.success) {
      throw new Error(response.error || 'Failed to assign conversation');
    }

    return conversationId;
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to assign conversation');
  }
});

export const closeConversation = createAsyncThunk<
  string,
  { conversationId: string; rating?: number; feedback?: string },
  { rejectValue: string }
>('chat/closeConversation', async ({ conversationId, rating, feedback }, { rejectWithValue }) => {
  try {
    const response = await apiService.put(`/api/chats/${conversationId}/close`, {
      rating,
      feedback,
    });

    if (!response.success) {
      throw new Error(response.error || 'Failed to close conversation');
    }

    return conversationId;
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to close conversation');
  }
});

export const createConversation = createAsyncThunk<
  { conversationId: string },
  {
    customerId: string;
    whatsappChatId: string;
    priority?: 'low' | 'medium' | 'high';
    category?: string;
    subject?: string;
  },
  { rejectValue: string }
>('chat/createConversation', async (data, { rejectWithValue }) => {
  try {
    const response = await apiService.post<{ conversationId: string }>('/api/chats', data);

    if (!response.success || !response.data) {
      throw new Error(response.error || 'Failed to create conversation');
    }

    return response.data;
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to create conversation');
  }
});

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setActiveConversation: (state, action: PayloadAction<Conversation | null>) => {
      state.activeConversation = action.payload;
    },
    addMessage: (state, action: PayloadAction<Message>) => {
      const message = action.payload;
      const conversationId = message.conversationId;
      
      if (!state.messages[conversationId]) {
        state.messages[conversationId] = [];
      }
      
      // Check if message already exists
      const existingIndex = state.messages[conversationId].findIndex(m => m.id === message.id);
      if (existingIndex === -1) {
        state.messages[conversationId].push(message);
        
        // Sort messages by timestamp
        state.messages[conversationId].sort((a, b) => 
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );
      }

      // Update last message in conversation
      const convIndex = state.conversations.findIndex(c => c.id === conversationId);
      if (convIndex !== -1) {
        state.conversations[convIndex].lastMessage = message;
      }

      // Update active conversation if it matches
      if (state.activeConversation?.id === conversationId) {
        state.activeConversation.lastMessage = message;
      }
    },
    updateMessage: (state, action: PayloadAction<Partial<Message> & { id: string }>) => {
      const { id, conversationId, ...updates } = action.payload;
      
      if (conversationId && state.messages[conversationId]) {
        const messageIndex = state.messages[conversationId].findIndex(m => m.id === id);
        if (messageIndex !== -1) {
          state.messages[conversationId][messageIndex] = {
            ...state.messages[conversationId][messageIndex],
            ...updates,
          };
        }
      }
    },
    addConversation: (state, action: PayloadAction<Conversation>) => {
      const conversation = action.payload;
      const existingIndex = state.conversations.findIndex(c => c.id === conversation.id);
      
      if (existingIndex === -1) {
        state.conversations.unshift(conversation);
      } else {
        state.conversations[existingIndex] = conversation;
      }
    },
    updateConversation: (state, action: PayloadAction<Partial<Conversation> & { id: string }>) => {
      const { id, ...updates } = action.payload;
      
      const conversationIndex = state.conversations.findIndex(c => c.id === id);
      if (conversationIndex !== -1) {
        state.conversations[conversationIndex] = {
          ...state.conversations[conversationIndex],
          ...updates,
        };
      }

      // Update active conversation if it matches
      if (state.activeConversation?.id === id) {
        state.activeConversation = {
          ...state.activeConversation,
          ...updates,
        };
      }
    },
    removeConversation: (state, action: PayloadAction<string>) => {
      const conversationId = action.payload;
      state.conversations = state.conversations.filter(c => c.id !== conversationId);
      
      if (state.activeConversation?.id === conversationId) {
        state.activeConversation = null;
      }
      
      delete state.messages[conversationId];
    },
    clearMessages: (state, action: PayloadAction<string>) => {
      const conversationId = action.payload;
      state.messages[conversationId] = [];
    },
    clearError: (state) => {
      state.error = null;
    },
    resetChat: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      // Fetch conversations
      .addCase(fetchConversations.pending, (state, action) => {
        // Only show loading on first page
        if (action.meta.arg.page === 1) {
          state.isLoading = true;
        }
        state.error = null;
      })
      .addCase(fetchConversations.fulfilled, (state, action) => {
        state.isLoading = false;
        const { conversations, total, page } = action.payload;
        
        if (page === 1) {
          state.conversations = conversations;
        } else {
          // Append to existing conversations for pagination
          state.conversations = [...state.conversations, ...conversations];
        }
        
        state.totalConversations = total;
        state.currentPage = page;
        state.hasMoreConversations = state.conversations.length < total;
      })
      .addCase(fetchConversations.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || 'Failed to fetch conversations';
      })
      
      // Fetch conversation by ID
      .addCase(fetchConversationById.fulfilled, (state, action) => {
        const conversation = action.payload;
        state.activeConversation = conversation;
        
        // Update in conversations list if exists
        const index = state.conversations.findIndex(c => c.id === conversation.id);
        if (index !== -1) {
          state.conversations[index] = conversation;
        }
      })
      
      // Fetch messages
      .addCase(fetchMessages.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        state.isLoading = false;
        const { messages, conversationId, page } = action.payload;
        
        if (page === 1) {
          state.messages[conversationId] = messages;
        } else {
          // Prepend for pagination (older messages)
          state.messages[conversationId] = [
            ...messages,
            ...(state.messages[conversationId] || []),
          ];
        }
      })
      .addCase(fetchMessages.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || 'Failed to fetch messages';
      })
      
      // Assign conversation
      .addCase(assignConversation.fulfilled, (state, action) => {
        const conversationId = action.payload;
        const conversationIndex = state.conversations.findIndex(c => c.id === conversationId);
        
        if (conversationIndex !== -1) {
          state.conversations[conversationIndex].status = 'active';
          state.conversations[conversationIndex].assignedAt = new Date().toISOString();
        }
        
        if (state.activeConversation?.id === conversationId) {
          state.activeConversation.status = 'active';
          state.activeConversation.assignedAt = new Date().toISOString();
        }
      })
      
      // Close conversation
      .addCase(closeConversation.fulfilled, (state, action) => {
        const conversationId = action.payload;
        const conversationIndex = state.conversations.findIndex(c => c.id === conversationId);
        
        if (conversationIndex !== -1) {
          state.conversations[conversationIndex].status = 'closed';
          state.conversations[conversationIndex].closedAt = new Date().toISOString();
        }
        
        if (state.activeConversation?.id === conversationId) {
          state.activeConversation.status = 'closed';
          state.activeConversation.closedAt = new Date().toISOString();
        }
      });
  },
});

export const {
  setActiveConversation,
  addMessage,
  updateMessage,
  addConversation,
  updateConversation,
  removeConversation,
  clearMessages,
  clearError,
  resetChat,
} = chatSlice.actions;

export default chatSlice.reducer;