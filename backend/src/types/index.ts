import { FastifyRequest } from 'fastify';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  role: string;
  name: string;
}

declare module 'fastify' {
  export interface FastifyRequest {
    user?: AuthenticatedUser;
  }
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ChatFilters {
  status?: 'waiting' | 'active' | 'closed';
  priority?: 'low' | 'medium' | 'high';
  attendantId?: string;
  customerId?: string;
  startDate?: string;
  endDate?: string;
}

export interface MessageWithSender {
  id: string;
  conversationId: string;
  whatsappMessageId?: string;
  senderId?: string;
  senderType: 'customer' | 'attendant' | 'system';
  senderName?: string;
  content?: string;
  messageType: 'text' | 'image' | 'document' | 'audio' | 'video';
  mediaUrl?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  timestamp: Date;
  isRead: boolean;
  readAt?: Date;
}

export interface ConversationWithDetails {
  id: string;
  customer: {
    id: string;
    whatsappId: string;
    name?: string;
    profilePicUrl?: string;
  };
  attendant?: {
    id: string;
    name: string;
    email: string;
  };
  whatsappChatId: string;
  status: 'waiting' | 'active' | 'closed';
  priority: 'low' | 'medium' | 'high';
  category?: string;
  subject?: string;
  startedAt: Date;
  assignedAt?: Date;
  closedAt?: Date;
  rating?: number;
  feedback?: string;
  tags?: string[];
  lastMessage?: MessageWithSender;
  unreadCount?: number;
}

export interface SocketEvents {
  // Client to Server
  'join-room': (data: { conversationId: string; userType: 'customer' | 'attendant' }) => void;
  'leave-room': (data: { conversationId: string }) => void;
  'send-message': (data: { conversationId: string; content: string; messageType: string }) => void;
  'typing-start': (data: { conversationId: string }) => void;
  'typing-stop': (data: { conversationId: string }) => void;
  'mark-read': (data: { conversationId: string; messageId: string }) => void;
  
  // Server to Client
  'message-received': (data: MessageWithSender) => void;
  'conversation-assigned': (data: ConversationWithDetails) => void;
  'conversation-closed': (data: { conversationId: string }) => void;
  'attendant-typing': (data: { conversationId: string; attendantName: string }) => void;
  'customer-typing': (data: { conversationId: string }) => void;
  'user-status-changed': (data: { userId: string; status: string }) => void;
  'queue-updated': (data: { position: number; estimatedWait: number }) => void;
}

export interface WhatsAppMessage {
  key: {
    id: string;
    fromMe: boolean;
    remoteJid: string;
  };
  message?: any;
  messageTimestamp?: number;
  pushName?: string;
}

export interface FileUploadData {
  fieldname: string;
  filename: string;
  encoding: string;
  mimetype: string;
  file: NodeJS.ReadableStream;
}