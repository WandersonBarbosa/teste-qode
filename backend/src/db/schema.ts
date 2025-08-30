import { pgTable, uuid, varchar, timestamp, integer, text, boolean, jsonb } from 'drizzle-orm/pg-core';
import { z } from 'zod';

// Users table (Attendants and Admins)
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  password: text('password').notNull(), // bcrypt hashed
  name: varchar('name', { length: 255 }).notNull(),
  role: varchar('role', { length: 20 }).notNull(), // 'admin' | 'attendant'
  status: varchar('status', { length: 20 }).default('offline'), // 'online' | 'offline' | 'busy'
  maxConcurrentChats: integer('max_concurrent_chats').default(5),
  skills: text('skills').array(), // ['technical', 'billing', 'general']
  avatar: text('avatar'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  lastActivity: timestamp('last_activity')
});

// Customers table
export const customers = pgTable('customers', {
  id: uuid('id').primaryKey().defaultRandom(),
  whatsappId: varchar('whatsapp_id', { length: 50 }).unique().notNull(), // WhatsApp number
  name: varchar('name', { length: 255 }),
  email: varchar('email', { length: 255 }),
  phone: varchar('phone', { length: 20 }),
  profilePicUrl: text('profile_pic_url'),
  isBlocked: boolean('is_blocked').default(false),
  metadata: jsonb('metadata'), // Additional customer data
  createdAt: timestamp('created_at').defaultNow(),
  lastActivity: timestamp('last_activity')
});

// Conversations table
export const conversations = pgTable('conversations', {
  id: uuid('id').primaryKey().defaultRandom(),
  customerId: uuid('customer_id').references(() => customers.id).notNull(),
  attendantId: uuid('attendant_id').references(() => users.id),
  whatsappChatId: varchar('whatsapp_chat_id', { length: 100 }).notNull(),
  status: varchar('status', { length: 20 }).default('waiting'), // 'waiting' | 'active' | 'closed'
  priority: varchar('priority', { length: 10 }).default('medium'), // 'low' | 'medium' | 'high'
  category: varchar('category', { length: 50 }),
  subject: varchar('subject', { length: 255 }),
  startedAt: timestamp('started_at').defaultNow(),
  assignedAt: timestamp('assigned_at'),
  closedAt: timestamp('closed_at'),
  rating: integer('rating'), // 1-5
  feedback: text('feedback'),
  tags: text('tags').array(),
  metadata: jsonb('metadata') // Additional conversation data
});

// Messages table
export const messages = pgTable('messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  conversationId: uuid('conversation_id').references(() => conversations.id).notNull(),
  whatsappMessageId: varchar('whatsapp_message_id', { length: 100 }),
  senderId: uuid('sender_id'), // Customer or User ID
  senderType: varchar('sender_type', { length: 20 }).notNull(), // 'customer' | 'attendant' | 'system'
  content: text('content'),
  messageType: varchar('message_type', { length: 20 }).notNull(), // 'text' | 'image' | 'document' | 'audio' | 'video'
  mediaUrl: text('media_url'),
  fileName: varchar('file_name', { length: 255 }),
  fileSize: integer('file_size'),
  mimeType: varchar('mime_type', { length: 100 }),
  timestamp: timestamp('timestamp').defaultNow(),
  isRead: boolean('is_read').default(false),
  readAt: timestamp('read_at'),
  metadata: jsonb('metadata') // Additional message data
});

// WhatsApp Sessions table
export const whatsappSessions = pgTable('whatsapp_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  sessionId: varchar('session_id', { length: 100 }).unique().notNull(),
  phoneNumber: varchar('phone_number', { length: 20 }),
  isConnected: boolean('is_connected').default(false),
  qrCode: text('qr_code'),
  sessionData: jsonb('session_data'), // Baileys session state
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  lastSeen: timestamp('last_seen')
});

// Quick Responses table
export const quickResponses = pgTable('quick_responses', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id),
  title: varchar('title', { length: 255 }).notNull(),
  content: text('content').notNull(),
  category: varchar('category', { length: 50 }),
  isGlobal: boolean('is_global').default(false), // Available to all attendants
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow()
});

// Chat Queue table
export const chatQueue = pgTable('chat_queue', {
  id: uuid('id').primaryKey().defaultRandom(),
  conversationId: uuid('conversation_id').references(() => conversations.id).notNull(),
  priority: integer('priority').default(0), // Higher number = higher priority
  waitingSince: timestamp('waiting_since').defaultNow(),
  estimatedWaitTime: integer('estimated_wait_time'), // in minutes
  metadata: jsonb('metadata')
});

// File Uploads table
export const fileUploads = pgTable('file_uploads', {
  id: uuid('id').primaryKey().defaultRandom(),
  messageId: uuid('message_id').references(() => messages.id),
  fileName: varchar('file_name', { length: 255 }).notNull(),
  originalName: varchar('original_name', { length: 255 }).notNull(),
  mimeType: varchar('mime_type', { length: 100 }).notNull(),
  fileSize: integer('file_size').notNull(),
  filePath: text('file_path').notNull(),
  uploadedBy: uuid('uploaded_by'),
  uploadedAt: timestamp('uploaded_at').defaultNow(),
  isActive: boolean('is_active').default(true)
});

// Export types for TypeScript
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Customer = typeof customers.$inferSelect;
export type NewCustomer = typeof customers.$inferInsert;
export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
export type WhatsAppSession = typeof whatsappSessions.$inferSelect;
export type NewWhatsAppSession = typeof whatsappSessions.$inferInsert;
export type QuickResponse = typeof quickResponses.$inferSelect;
export type NewQuickResponse = typeof quickResponses.$inferInsert;
export type ChatQueueItem = typeof chatQueue.$inferSelect;
export type NewChatQueueItem = typeof chatQueue.$inferInsert;
export type FileUpload = typeof fileUploads.$inferSelect;
export type NewFileUpload = typeof fileUploads.$inferInsert;

// Zod validation schemas
export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
  role: z.enum(['admin', 'attendant']),
  maxConcurrentChats: z.number().min(1).max(20).optional(),
  skills: z.array(z.string()).optional()
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export const customerSchema = z.object({
  whatsappId: z.string().min(10),
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional()
});

export const conversationSchema = z.object({
  customerId: z.string().uuid(),
  attendantId: z.string().uuid().optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  category: z.string().optional(),
  subject: z.string().optional()
});

export const messageSchema = z.object({
  conversationId: z.string().uuid(),
  content: z.string().optional(),
  messageType: z.enum(['text', 'image', 'document', 'audio', 'video']),
  mediaUrl: z.string().url().optional(),
  fileName: z.string().optional()
});

export const quickResponseSchema = z.object({
  title: z.string().min(1),
  content: z.string().min(1),
  category: z.string().optional(),
  isGlobal: z.boolean().optional()
});

export const updateUserStatusSchema = z.object({
  status: z.enum(['online', 'offline', 'busy'])
});

export const assignChatSchema = z.object({
  conversationId: z.string().uuid(),
  attendantId: z.string().uuid()
});

export const closeChatSchema = z.object({
  conversationId: z.string().uuid(),
  rating: z.number().min(1).max(5).optional(),
  feedback: z.string().optional()
});