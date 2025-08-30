import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { apiService } from '@/services/api.service';
import { socketService } from '@/services/socket.service';
import type { AuthState, User, LoginRequest, LoginResponse } from '@/types';

const initialState: AuthState = {
  user: null,
  token: localStorage.getItem('token'),
  refreshToken: localStorage.getItem('refreshToken'),
  isAuthenticated: !!localStorage.getItem('token'),
  isLoading: false,
  error: null,
};

// Async thunks
export const login = createAsyncThunk<
  LoginResponse,
  LoginRequest,
  { rejectValue: string }
>('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    const response = await apiService.post<LoginResponse>('/api/auth/login', credentials);
    
    if (!response.success || !response.data) {
      throw new Error(response.error || 'Login failed');
    }

    // Store tokens
    localStorage.setItem('token', response.data.token);
    localStorage.setItem('refreshToken', response.data.refreshToken);

    // Set token in API service
    apiService.setAuthToken(response.data.token);

    // Authenticate with socket
    socketService.authenticate(response.data.token);

    return response.data;
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Login failed');
  }
});

export const logout = createAsyncThunk<void, void, { rejectValue: string }>(
  'auth/logout',
  async (_, { rejectWithValue }) => {
    try {
      await apiService.post('/api/auth/logout');
    } catch (error) {
      // Continue with logout even if API call fails
      console.warn('Logout API call failed:', error);
    } finally {
      // Clear local storage and disconnect socket
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      apiService.removeAuthToken();
      socketService.disconnect();
    }
  }
);

export const refreshToken = createAsyncThunk<
  string,
  void,
  { rejectValue: string }
>('auth/refreshToken', async (_, { getState, rejectWithValue }) => {
  try {
    const { auth } = getState() as { auth: AuthState };
    
    if (!auth.refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await apiService.post<{ token: string; refreshToken: string }>(
      '/api/auth/refresh',
      { refreshToken: auth.refreshToken }
    );

    if (!response.success || !response.data) {
      throw new Error(response.error || 'Token refresh failed');
    }

    // Update stored tokens
    localStorage.setItem('token', response.data.token);
    localStorage.setItem('refreshToken', response.data.refreshToken);

    // Set new token in API service
    apiService.setAuthToken(response.data.token);

    return response.data.token;
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Token refresh failed');
  }
});

export const getCurrentUser = createAsyncThunk<
  User,
  void,
  { rejectValue: string }
>('auth/getCurrentUser', async (_, { rejectWithValue }) => {
  try {
    const response = await apiService.get<User>('/api/auth/me');
    
    if (!response.success || !response.data) {
      throw new Error(response.error || 'Failed to get user info');
    }

    return response.data;
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to get user info');
  }
});

export const updateUserStatus = createAsyncThunk<
  'online' | 'offline' | 'busy',
  'online' | 'offline' | 'busy',
  { rejectValue: string }
>('auth/updateUserStatus', async (status, { rejectWithValue }) => {
  try {
    const response = await apiService.put('/api/auth/status', { status });
    
    if (!response.success) {
      throw new Error(response.error || 'Failed to update status');
    }

    // Update status via socket
    socketService.updateStatus(status);

    return status;
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to update status');
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
    },
    updateUser: (state, action: PayloadAction<Partial<User>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
      }
    },
    setTokens: (state, action: PayloadAction<{ token: string; refreshToken: string }>) => {
      state.token = action.payload.token;
      state.refreshToken = action.payload.refreshToken;
      state.isAuthenticated = true;
    },
    clearAuth: (state) => {
      state.user = null;
      state.token = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Login
      .addCase(login.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.refreshToken = action.payload.refreshToken;
        state.isAuthenticated = true;
        state.error = null;
      })
      .addCase(login.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || 'Login failed';
        state.isAuthenticated = false;
      })
      
      // Logout
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.refreshToken = null;
        state.isAuthenticated = false;
        state.error = null;
      })
      
      // Refresh token
      .addCase(refreshToken.fulfilled, (state, action) => {
        state.token = action.payload;
      })
      .addCase(refreshToken.rejected, (state) => {
        state.user = null;
        state.token = null;
        state.refreshToken = null;
        state.isAuthenticated = false;
      })
      
      // Get current user
      .addCase(getCurrentUser.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(getCurrentUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(getCurrentUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || 'Failed to get user info';
        state.isAuthenticated = false;
      })
      
      // Update user status
      .addCase(updateUserStatus.fulfilled, (state, action) => {
        if (state.user) {
          state.user.status = action.payload;
        }
      });
  },
});

export const { clearError, setUser, updateUser, setTokens, clearAuth } = authSlice.actions;
export default authSlice.reducer;