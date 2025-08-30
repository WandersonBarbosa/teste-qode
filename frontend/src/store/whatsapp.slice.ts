import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { apiService } from '@/services/api.service';
import type { WhatsAppState } from '@/types';

const initialState: WhatsAppState = {
  isConnected: false,
  qrCode: null,
  needsQR: false,
  isLoading: false,
  error: null,
};

// Async thunks
export const fetchWhatsAppStatus = createAsyncThunk<
  { isConnected: boolean; qrCode: string | null; needsQR: boolean },
  void,
  { rejectValue: string }
>('whatsapp/fetchStatus', async (_, { rejectWithValue }) => {
  try {
    const response = await apiService.get<{
      isConnected: boolean;
      qrCode: string | null;
      needsQR: boolean;
    }>('/api/whatsapp/status');

    if (!response.success) {
      throw new Error(response.error || 'Failed to fetch WhatsApp status');
    }

    return response.data!;
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to fetch WhatsApp status');
  }
});

export const getQRCode = createAsyncThunk<
  { qrCode: string | null; isConnected: boolean },
  void,
  { rejectValue: string }
>('whatsapp/getQRCode', async (_, { rejectWithValue }) => {
  try {
    const response = await apiService.get<{
      qrCode: string | null;
      isConnected: boolean;
    }>('/api/whatsapp/qr');

    if (!response.success) {
      throw new Error(response.error || 'Failed to get QR code');
    }

    return response.data!;
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to get QR code');
  }
});

export const connectWhatsApp = createAsyncThunk<
  void,
  void,
  { rejectValue: string }
>('whatsapp/connect', async (_, { rejectWithValue }) => {
  try {
    const response = await apiService.post('/api/whatsapp/connect');

    if (!response.success) {
      throw new Error(response.error || 'Failed to connect WhatsApp');
    }
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to connect WhatsApp');
  }
});

export const disconnectWhatsApp = createAsyncThunk<
  void,
  void,
  { rejectValue: string }
>('whatsapp/disconnect', async (_, { rejectWithValue }) => {
  try {
    const response = await apiService.delete('/api/whatsapp/disconnect');

    if (!response.success) {
      throw new Error(response.error || 'Failed to disconnect WhatsApp');
    }
  } catch (error) {
    return rejectWithValue(error instanceof Error ? error.message : 'Failed to disconnect WhatsApp');
  }
});

const whatsappSlice = createSlice({
  name: 'whatsapp',
  initialState,
  reducers: {
    setConnectionStatus: (state, action: PayloadAction<boolean>) => {
      state.isConnected = action.payload;
      if (action.payload) {
        state.qrCode = null;
        state.needsQR = false;
        state.error = null;
      }
    },
    setQRCode: (state, action: PayloadAction<string | null>) => {
      state.qrCode = action.payload;
      state.needsQR = action.payload !== null;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    reset: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      // Fetch WhatsApp status
      .addCase(fetchWhatsAppStatus.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchWhatsAppStatus.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isConnected = action.payload.isConnected;
        state.qrCode = action.payload.qrCode;
        state.needsQR = action.payload.needsQR;
        state.error = null;
      })
      .addCase(fetchWhatsAppStatus.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || 'Failed to fetch WhatsApp status';
      })
      
      // Get QR code
      .addCase(getQRCode.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(getQRCode.fulfilled, (state, action) => {
        state.isLoading = false;
        state.qrCode = action.payload.qrCode;
        state.isConnected = action.payload.isConnected;
        state.needsQR = !action.payload.isConnected && action.payload.qrCode !== null;
        state.error = null;
      })
      .addCase(getQRCode.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || 'Failed to get QR code';
      })
      
      // Connect WhatsApp
      .addCase(connectWhatsApp.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(connectWhatsApp.fulfilled, (state) => {
        state.isLoading = false;
        state.error = null;
      })
      .addCase(connectWhatsApp.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || 'Failed to connect WhatsApp';
      })
      
      // Disconnect WhatsApp
      .addCase(disconnectWhatsApp.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(disconnectWhatsApp.fulfilled, (state) => {
        state.isLoading = false;
        state.isConnected = false;
        state.qrCode = null;
        state.needsQR = false;
        state.error = null;
      })
      .addCase(disconnectWhatsApp.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload || 'Failed to disconnect WhatsApp';
      });
  },
});

export const {
  setConnectionStatus,
  setQRCode,
  setError,
  clearError,
  reset,
} = whatsappSlice.actions;

export default whatsappSlice.reducer;