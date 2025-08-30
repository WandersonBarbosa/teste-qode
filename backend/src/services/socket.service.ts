import { Server as SocketIOServer } from 'socket.io';
import type { Server as HTTPServer } from 'http';
import { authService } from './auth.service.js';
import { eq, and, desc } from 'drizzle-orm';
import { db } from '../db/connection.js';
import { 
  conversations, 
  messages, 
  users,
  customers,
  type Message,
  type MessageWithSender,
  type ConversationWithDetails 
} from '../db/schema.js';
import type { 
  SocketEvents, 
  AuthenticatedUser 
} from '../types/index.js';

interface SocketUser extends AuthenticatedUser {
  socketId: string;
  status: 'online' | 'offline' | 'busy';
}

interface AuthenticatedSocket {
  id: string;
  user?: SocketUser;
  join: (room: string) => void;
  leave: (room: string) => void;
  emit: (event: string, data: any) => void;
  broadcast: {
    to: (room: string) => {
      emit: (event: string, data: any) => void;
    };
  };
  to: (room: string) => {
    emit: (event: string, data: any) => void;
  };
}

export class SocketService {
  private io: SocketIOServer;
  private connectedUsers = new Map<string, SocketUser>();
  private userSockets = new Map<string, string>(); // userId -> socketId

