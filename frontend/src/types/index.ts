// User types
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'attendant';
  status: 'online' | 'offline' | 'busy';
  maxConcurrentChats: number;
  skills: string[];
  avatar?: string;
  createdAt: string;
  lastActivity?: string;
}

// Customer types
export interface Customer {
  id: string;
  whatsappId: string;
  name?: string;
  email?: string;
  phone?: string;
  profilePicUrl?: string;
  isBlocked: boolean;
  createdAt: string;
  lastActivity?: string;
}

// Message types
export interface Message {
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
  timestamp: string;
  isRead: boolean;
  readAt?: string;
}

// Conversation types
export interface Conversation {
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
  startedAt: string;
  assignedAt?: string;
  closedAt?: string;
  rating?: number;
  feedback?: string;
  tags?: string[];
  lastMessage?: Message;
  unreadCount?: number;
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Auth types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: User;
  token: string;
  refreshToken: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

// Chat types
export interface ChatState {
  conversations: Conversation[];
  activeConversation: Conversation | null;
  messages: Record<string, Message[]>;
  isLoading: boolean;
  error: string | null;
  totalConversations: number;
  currentPage: number;
  hasMoreConversations: boolean;
}

// Socket types
export interface SocketState {
  isConnected: boolean;
  error: string | null;
  typingUsers: Record<string, string[]>; // conversationId -> userNames[]
}

// UI types
export interface UIState {
  sidebarOpen: boolean;
  theme: 'light' | 'dark';
  notifications: Notification[];
}

export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  autoHide?: boolean;
}

// Filter types
export interface ChatFilters {
  status?: 'waiting' | 'active' | 'closed';
  priority?: 'low' | 'medium' | 'high';
  attendantId?: string;
  customerId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

// WhatsApp types
export interface WhatsAppState {
  isConnected: boolean;
  qrCode: string | null;
  needsQR: boolean;
  isLoading: boolean;
  error: string | null;
}

// Statistics types
export interface QueueStatistics {
  totalWaiting: number;
  averageWaitTime: number;
  totalActive: number;
  totalClosed: number;
  attendantsOnline: number;
  attendantsBusy: number;
}

export interface AttendantStats {
  id: string;
  name: string;
  email: string;
  status: string;
  activeChats: number;
  maxConcurrentChats: number;
  skills: string[];
  availability: number;
}

// Form types
export interface CreateUserForm {
  email: string;
  password: string;
  name: string;
  role: 'admin' | 'attendant';
  maxConcurrentChats?: number;
  skills?: string[];
}

export interface SendMessageForm {
  conversationId: string;
  content: string;
  messageType: 'text' | 'image' | 'document' | 'audio' | 'video';
  file?: File;
}

export interface CloseConversationForm {
  rating?: number;
  feedback?: string;
}

// File upload types
export interface FileUpload {
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  url?: string;
  error?: string;
}

// Route types
export interface RouteConfig {
  path: string;
  component: React.ComponentType;
  exact?: boolean;
  protected?: boolean;
  roles?: string[];
}

// Socket event types
export interface SocketEvents {
  // Client to Server
  authenticate: (data: { token: string }) => void;
  'join-conversation': (data: { conversationId: string }) => void;
  'leave-conversation': (data: { conversationId: string }) => void;
  'send-message': (data: {
    conversationId: string;
    content: string;
    messageType: string;
  }) => void;
  'typing-start': (data: { conversationId: string }) => void;
  'typing-stop': (data: { conversationId: string }) => void;
  'mark-read': (data: { conversationId: string; messageId: string }) => void;
  'update-status': (data: { status: 'online' | 'offline' | 'busy' }) => void;

  // Server to Client
  authenticated: (data: { user: User }) => void;
  'auth-error': (data: { message: string }) => void;
  'message-received': (data: Message) => void;
  'conversation-assigned': (data: { conversationId: string; timestamp: string }) => void;
  'conversation-queued': (data: Conversation) => void;
  'conversation-closed': (data: { conversationId: string; closedBy: string; closedAt: string }) => void;
  'user-typing': (data: {
    conversationId: string;
    userId: string;
    userName: string;
    isTyping: boolean;
  }) => void;
  'user-status-changed': (data: { userId: string; status: string; timestamp: string }) => void;
  'queue-updated': (data: { position: number; estimatedWait: number; timestamp: string }) => void;
  'joined-conversation': (data: { conversationId: string }) => void;
  'left-conversation': (data: { conversationId: string }) => void;
  notification: (data: Notification) => void;
  error: (data: { message: string }) => void;
}