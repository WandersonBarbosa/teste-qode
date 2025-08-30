import { eq, and, desc, asc, count, sql, isNull } from 'drizzle-orm';
import { db } from '../db/connection.js';
import { 
  conversations, 
  messages, 
  users, 
  customers,
  chatQueue,
  type Conversation,
  type NewConversation,
  type ConversationWithDetails,
  type ChatQueueItem,
  type NewChatQueueItem 
} from '../db/schema.js';
import { getSocketService } from './socket.service.js';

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
  availability: number; // percentage based on active chats vs max
}

export class ChatService {
  private queueCheckInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.startQueueProcessor();
  }

  /**
   * Start the queue processor to assign chats automatically
   */
  private startQueueProcessor(): void {
    // Check queue every 30 seconds
    this.queueCheckInterval = setInterval(async () => {
      try {
        await this.processQueue();
      } catch (error) {
        console.error('Queue processor error:', error);
      }
    }, 30000);
  }

  /**
   * Stop the queue processor
   */
  public stopQueueProcessor(): void {
    if (this.queueCheckInterval) {
      clearInterval(this.queueCheckInterval);
      this.queueCheckInterval = null;
    }
  }

  /**
   * Get conversations with filters and pagination
   */
  async getConversations(filters: {
    status?: 'waiting' | 'active' | 'closed';
    attendantId?: string;
    customerId?: string;
    priority?: 'low' | 'medium' | 'high';
    page?: number;
    limit?: number;
    sortBy?: 'startedAt' | 'priority' | 'status';
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ conversations: ConversationWithDetails[]; total: number }> {
    try {
      const page = filters.page || 1;
      const limit = filters.limit || 20;
      const offset = (page - 1) * limit;
      const sortBy = filters.sortBy || 'startedAt';
      const sortOrder = filters.sortOrder || 'desc';

      // Build where conditions
      const whereConditions = [];
      
      if (filters.status) {
        whereConditions.push(eq(conversations.status, filters.status));
      }
      
      if (filters.attendantId) {
        whereConditions.push(eq(conversations.attendantId, filters.attendantId));
      }
      
      if (filters.customerId) {
        whereConditions.push(eq(conversations.customerId, filters.customerId));
      }
      
      if (filters.priority) {
        whereConditions.push(eq(conversations.priority, filters.priority));
      }

      // Get conversations with customer and attendant info
      const query = db
        .select({
          id: conversations.id,
          customerId: conversations.customerId,
          customerName: customers.name,
          customerWhatsappId: customers.whatsappId,
          customerProfilePic: customers.profilePicUrl,
          attendantId: conversations.attendantId,
          attendantName: users.name,
          attendantEmail: users.email,
          whatsappChatId: conversations.whatsappChatId,
          status: conversations.status,
          priority: conversations.priority,
          category: conversations.category,
          subject: conversations.subject,
          startedAt: conversations.startedAt,
          assignedAt: conversations.assignedAt,
          closedAt: conversations.closedAt,
          rating: conversations.rating,
          feedback: conversations.feedback,
          tags: conversations.tags
        })
        .from(conversations)
        .innerJoin(customers, eq(conversations.customerId, customers.id))
        .leftJoin(users, eq(conversations.attendantId, users.id));

      // Apply where conditions
      if (whereConditions.length > 0) {
        query.where(and(...whereConditions));
      }

      // Apply sorting
      if (sortOrder === 'desc') {
        query.orderBy(desc(conversations[sortBy as keyof typeof conversations]));
      } else {
        query.orderBy(asc(conversations[sortBy as keyof typeof conversations]));
      }

      // Apply pagination
      const results = await query.limit(limit).offset(offset);

      // Get total count for pagination
      const totalQuery = db
        .select({ count: count() })
        .from(conversations)
        .innerJoin(customers, eq(conversations.customerId, customers.id))
        .leftJoin(users, eq(conversations.attendantId, users.id));

      if (whereConditions.length > 0) {
        totalQuery.where(and(...whereConditions));
      }

      const totalResult = await totalQuery;
      const total = totalResult[0]?.count || 0;

      // Transform to ConversationWithDetails
      const conversationsWithDetails: ConversationWithDetails[] = await Promise.all(
        results.map(async (conv) => {
          // Get last message
          const lastMessage = await this.getLastMessage(conv.id);
          
          // Get unread count
          const unreadCount = await this.getUnreadMessageCount(conv.id);

          return {
            id: conv.id,
            customer: {
              id: conv.customerId,
              whatsappId: conv.customerWhatsappId,
              name: conv.customerName || undefined,
              profilePicUrl: conv.customerProfilePic || undefined
            },
            attendant: conv.attendantId ? {
              id: conv.attendantId,
              name: conv.attendantName!,
              email: conv.attendantEmail!
            } : undefined,
            whatsappChatId: conv.whatsappChatId,
            status: conv.status as 'waiting' | 'active' | 'closed',
            priority: conv.priority as 'low' | 'medium' | 'high',
            category: conv.category || undefined,
            subject: conv.subject || undefined,
            startedAt: conv.startedAt!,
            assignedAt: conv.assignedAt || undefined,
            closedAt: conv.closedAt || undefined,
            rating: conv.rating || undefined,
            feedback: conv.feedback || undefined,
            tags: conv.tags || undefined,
            lastMessage,
            unreadCount
          };
        })
      );

      return {
        conversations: conversationsWithDetails,
        total
      };
    } catch (error) {
      console.error('Get conversations error:', error);
      throw new Error('Failed to get conversations');
    }
  }

  /**
   * Get conversation by ID
   */
  async getConversationById(conversationId: string): Promise<ConversationWithDetails | null> {
    try {
      const result = await this.getConversations({
        customerId: undefined,
        limit: 1
      });

      const conversation = result.conversations.find(c => c.id === conversationId);
      return conversation || null;
    } catch (error) {
      console.error('Get conversation by ID error:', error);
      return null;
    }
  }

  /**
   * Create new conversation
   */
  async createConversation(data: {
    customerId: string;
    whatsappChatId: string;
    priority?: 'low' | 'medium' | 'high';
    category?: string;
    subject?: string;
  }): Promise<string> {
    try {
      const newConversation: NewConversation = {
        customerId: data.customerId,
        whatsappChatId: data.whatsappChatId,
        status: 'waiting',
        priority: data.priority || 'medium',
        category: data.category,
        subject: data.subject,
        startedAt: new Date()
      };

      const result = await db.insert(conversations).values(newConversation).returning();
      const conversation = result[0]!;

      // Add to queue
      await this.addToQueue(conversation.id, this.getPriorityWeight(conversation.priority as any));

      // Notify attendants about new conversation
      const conversationDetails = await this.getConversationById(conversation.id);
      if (conversationDetails) {
        const socketService = getSocketService();
        socketService.emitConversationQueued(conversationDetails);
      }

      return conversation.id;
    } catch (error) {
      console.error('Create conversation error:', error);
      throw new Error('Failed to create conversation');
    }
  }

  /**
   * Assign conversation to attendant
   */
  async assignConversation(conversationId: string, attendantId: string): Promise<boolean> {
    try {
      // Check if attendant is available
      const isAvailable = await this.isAttendantAvailable(attendantId);
      if (!isAvailable) {
        throw new Error('Attendant is not available');
      }

      // Update conversation
      await db
        .update(conversations)
        .set({
          attendantId,
          status: 'active',
          assignedAt: new Date()
        })
        .where(eq(conversations.id, conversationId));

      // Remove from queue
      await this.removeFromQueue(conversationId);

      // Notify attendant
      const socketService = getSocketService();
      socketService.emitConversationAssigned(conversationId, attendantId);

      return true;
    } catch (error) {
      console.error('Assign conversation error:', error);
      return false;
    }
  }

  /**
   * Close conversation
   */
  async closeConversation(
    conversationId: string, 
    closedBy: string,
    rating?: number,
    feedback?: string
  ): Promise<boolean> {
    try {
      await db
        .update(conversations)
        .set({
          status: 'closed',
          closedAt: new Date(),
          rating,
          feedback
        })
        .where(eq(conversations.id, conversationId));

      // Remove from queue if still there
      await this.removeFromQueue(conversationId);

      // Notify participants
      const socketService = getSocketService();
      socketService.io.to(`conversation:${conversationId}`).emit('conversation-closed', {
        conversationId,
        closedBy,
        closedAt: new Date()
      });

      return true;
    } catch (error) {
      console.error('Close conversation error:', error);
      return false;
    }
  }

  /**
   * Get messages for a conversation
   */
  async getConversationMessages(
    conversationId: string,
    page = 1,
    limit = 50
  ): Promise<{ messages: any[]; total: number }> {
    try {
      const offset = (page - 1) * limit;

      const messagesResult = await db
        .select({
          id: messages.id,
          conversationId: messages.conversationId,
          whatsappMessageId: messages.whatsappMessageId,
          senderId: messages.senderId,
          senderType: messages.senderType,
          senderName: sql`
            CASE 
              WHEN ${messages.senderType} = 'customer' THEN ${customers.name}
              WHEN ${messages.senderType} = 'attendant' THEN ${users.name}
              ELSE 'System'
            END
          `,
          content: messages.content,
          messageType: messages.messageType,
          mediaUrl: messages.mediaUrl,
          fileName: messages.fileName,
          fileSize: messages.fileSize,
          mimeType: messages.mimeType,
          timestamp: messages.timestamp,
          isRead: messages.isRead,
          readAt: messages.readAt
        })
        .from(messages)
        .leftJoin(customers, eq(messages.senderId, customers.id))
        .leftJoin(users, eq(messages.senderId, users.id))
        .where(eq(messages.conversationId, conversationId))
        .orderBy(desc(messages.timestamp))
        .limit(limit)
        .offset(offset);

      const totalResult = await db
        .select({ count: count() })
        .from(messages)
        .where(eq(messages.conversationId, conversationId));

      const total = totalResult[0]?.count || 0;

      return {
        messages: messagesResult.reverse(), // Reverse to show oldest first
        total
      };
    } catch (error) {
      console.error('Get conversation messages error:', error);
      throw new Error('Failed to get conversation messages');
    }
  }

  /**
   * Process queue and assign conversations automatically
   */
  private async processQueue(): Promise<void> {
    try {
      // Get available attendants
      const availableAttendants = await this.getAvailableAttendants();
      
      if (availableAttendants.length === 0) {
        return; // No attendants available
      }

      // Get queued conversations ordered by priority and wait time
      const queuedConversations = await db
        .select({
          conversationId: chatQueue.conversationId,
          priority: chatQueue.priority,
          waitingSince: chatQueue.waitingSince
        })
        .from(chatQueue)
        .orderBy(desc(chatQueue.priority), asc(chatQueue.waitingSince))
        .limit(availableAttendants.length);

      // Assign conversations to available attendants
      for (let i = 0; i < queuedConversations.length && i < availableAttendants.length; i++) {
        const queueItem = queuedConversations[i]!;
        const attendant = availableAttendants[i]!;

        await this.assignConversation(queueItem.conversationId, attendant.id);
      }
    } catch (error) {
      console.error('Process queue error:', error);
    }
  }

  /**
   * Get available attendants
   */
  private async getAvailableAttendants(): Promise<{ id: string; name: string; maxConcurrentChats: number }[]> {
    try {
      const attendants = await db
        .select({
          id: users.id,
          name: users.name,
          maxConcurrentChats: users.maxConcurrentChats,
          activeChats: sql<number>`COUNT(${conversations.id})`
        })
        .from(users)
        .leftJoin(
          conversations, 
          and(
            eq(conversations.attendantId, users.id),
            eq(conversations.status, 'active')
          )
        )
        .where(
          and(
            eq(users.role, 'attendant'),
            eq(users.status, 'online')
          )
        )
        .groupBy(users.id, users.name, users.maxConcurrentChats)
        .having(sql`COUNT(${conversations.id}) < ${users.maxConcurrentChats}`);

      return attendants.filter(a => a.activeChats < (a.maxConcurrentChats || 5));
    } catch (error) {
      console.error('Get available attendants error:', error);
      return [];
    }
  }

  /**
   * Check if attendant is available
   */
  private async isAttendantAvailable(attendantId: string): Promise<boolean> {
    try {
      const attendant = await db
        .select({
          id: users.id,
          maxConcurrentChats: users.maxConcurrentChats,
          status: users.status,
          activeChats: sql<number>`COUNT(${conversations.id})`
        })
        .from(users)
        .leftJoin(
          conversations,
          and(
            eq(conversations.attendantId, users.id),
            eq(conversations.status, 'active')
          )
        )
        .where(eq(users.id, attendantId))
        .groupBy(users.id, users.maxConcurrentChats, users.status)
        .limit(1);

      if (attendant.length === 0) return false;

      const att = attendant[0]!;
      return att.status === 'online' && att.activeChats < (att.maxConcurrentChats || 5);
    } catch (error) {
      console.error('Check attendant availability error:', error);
      return false;
    }
  }

  /**
   * Add conversation to queue
   */
  private async addToQueue(conversationId: string, priority: number): Promise<void> {
    try {
      const queueItem: NewChatQueueItem = {
        conversationId,
        priority,
        waitingSince: new Date(),
        estimatedWaitTime: await this.calculateEstimatedWaitTime()
      };

      await db.insert(chatQueue).values(queueItem);
    } catch (error) {
      console.error('Add to queue error:', error);
    }
  }

  /**
   * Remove conversation from queue
   */
  private async removeFromQueue(conversationId: string): Promise<void> {
    try {
      await db.delete(chatQueue).where(eq(chatQueue.conversationId, conversationId));
    } catch (error) {
      console.error('Remove from queue error:', error);
    }
  }

  /**
   * Get priority weight for queue ordering
   */
  private getPriorityWeight(priority: 'low' | 'medium' | 'high'): number {
    switch (priority) {
      case 'high': return 3;
      case 'medium': return 2;
      case 'low': return 1;
      default: return 2;
    }
  }

  /**
   * Calculate estimated wait time
   */
  private async calculateEstimatedWaitTime(): Promise<number> {
    try {
      // Get queue length and available attendants
      const queueLength = await db
        .select({ count: count() })
        .from(chatQueue);

      const availableAttendants = await this.getAvailableAttendants();

      const queueCount = queueLength[0]?.count || 0;
      const attendantCount = availableAttendants.length;

      // Estimate 5 minutes per conversation per attendant
      if (attendantCount === 0) return -1; // No attendants available
      
      return Math.ceil((queueCount / attendantCount) * 5);
    } catch (error) {
      console.error('Calculate wait time error:', error);
      return 10; // Default 10 minutes
    }
  }

  /**
   * Get last message for conversation
   */
  private async getLastMessage(conversationId: string): Promise<any> {
    try {
      const result = await db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(desc(messages.timestamp))
        .limit(1);

      return result[0] || null;
    } catch (error) {
      console.error('Get last message error:', error);
      return null;
    }
  }

  /**
   * Get unread message count for conversation
   */
  private async getUnreadMessageCount(conversationId: string): Promise<number> {
    try {
      const result = await db
        .select({ count: count() })
        .from(messages)
        .where(
          and(
            eq(messages.conversationId, conversationId),
            eq(messages.isRead, false)
          )
        );

      return result[0]?.count || 0;
    } catch (error) {
      console.error('Get unread count error:', error);
      return 0;
    }
  }

  /**
   * Get queue statistics
   */
  async getQueueStatistics(): Promise<QueueStatistics> {
    try {
      const [waiting, active, closed, attendantsStats] = await Promise.all([
        // Waiting conversations
        db.select({ count: count() }).from(conversations).where(eq(conversations.status, 'waiting')),
        
        // Active conversations  
        db.select({ count: count() }).from(conversations).where(eq(conversations.status, 'active')),
        
        // Closed conversations (today)
        db.select({ count: count() })
          .from(conversations)
          .where(
            and(
              eq(conversations.status, 'closed'),
              sql`DATE(${conversations.closedAt}) = CURRENT_DATE`
            )
          ),
        
        // Attendants stats
        db.select({
          status: users.status,
          count: count()
        })
        .from(users)
        .where(eq(users.role, 'attendant'))
        .groupBy(users.status)
      ]);

      // Calculate average wait time (last 24 hours)
      const avgWaitResult = await db
        .select({
          avgWait: sql<number>`AVG(EXTRACT(EPOCH FROM (${conversations.assignedAt} - ${conversations.startedAt})) / 60)`
        })
        .from(conversations)
        .where(
          and(
            sql`${conversations.assignedAt} IS NOT NULL`,
            sql`${conversations.startedAt} >= NOW() - INTERVAL '24 hours'`
          )
        );

      const attendantCounts = attendantsStats.reduce((acc, stat) => {
        acc[stat.status] = stat.count;
        return acc;
      }, {} as Record<string, number>);

      return {
        totalWaiting: waiting[0]?.count || 0,
        averageWaitTime: Math.round(avgWaitResult[0]?.avgWait || 0),
        totalActive: active[0]?.count || 0,
        totalClosed: closed[0]?.count || 0,
        attendantsOnline: attendantCounts['online'] || 0,
        attendantsBusy: attendantCounts['busy'] || 0
      };
    } catch (error) {
      console.error('Get queue statistics error:', error);
      throw new Error('Failed to get queue statistics');
    }
  }

  /**
   * Get attendant statistics
   */
  async getAttendantStatistics(): Promise<AttendantStats[]> {
    try {
      const attendants = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          status: users.status,
          maxConcurrentChats: users.maxConcurrentChats,
          skills: users.skills,
          activeChats: sql<number>`COUNT(${conversations.id})`
        })
        .from(users)
        .leftJoin(
          conversations,
          and(
            eq(conversations.attendantId, users.id),
            eq(conversations.status, 'active')
          )
        )
        .where(eq(users.role, 'attendant'))
        .groupBy(users.id, users.name, users.email, users.status, users.maxConcurrentChats, users.skills);

      return attendants.map(att => ({
        id: att.id,
        name: att.name,
        email: att.email,
        status: att.status || 'offline',
        activeChats: att.activeChats,
        maxConcurrentChats: att.maxConcurrentChats || 5,
        skills: att.skills || [],
        availability: Math.round(((att.maxConcurrentChats || 5) - att.activeChats) / (att.maxConcurrentChats || 5) * 100)
      }));
    } catch (error) {
      console.error('Get attendant statistics error:', error);
      throw new Error('Failed to get attendant statistics');
    }
  }
}

// Export singleton instance
export const chatService = new ChatService();