import { 
  makeWASocket, 
  DisconnectReason, 
  useMultiFileAuthState,
  downloadMediaMessage,
  MessageUpsertType,
  WASocket,
  BinaryNode,
  ConnectionState
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import QRCode from 'qrcode';
import path from 'path';
import fs from 'fs/promises';
import { eq } from 'drizzle-orm';
import { db } from '../db/connection.js';
import { 
  whatsappSessions, 
  customers, 
  conversations, 
  messages,
  type NewCustomer,
  type NewConversation,
  type NewMessage 
} from '../db/schema.js';
import type { WhatsAppMessage } from '../types/index.js';

export interface WhatsAppConfig {
  sessionId: string;
  printQRInTerminal?: boolean;
  logLevel?: 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal' | 'silent';
}

export class WhatsAppService {
  private sock: WASocket | null = null;
  private qrCode: string | null = null;
  private sessionId: string;
  private isConnected = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private logger: pino.Logger;

  constructor(config: WhatsAppConfig) {
    this.sessionId = config.sessionId;
    this.logger = pino({ 
      level: config.logLevel || 'info',
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true
        }
      }
    });
  }

  /**
   * Initialize WhatsApp connection
   */
  async initialize(): Promise<void> {
    try {
      const sessionsDir = path.join(process.cwd(), 'sessions');
      const sessionPath = path.join(sessionsDir, this.sessionId);

      // Ensure sessions directory exists
      await fs.mkdir(sessionsDir, { recursive: true });

      // Load auth state
      const { state, saveCreds } = await useMultiFileAuthState(sessionPath);

      // Create socket
      this.sock = makeWASocket({
        auth: state,
        printQRInTerminal: false,
        logger: this.logger.child({ module: 'baileys' }),
        browser: ['Multi-Attendant Chatbot', 'Chrome', '1.0.0'],
        defaultQueryTimeoutMs: 60000,
        keepAliveIntervalMs: 30000,
        connectTimeoutMs: 60000,
        emitOwnEvents: true,
        getMessage: async (key) => {
          // Handle message retrieval for edits/replies
          return { conversation: '' };
        }
      });

      // Handle connection updates
      this.sock.ev.on('connection.update', this.handleConnectionUpdate.bind(this));
      
      // Handle incoming messages
      this.sock.ev.on('messages.upsert', this.handleIncomingMessages.bind(this));
      
      // Save credentials
      this.sock.ev.on('creds.update', saveCreds);

      // Handle group updates (if needed)
      this.sock.ev.on('groups.update', this.handleGroupUpdates.bind(this));

      // Handle contacts update
      this.sock.ev.on('contacts.update', this.handleContactsUpdate.bind(this));

      this.logger.info(`WhatsApp service initialized for session: ${this.sessionId}`);

    } catch (error) {
      this.logger.error('Failed to initialize WhatsApp service:', error);
      throw new Error('WhatsApp initialization failed');
    }
  }

  /**
   * Handle connection state updates
   */
  private async handleConnectionUpdate(update: Partial<ConnectionState>): Promise<void> {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      this.logger.info('QR Code received, generating...');
      this.qrCode = await QRCode.toDataURL(qr);
      await this.saveSessionData({ qrCode: this.qrCode });
    }

    if (connection === 'close') {
      const shouldReconnect = (lastDisconnect?.error as Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
      
      this.logger.info('Connection closed due to:', lastDisconnect?.error);
      this.isConnected = false;
      await this.updateConnectionStatus(false);

      if (shouldReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
        this.reconnectAttempts++;
        this.logger.info(`Reconnecting... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
        
        setTimeout(() => {
          this.initialize().catch(error => {
            this.logger.error('Reconnection failed:', error);
          });
        }, 5000 * this.reconnectAttempts); // Exponential backoff
      } else {
        this.logger.error('Max reconnection attempts reached or logged out');
      }
    } else if (connection === 'open') {
      this.logger.info('WhatsApp connection opened successfully');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.qrCode = null;
      
      await this.updateConnectionStatus(true);
      await this.saveSessionData({ 
        isConnected: true, 
        qrCode: null,
        phoneNumber: this.sock?.user?.id?.split(':')[0] || null
      });
    }
  }

  /**
   * Handle incoming messages
   */
  private async handleIncomingMessages(m: { messages: any[]; type: MessageUpsertType }): Promise<void> {
    try {
      for (const message of m.messages) {
        if (!message.key.fromMe && message.message) {
          await this.processIncomingMessage(message);
        }
      }
    } catch (error) {
      this.logger.error('Error handling incoming messages:', error);
    }
  }

  /**
   * Process individual incoming message
   */
  private async processIncomingMessage(message: any): Promise<void> {
    try {
      const remoteJid = message.key.remoteJid;
      const messageId = message.key.id;
      const timestamp = message.messageTimestamp ? new Date(message.messageTimestamp * 1000) : new Date();
      
      // Extract sender phone number
      const senderPhone = remoteJid?.replace('@s.whatsapp.net', '') || '';
      
      // Get or create customer
      const customer = await this.getOrCreateCustomer({
        whatsappId: senderPhone,
        name: message.pushName || undefined
      });

      // Get or create conversation
      const conversation = await this.getOrCreateConversation(customer.id, remoteJid!);

      // Process message content
      const messageData = await this.extractMessageContent(message);

      // Save message to database
      const newMessage: NewMessage = {
        conversationId: conversation.id,
        whatsappMessageId: messageId,
        senderId: customer.id,
        senderType: 'customer',
        content: messageData.text,
        messageType: messageData.type,
        mediaUrl: messageData.mediaUrl,
        fileName: messageData.fileName,
        fileSize: messageData.fileSize,
        mimeType: messageData.mimeType,
        timestamp,
        isRead: false
      };

      const savedMessage = await db.insert(messages).values(newMessage).returning();

      this.logger.info(`Message saved: ${messageId} from ${senderPhone}`);

      // Emit to Socket.IO for real-time updates
      // This will be implemented in the Socket.IO service
      // socketService.emitNewMessage(conversation.id, savedMessage[0]);

    } catch (error) {
      this.logger.error('Error processing incoming message:', error);
    }
  }

  /**
   * Extract message content based on type
   */
  private async extractMessageContent(message: any): Promise<{
    text?: string;
    type: 'text' | 'image' | 'document' | 'audio' | 'video';
    mediaUrl?: string;
    fileName?: string;
    fileSize?: number;
    mimeType?: string;
  }> {
    const messageContent = message.message;

    if (messageContent.conversation) {
      return {
        text: messageContent.conversation,
        type: 'text'
      };
    }

    if (messageContent.extendedTextMessage) {
      return {
        text: messageContent.extendedTextMessage.text,
        type: 'text'
      };
    }

    if (messageContent.imageMessage) {
      const media = await this.downloadMedia(message);
      return {
        text: messageContent.imageMessage.caption,
        type: 'image',
        mediaUrl: media?.path,
        fileName: media?.fileName,
        fileSize: media?.fileSize,
        mimeType: messageContent.imageMessage.mimetype
      };
    }

    if (messageContent.documentMessage) {
      const media = await this.downloadMedia(message);
      return {
        text: messageContent.documentMessage.caption,
        type: 'document',
        mediaUrl: media?.path,
        fileName: messageContent.documentMessage.fileName || media?.fileName,
        fileSize: messageContent.documentMessage.fileLength,
        mimeType: messageContent.documentMessage.mimetype
      };
    }

    if (messageContent.audioMessage) {
      const media = await this.downloadMedia(message);
      return {
        type: 'audio',
        mediaUrl: media?.path,
        fileName: media?.fileName,
        fileSize: media?.fileSize,
        mimeType: messageContent.audioMessage.mimetype
      };
    }

    if (messageContent.videoMessage) {
      const media = await this.downloadMedia(message);
      return {
        text: messageContent.videoMessage.caption,
        type: 'video',
        mediaUrl: media?.path,
        fileName: media?.fileName,
        fileSize: media?.fileSize,
        mimeType: messageContent.videoMessage.mimetype
      };
    }

    return {
      text: '[Unsupported message type]',
      type: 'text'
    };
  }

  /**
   * Download media from WhatsApp message
   */
  private async downloadMedia(message: any): Promise<{ path: string; fileName: string; fileSize: number } | null> {
    try {
      if (!this.sock) return null;

      const buffer = await downloadMediaMessage(message, 'buffer', {});
      if (!buffer) return null;

      // Create uploads directory
      const uploadsDir = path.join(process.cwd(), 'uploads', 'whatsapp');
      await fs.mkdir(uploadsDir, { recursive: true });

      // Generate unique filename
      const timestamp = Date.now();
      const messageId = message.key.id;
      const extension = this.getFileExtension(message);
      const fileName = `${messageId}_${timestamp}${extension}`;
      const filePath = path.join(uploadsDir, fileName);

      // Save file
      await fs.writeFile(filePath, buffer);

      return {
        path: `/uploads/whatsapp/${fileName}`,
        fileName,
        fileSize: buffer.length
      };
    } catch (error) {
      this.logger.error('Error downloading media:', error);
      return null;
    }
  }

  /**
   * Get file extension based on message type
   */
  private getFileExtension(message: any): string {
    const messageContent = message.message;
    
    if (messageContent.imageMessage) {
      const mimetype = messageContent.imageMessage.mimetype;
      if (mimetype?.includes('jpeg')) return '.jpg';
      if (mimetype?.includes('png')) return '.png';
      return '.jpg';
    }
    
    if (messageContent.documentMessage) {
      const fileName = messageContent.documentMessage.fileName;
      if (fileName) {
        const lastDot = fileName.lastIndexOf('.');
        return lastDot > -1 ? fileName.substring(lastDot) : '';
      }
    }
    
    if (messageContent.audioMessage) return '.mp3';
    if (messageContent.videoMessage) return '.mp4';
    
    return '';
  }

  /**
   * Get or create customer
   */
  private async getOrCreateCustomer(customerData: { whatsappId: string; name?: string }): Promise<{ id: string; whatsappId: string }> {
    try {
      // Try to find existing customer
      const existingCustomer = await db
        .select()
        .from(customers)
        .where(eq(customers.whatsappId, customerData.whatsappId))
        .limit(1);

      if (existingCustomer.length > 0) {
        const customer = existingCustomer[0]!;
        
        // Update last activity and name if provided
        await db
          .update(customers)
          .set({ 
            lastActivity: new Date(),
            ...(customerData.name && { name: customerData.name })
          })
          .where(eq(customers.id, customer.id));

        return { id: customer.id, whatsappId: customer.whatsappId };
      }

      // Create new customer
      const newCustomer: NewCustomer = {
        whatsappId: customerData.whatsappId,
        name: customerData.name,
        createdAt: new Date(),
        lastActivity: new Date()
      };

      const createdCustomer = await db.insert(customers).values(newCustomer).returning();
      const customer = createdCustomer[0]!;

      return { id: customer.id, whatsappId: customer.whatsappId };
    } catch (error) {
      this.logger.error('Error getting or creating customer:', error);
      throw error;
    }
  }

  /**
   * Get or create conversation
   */
  private async getOrCreateConversation(customerId: string, whatsappChatId: string): Promise<{ id: string }> {
    try {
      // Try to find active conversation
      const existingConversation = await db
        .select()
        .from(conversations)
        .where(eq(conversations.customerId, customerId))
        .where(eq(conversations.status, 'waiting'))
        .limit(1);

      if (existingConversation.length > 0) {
        return { id: existingConversation[0]!.id };
      }

      // Create new conversation
      const newConversation: NewConversation = {
        customerId,
        whatsappChatId,
        status: 'waiting',
        priority: 'medium',
        startedAt: new Date()
      };

      const createdConversation = await db.insert(conversations).values(newConversation).returning();
      
      return { id: createdConversation[0]!.id };
    } catch (error) {
      this.logger.error('Error getting or creating conversation:', error);
      throw error;
    }
  }

  /**
   * Send message to WhatsApp
   */
  async sendMessage(to: string, content: string, options?: { 
    type?: 'text' | 'image' | 'document'; 
    mediaPath?: string;
    caption?: string;
  }): Promise<{ messageId: string } | null> {
    try {
      if (!this.sock || !this.isConnected) {
        throw new Error('WhatsApp not connected');
      }

      const jid = `${to}@s.whatsapp.net`;
      let sentMessage;

      if (options?.type === 'image' && options.mediaPath) {
        sentMessage = await this.sock.sendMessage(jid, {
          image: { url: options.mediaPath },
          caption: options.caption || content
        });
      } else if (options?.type === 'document' && options.mediaPath) {
        sentMessage = await this.sock.sendMessage(jid, {
          document: { url: options.mediaPath },
          caption: options.caption || content,
          fileName: path.basename(options.mediaPath)
        });
      } else {
        sentMessage = await this.sock.sendMessage(jid, {
          text: content
        });
      }

      return { messageId: sentMessage?.key.id || '' };
    } catch (error) {
      this.logger.error('Error sending message:', error);
      return null;
    }
  }

  /**
   * Get QR code for connection
   */
  getQRCode(): string | null {
    return this.qrCode;
  }

  /**
   * Check if WhatsApp is connected
   */
  isWhatsAppConnected(): boolean {
    return this.isConnected;
  }

  /**
   * Disconnect WhatsApp
   */
  async disconnect(): Promise<void> {
    try {
      if (this.sock) {
        await this.sock.logout();
        this.sock = null;
      }
      
      this.isConnected = false;
      this.qrCode = null;
      
      await this.updateConnectionStatus(false);
      
      this.logger.info('WhatsApp disconnected');
    } catch (error) {
      this.logger.error('Error disconnecting WhatsApp:', error);
    }
  }

  /**
   * Handle group updates
   */
  private handleGroupUpdates(updates: any[]): void {
    // Handle group updates if needed
    this.logger.debug('Group updates received:', updates.length);
  }

  /**
   * Handle contacts update
   */
  private handleContactsUpdate(updates: any[]): void {
    // Handle contacts update if needed
    this.logger.debug('Contacts updated:', updates.length);
  }

  /**
   * Save session data to database
   */
  private async saveSessionData(data: {
    qrCode?: string | null;
    isConnected?: boolean;
    phoneNumber?: string | null;
  }): Promise<void> {
    try {
      // Check if session exists
      const existingSession = await db
        .select()
        .from(whatsappSessions)
        .where(eq(whatsappSessions.sessionId, this.sessionId))
        .limit(1);

      if (existingSession.length > 0) {
        // Update existing session
        await db
          .update(whatsappSessions)
          .set({
            ...data,
            updatedAt: new Date(),
            lastSeen: new Date()
          })
          .where(eq(whatsappSessions.sessionId, this.sessionId));
      } else {
        // Create new session
        await db.insert(whatsappSessions).values({
          sessionId: this.sessionId,
          qrCode: data.qrCode || null,
          isConnected: data.isConnected || false,
          phoneNumber: data.phoneNumber || null,
          createdAt: new Date(),
          updatedAt: new Date(),
          lastSeen: new Date()
        });
      }
    } catch (error) {
      this.logger.error('Error saving session data:', error);
    }
  }

  /**
   * Update connection status in database
   */
  private async updateConnectionStatus(isConnected: boolean): Promise<void> {
    try {
      await db
        .update(whatsappSessions)
        .set({
          isConnected,
          updatedAt: new Date(),
          lastSeen: new Date()
        })
        .where(eq(whatsappSessions.sessionId, this.sessionId));
    } catch (error) {
      this.logger.error('Error updating connection status:', error);
    }
  }
}

// Export singleton instance
let whatsappService: WhatsAppService | null = null;

export const getWhatsAppService = (config?: WhatsAppConfig): WhatsAppService => {
  if (!whatsappService) {
    whatsappService = new WhatsAppService(config || {
      sessionId: process.env.WHATSAPP_SESSION_ID || 'main-session',
      logLevel: 'info'
    });
  }
  return whatsappService;
};

export { WhatsAppService };