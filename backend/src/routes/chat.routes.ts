import type { FastifyInstance } from 'fastify';
import { chatService } from '../services/chat.service.js';
import { conversationSchema, assignChatSchema, closeChatSchema } from '../db/schema.js';
import type { ApiResponse, ChatFilters, PaginationQuery } from '../types/index.js';

export default async function chatRoutes(fastify: FastifyInstance) {
  // Get conversations list
  fastify.get<{
    Querystring: ChatFilters & PaginationQuery;
    Reply: ApiResponse<{ conversations: any[]; total: number; page: number; limit: number }>;
  }>('/chats', {
    preHandler: [fastify.authenticate],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['waiting', 'active', 'closed'] },
          priority: { type: 'string', enum: ['low', 'medium', 'high'] },
          attendantId: { type: 'string' },
          customerId: { type: 'string' },
          startDate: { type: 'string' },
          endDate: { type: 'string' },
          page: { type: 'number', minimum: 1 },
          limit: { type: 'number', minimum: 1, maximum: 100 },
          sortBy: { type: 'string', enum: ['startedAt', 'priority', 'status'] },
          sortOrder: { type: 'string', enum: ['asc', 'desc'] }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const filters = request.query;
      const page = filters.page || 1;
      const limit = filters.limit || 20;

      // If attendant, only show their conversations unless they're admin
      if (request.user?.role === 'attendant') {
        filters.attendantId = request.user.userId;
      }

      const result = await chatService.getConversations(filters);

      reply.send({
        success: true,
        data: {
          conversations: result.conversations,
          total: result.total,
          page,
          limit
        }
      });
    } catch (error) {
      fastify.log.error('Get conversations error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to get conversations'
      });
    }
  });

  // Get conversation by ID
  fastify.get<{
    Params: { id: string };
    Reply: ApiResponse<any>;
  }>('/chats/:id', {
    preHandler: [fastify.authenticate],
    schema: {
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' }
        },
        required: ['id']
      }
    }
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      
      const conversation = await chatService.getConversationById(id);
      
      if (!conversation) {
        reply.code(404).send({
          success: false,
          error: 'Conversation not found'
        });
        return;
      }

      // Check permissions
      if (request.user?.role === 'attendant' && 
          conversation.attendant?.id !== request.user.userId) {
        reply.code(403).send({
          success: false,
          error: 'Access denied to this conversation'
        });
        return;
      }

      reply.send({
        success: true,
        data: conversation
      });
    } catch (error) {
      fastify.log.error('Get conversation error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to get conversation'
      });
    }
  });

  // Create new conversation
  fastify.post<{
    Body: {
      customerId: string;
      whatsappChatId: string;
      priority?: 'low' | 'medium' | 'high';
      category?: string;
      subject?: string;
    };
    Reply: ApiResponse<{ conversationId: string }>;
  }>('/chats', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin', 'attendant'])
    ],
    schema: {
      body: {
        type: 'object',
        properties: {
          customerId: { type: 'string' },
          whatsappChatId: { type: 'string' },
          priority: { type: 'string', enum: ['low', 'medium', 'high'] },
          category: { type: 'string' },
          subject: { type: 'string' }
        },
        required: ['customerId', 'whatsappChatId']
      }
    }
  }, async (request, reply) => {
    try {
      const conversationId = await chatService.createConversation(request.body);

      reply.code(201).send({
        success: true,
        data: { conversationId },
        message: 'Conversation created successfully'
      });
    } catch (error) {
      fastify.log.error('Create conversation error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to create conversation'
      });
    }
  });

  // Assign conversation to attendant
  fastify.put<{
    Params: { id: string };
    Body: { attendantId: string };
  }>('/chats/:id/assign', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin', 'attendant'])
    ],
    schema: {
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' }
        },
        required: ['id']
      },
      body: {
        type: 'object',
        properties: {
          attendantId: { type: 'string' }
        },
        required: ['attendantId']
      }
    }
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const { attendantId } = request.body;

      // If attendant is assigning to themselves, allow it
      if (request.user?.role === 'attendant' && attendantId !== request.user.userId) {
        reply.code(403).send({
          success: false,
          error: 'Attendants can only assign conversations to themselves'
        });
        return;
      }

      const success = await chatService.assignConversation(id, attendantId);

      if (!success) {
        reply.code(400).send({
          success: false,
          error: 'Failed to assign conversation'
        });
        return;
      }

      reply.send({
        success: true,
        message: 'Conversation assigned successfully'
      });
    } catch (error) {
      fastify.log.error('Assign conversation error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to assign conversation'
      });
    }
  });

  // Close conversation
  fastify.put<{
    Params: { id: string };
    Body: { rating?: number; feedback?: string };
  }>('/chats/:id/close', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin', 'attendant'])
    ],
    schema: {
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' }
        },
        required: ['id']
      },
      body: {
        type: 'object',
        properties: {
          rating: { type: 'number', minimum: 1, maximum: 5 },
          feedback: { type: 'string' }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const { rating, feedback } = request.body;

      // Check if user has permission to close this conversation
      const conversation = await chatService.getConversationById(id);
      if (!conversation) {
        reply.code(404).send({
          success: false,
          error: 'Conversation not found'
        });
        return;
      }

      if (request.user?.role === 'attendant' && 
          conversation.attendant?.id !== request.user.userId) {
        reply.code(403).send({
          success: false,
          error: 'Access denied to close this conversation'
        });
        return;
      }

      const success = await chatService.closeConversation(
        id, 
        request.user!.userId,
        rating,
        feedback
      );

      if (!success) {
        reply.code(500).send({
          success: false,
          error: 'Failed to close conversation'
        });
        return;
      }

      reply.send({
        success: true,
        message: 'Conversation closed successfully'
      });
    } catch (error) {
      fastify.log.error('Close conversation error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to close conversation'
      });
    }
  });

  // Get conversation messages
  fastify.get<{
    Params: { id: string };
    Querystring: { page?: number; limit?: number };
    Reply: ApiResponse<{ messages: any[]; total: number; page: number; limit: number }>;
  }>('/chats/:id/messages', {
    preHandler: [fastify.authenticate],
    schema: {
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' }
        },
        required: ['id']
      },
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', minimum: 1 },
          limit: { type: 'number', minimum: 1, maximum: 100 }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const { page = 1, limit = 50 } = request.query;

      // Check permissions
      const conversation = await chatService.getConversationById(id);
      if (!conversation) {
        reply.code(404).send({
          success: false,
          error: 'Conversation not found'
        });
        return;
      }

      if (request.user?.role === 'attendant' && 
          conversation.attendant?.id !== request.user.userId) {
        reply.code(403).send({
          success: false,
          error: 'Access denied to this conversation'
        });
        return;
      }

      const result = await chatService.getConversationMessages(id, page, limit);

      reply.send({
        success: true,
        data: {
          messages: result.messages,
          total: result.total,
          page,
          limit
        }
      });
    } catch (error) {
      fastify.log.error('Get conversation messages error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to get conversation messages'
      });
    }
  });

  // Get queue statistics
  fastify.get('/stats/queue', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin'])
    ]
  }, async (request, reply) => {
    try {
      const statistics = await chatService.getQueueStatistics();

      reply.send({
        success: true,
        data: statistics
      });
    } catch (error) {
      fastify.log.error('Get queue statistics error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to get queue statistics'
      });
    }
  });

  // Get attendant statistics
  fastify.get('/stats/attendants', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin'])
    ]
  }, async (request, reply) => {
    try {
      const statistics = await chatService.getAttendantStatistics();

      reply.send({
        success: true,
        data: statistics
      });
    } catch (error) {
      fastify.log.error('Get attendant statistics error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to get attendant statistics'
      });
    }
  });
}