  constructor(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"],
        credentials: true
      },
      transports: ['websocket', 'polling']
    });

    this.setupSocketHandlers();
  }

  /**
   * Setup Socket.IO event handlers
   */
  private setupSocketHandlers(): void {
    this.io.on('connection', (socket: AuthenticatedSocket) => {
      console.log(`Socket connected: ${socket.id}`);

      // Authentication middleware
      socket.on('authenticate', async (data: { token: string }) => {
        try {
          const payload = authService.verifyToken(data.token);
          const user = await authService.getUserById(payload.userId);
          
          if (!user) {
            socket.emit('auth-error', { message: 'User not found' });
            return;
          }

          // Store user info in socket
          socket.user = {
            userId: user.id,
            email: user.email,
            role: user.role,
            name: user.name,
            socketId: socket.id,
            status: user.status as 'online' | 'offline' | 'busy'
          };

          // Update connected users
          this.connectedUsers.set(socket.id, socket.user);
          this.userSockets.set(user.id, socket.id);

          // Join user to their personal room
          socket.join(`user:${user.id}`);
          
          // Join role-based rooms
          socket.join(`role:${user.role}`);

          // Update user status to online
          await authService.updateUserStatus(user.id, 'online');

          // Emit authentication success
          socket.emit('authenticated', { user: socket.user });

          // Notify other users about status change
          this.broadcastUserStatusChange(user.id, 'online');

          console.log(`User authenticated: ${user.name} (${user.email})`);
        } catch (error) {
          socket.emit('auth-error', { message: 'Invalid token' });
          console.error('Socket authentication error:', error);
        }
      });

      // Join conversation room
      socket.on('join-conversation', async (data: { conversationId: string }) => {
        if (!socket.user) {
          socket.emit('error', { message: 'Not authenticated' });
          return;
        }

        try {
          // Verify user has access to this conversation
          const hasAccess = await this.verifyConversationAccess(
            socket.user.userId, 
            data.conversationId
          );

          if (!hasAccess) {
            socket.emit('error', { message: 'Access denied to conversation' });
            return;
          }

          socket.join(`conversation:${data.conversationId}`);
          socket.emit('joined-conversation', { conversationId: data.conversationId });

          console.log(`User ${socket.user.name} joined conversation ${data.conversationId}`);
        } catch (error) {
          socket.emit('error', { message: 'Failed to join conversation' });
          console.error('Join conversation error:', error);
        }
      });

      // Leave conversation room
      socket.on('leave-conversation', (data: { conversationId: string }) => {
        socket.leave(`conversation:${data.conversationId}`);
        socket.emit('left-conversation', { conversationId: data.conversationId });
      });

      // Send message
      socket.on('send-message', async (data: {
        conversationId: string;
        content: string;
        messageType: 'text' | 'image' | 'document' | 'audio' | 'video';
        mediaUrl?: string;
        fileName?: string;
      }) => {
        if (!socket.user) {
          socket.emit('error', { message: 'Not authenticated' });
          return;
        }

        try {
          await this.handleSendMessage(socket, data);
        } catch (error) {
          socket.emit('error', { message: 'Failed to send message' });
          console.error('Send message error:', error);
        }
      });

      // Typing indicators
      socket.on('typing-start', (data: { conversationId: string }) => {
        if (!socket.user) return;

        socket.broadcast.to(`conversation:${data.conversationId}`).emit('user-typing', {
          conversationId: data.conversationId,
          userId: socket.user.userId,
          userName: socket.user.name,
          isTyping: true
        });
      });

      socket.on('typing-stop', (data: { conversationId: string }) => {
        if (!socket.user) return;

        socket.broadcast.to(`conversation:${data.conversationId}`).emit('user-typing', {
          conversationId: data.conversationId,
          userId: socket.user.userId,
          userName: socket.user.name,
          isTyping: false
        });
      });

      // Mark message as read
      socket.on('mark-read', async (data: { messageId: string; conversationId: string }) => {
        if (!socket.user) return;

        try {
          await this.markMessageAsRead(data.messageId, socket.user.userId);
          
          socket.broadcast.to(`conversation:${data.conversationId}`).emit('message-read', {
            messageId: data.messageId,
            readBy: socket.user.userId,
            readAt: new Date()
          });
        } catch (error) {
          console.error('Mark read error:', error);
        }
      });

      // Update user status
      socket.on('update-status', async (data: { status: 'online' | 'offline' | 'busy' }) => {
        if (!socket.user) return;

        try {
          await authService.updateUserStatus(socket.user.userId, data.status);
          socket.user.status = data.status;
          
          this.broadcastUserStatusChange(socket.user.userId, data.status);
        } catch (error) {
          console.error('Update status error:', error);
        }
      });

      // Handle disconnect
      socket.on('disconnect', async () => {
        if (socket.user) {
          console.log(`User disconnected: ${socket.user.name}`);
          
          // Remove from connected users
          this.connectedUsers.delete(socket.id);
          this.userSockets.delete(socket.user.userId);

          // Update user status to offline
          await authService.updateUserStatus(socket.user.userId, 'offline');
          
          // Notify other users about status change
          this.broadcastUserStatusChange(socket.user.userId, 'offline');
        }
      });
    });
  }

  /**
   * Handle sending a message
   */
  private async handleSendMessage(
    socket: AuthenticatedSocket, 
    data: {
      conversationId: string;
      content: string;
      messageType: 'text' | 'image' | 'document' | 'audio' | 'video';
      mediaUrl?: string;
      fileName?: string;
    }
  ): Promise<void> {
    if (!socket.user) return;

    try {
      // Verify conversation access
      const hasAccess = await this.verifyConversationAccess(
        socket.user.userId, 
        data.conversationId
      );

      if (!hasAccess) {
        socket.emit('error', { message: 'Access denied to conversation' });
        return;
      }

      // Save message to database
      const newMessage = await db.insert(messages).values({
        conversationId: data.conversationId,
        senderId: socket.user.userId,
        senderType: 'attendant',
        content: data.content,
        messageType: data.messageType,
        mediaUrl: data.mediaUrl,
        fileName: data.fileName,
        timestamp: new Date(),
        isRead: false
      }).returning();

      const savedMessage = newMessage[0]!;

      // Get conversation details to find WhatsApp chat ID
      const conversation = await db
        .select({
          whatsappChatId: conversations.whatsappChatId,
          customerId: conversations.customerId
        })
        .from(conversations)
        .where(eq(conversations.id, data.conversationId))
        .limit(1);

      if (conversation.length > 0) {
        const conv = conversation[0]!;
        
        // Send message to WhatsApp
        const whatsappService = (await import('./whatsapp.service.js')).getWhatsAppService();
        
        if (whatsappService.isWhatsAppConnected()) {
          const customerPhone = conv.whatsappChatId.replace('@s.whatsapp.net', '');
          await whatsappService.sendMessage(customerPhone, data.content, {
            type: data.messageType,
            mediaPath: data.mediaUrl
          });
        }
      }

      // Create message with sender info
      const messageWithSender: MessageWithSender = {
        id: savedMessage.id,
        conversationId: savedMessage.conversationId,
        whatsappMessageId: savedMessage.whatsappMessageId,
        senderId: savedMessage.senderId,
        senderType: savedMessage.senderType,
        senderName: socket.user.name,
        content: savedMessage.content,
        messageType: savedMessage.messageType,
        mediaUrl: savedMessage.mediaUrl,
        fileName: savedMessage.fileName,
        fileSize: savedMessage.fileSize,
        mimeType: savedMessage.mimeType,
        timestamp: savedMessage.timestamp,
        isRead: savedMessage.isRead,
        readAt: savedMessage.readAt
      };

      // Emit to conversation room
      this.io.to(`conversation:${data.conversationId}`).emit('message-received', messageWithSender);

      // Update conversation last activity
      await db
        .update(conversations)
        .set({ assignedAt: new Date() })
        .where(eq(conversations.id, data.conversationId));

    } catch (error) {
      console.error('Handle send message error:', error);
      throw error;
    }
  }

  /**
   * Verify if user has access to conversation
   */
  private async verifyConversationAccess(userId: string, conversationId: string): Promise<boolean> {
    try {
      const result = await db
        .select()
        .from(conversations)
        .innerJoin(users, eq(users.id, userId))
        .where(
          and(
            eq(conversations.id, conversationId),
            // Admin can access all, attendant can access assigned or unassigned
            users.role === 'admin' || 
            eq(conversations.attendantId, userId) ||
            conversations.attendantId === null
          )
        )
        .limit(1);

      return result.length > 0;
    } catch (error) {
      console.error('Verify conversation access error:', error);
      return false;
    }
  }

  /**
   * Mark message as read
   */
  private async markMessageAsRead(messageId: string, userId: string): Promise<void> {
    try {
      await db
        .update(messages)
        .set({
          isRead: true,
          readAt: new Date()
        })
        .where(eq(messages.id, messageId));
    } catch (error) {
      console.error('Mark message as read error:', error);
      throw error;
    }
  }

  /**
   * Broadcast user status change
   */
  private broadcastUserStatusChange(userId: string, status: string): void {
    this.io.emit('user-status-changed', {
      userId,
      status,
      timestamp: new Date()
    });
  }

  /**
   * Emit new message to conversation room
   */
  public emitNewMessage(conversationId: string, message: MessageWithSender): void {
    this.io.to(`conversation:${conversationId}`).emit('message-received', message);
  }

  /**
   * Emit conversation assignment
   */
  public emitConversationAssigned(conversationId: string, attendantId: string): void {
    this.io.to(`user:${attendantId}`).emit('conversation-assigned', {
      conversationId,
      timestamp: new Date()
    });
  }

  /**
   * Emit conversation to queue
   */
  public emitConversationQueued(conversation: ConversationWithDetails): void {
    this.io.to('role:attendant').emit('conversation-queued', conversation);
  }

  /**
   * Emit queue position update
   */
  public emitQueueUpdate(customerId: string, position: number, estimatedWait: number): void {
    this.io.to(`customer:${customerId}`).emit('queue-updated', {
      position,
      estimatedWait,
      timestamp: new Date()
    });
  }

  /**
   * Get connected users count
   */
  public getConnectedUsersCount(): number {
    return this.connectedUsers.size;
  }

  /**
   * Get connected attendants
   */
  public getConnectedAttendants(): SocketUser[] {
    return Array.from(this.connectedUsers.values())
      .filter(user => user.role === 'attendant' && user.status === 'online');
  }

  /**
   * Get user socket ID
   */
  public getUserSocketId(userId: string): string | undefined {
    return this.userSockets.get(userId);
  }

  /**
   * Send notification to user
   */
  public sendNotificationToUser(userId: string, notification: {
    type: 'info' | 'success' | 'warning' | 'error';
    title: string;
    message: string;
  }): void {
    const socketId = this.getUserSocketId(userId);
    if (socketId) {
      this.io.to(socketId).emit('notification', notification);
    }
  }

  /**
   * Broadcast notification to role
   */
  public broadcastNotificationToRole(role: string, notification: {
    type: 'info' | 'success' | 'warning' | 'error';
    title: string;
    message: string;
  }): void {
    this.io.to(`role:${role}`).emit('notification', notification);
  }
}

// Export singleton instance
let socketService: SocketService | null = null;

export const getSocketService = (server?: HTTPServer): SocketService => {
  if (!socketService && server) {
    socketService = new SocketService(server);
  }
  if (!socketService) {
    throw new Error('SocketService not initialized. Provide server instance.');
  }
  return socketService;
};

export { SocketService };