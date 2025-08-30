import { io, Socket } from 'socket.io-client';
import type { SocketEvents, Message, Conversation, User, Notification } from '@/types';

class SocketService {
  private socket: Socket | null = null;
  private isConnected = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  // Event callbacks
  private eventCallbacks: { [K in keyof SocketEvents]?: Function[] } = {};

  constructor() {
    this.connect();
  }

  connect(): void {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';
    
    this.socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      timeout: 20000,
      forceNew: true,
    });

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket?.id);
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.emit('connected', { socketId: this.socket?.id });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      this.isConnected = false;
      this.emit('disconnected', { reason });

      // Auto-reconnect for certain disconnect reasons
      if (reason === 'io server disconnect') {
        // Server initiated disconnect, don't reconnect automatically
        return;
      }

      this.handleReconnection();
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      this.emit('error', { message: error.message });
      this.handleReconnection();
    });

    // Auth events
    this.socket.on('authenticated', (data) => {
      console.log('Socket authenticated:', data);
      this.emit('authenticated', data);
    });

    this.socket.on('auth-error', (data) => {
      console.error('Socket auth error:', data);
      this.emit('auth-error', data);
    });

    // Message events
    this.socket.on('message-received', (data: Message) => {
      this.emit('message-received', data);
    });

    // Conversation events
    this.socket.on('conversation-assigned', (data) => {
      this.emit('conversation-assigned', data);
    });

    this.socket.on('conversation-queued', (data: Conversation) => {
      this.emit('conversation-queued', data);
    });

    this.socket.on('conversation-closed', (data) => {
      this.emit('conversation-closed', data);
    });

    this.socket.on('joined-conversation', (data) => {
      this.emit('joined-conversation', data);
    });

    this.socket.on('left-conversation', (data) => {
      this.emit('left-conversation', data);
    });

    // Typing events
    this.socket.on('user-typing', (data) => {
      this.emit('user-typing', data);
    });

    // Status events
    this.socket.on('user-status-changed', (data) => {
      this.emit('user-status-changed', data);
    });

    // Queue events
    this.socket.on('queue-updated', (data) => {
      this.emit('queue-updated', data);
    });

    // Notification events
    this.socket.on('notification', (data: Notification) => {
      this.emit('notification', data);
    });

    // Error events
    this.socket.on('error', (data) => {
      this.emit('error', data);
    });
  }

  private handleReconnection(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
      
      console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${delay}ms`);
      
      setTimeout(() => {
        this.socket?.connect();
      }, delay);
    } else {
      console.error('Max reconnection attempts reached');
      this.emit('reconnection-failed', {});
    }
  }

  // Authentication
  authenticate(token: string): void {
    this.socket?.emit('authenticate', { token });
  }

  // Conversation management
  joinConversation(conversationId: string): void {
    this.socket?.emit('join-conversation', { conversationId });
  }

  leaveConversation(conversationId: string): void {
    this.socket?.emit('leave-conversation', { conversationId });
  }

  // Message sending
  sendMessage(data: {
    conversationId: string;
    content: string;
    messageType: string;
  }): void {
    this.socket?.emit('send-message', data);
  }

  // Typing indicators
  startTyping(conversationId: string): void {
    this.socket?.emit('typing-start', { conversationId });
  }

  stopTyping(conversationId: string): void {
    this.socket?.emit('typing-stop', { conversationId });
  }

  // Mark message as read
  markAsRead(conversationId: string, messageId: string): void {
    this.socket?.emit('mark-read', { conversationId, messageId });
  }

  // Update user status
  updateStatus(status: 'online' | 'offline' | 'busy'): void {
    this.socket?.emit('update-status', { status });
  }

  // Event handling
  on<K extends keyof SocketEvents>(
    event: K,
    callback: SocketEvents[K]
  ): void {
    if (!this.eventCallbacks[event]) {
      this.eventCallbacks[event] = [];
    }
    this.eventCallbacks[event]!.push(callback as Function);
  }

  off<K extends keyof SocketEvents>(
    event: K,
    callback?: SocketEvents[K]
  ): void {
    if (!this.eventCallbacks[event]) return;

    if (callback) {
      const index = this.eventCallbacks[event]!.indexOf(callback as Function);
      if (index > -1) {
        this.eventCallbacks[event]!.splice(index, 1);
      }
    } else {
      this.eventCallbacks[event] = [];
    }
  }

  private emit<K extends keyof SocketEvents>(
    event: K,
    data: any
  ): void {
    if (this.eventCallbacks[event]) {
      this.eventCallbacks[event]!.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in socket event callback for ${event}:`, error);
        }
      });
    }
  }

  // Connection status
  isSocketConnected(): boolean {
    return this.isConnected && this.socket?.connected === true;
  }

  // Disconnect
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.isConnected = false;
    this.eventCallbacks = {};
  }

  // Reconnect manually
  reconnect(): void {
    this.disconnect();
    this.connect();
  }

  // Get socket ID
  getSocketId(): string | undefined {
    return this.socket?.id;
  }
}

// Export singleton instance
export const socketService = new SocketService();
export default socketService;