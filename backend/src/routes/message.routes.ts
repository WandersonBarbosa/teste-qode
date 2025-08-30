import type { FastifyInstance } from 'fastify';
import { pipeline } from 'stream/promises';
import { createWriteStream } from 'fs';
import { mkdir } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { eq } from 'drizzle-orm';
import { db } from '../db/connection.js';
import { fileUploads, messages, type NewFileUpload, type NewMessage } from '../db/schema.js';
import type { ApiResponse, FileUploadData } from '../types/index.js';

export default async function messageRoutes(fastify: FastifyInstance) {
  // Send message endpoint
  fastify.post<{
    Body: {
      conversationId: string;
      content: string;
      messageType: 'text' | 'image' | 'document' | 'audio' | 'video';
    };
    Reply: ApiResponse<{ messageId: string }>;
  }>('/messages', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin', 'attendant'])
    ],
    schema: {
      body: {
        type: 'object',
        properties: {
          conversationId: { type: 'string' },
          content: { type: 'string' },
          messageType: { type: 'string', enum: ['text', 'image', 'document', 'audio', 'video'] }
        },
        required: ['conversationId', 'content', 'messageType']
      }
    }
  }, async (request, reply) => {
    try {
      const { conversationId, content, messageType } = request.body;

      if (!request.user) {
        reply.code(401).send({
          success: false,
          error: 'User not authenticated'
        });
        return;
      }

      // Save message to database
      const newMessage: NewMessage = {
        conversationId,
        senderId: request.user.userId,
        senderType: 'attendant',
        content,
        messageType,
        timestamp: new Date(),
        isRead: false
      };

      const savedMessage = await db.insert(messages).values(newMessage).returning();
      const message = savedMessage[0]!;

      // Send to WhatsApp if needed
      // This would be handled by the socket service in a real implementation

      reply.send({
        success: true,
        data: { messageId: message.id },
        message: 'Message sent successfully'
      });
    } catch (error) {
      fastify.log.error('Send message error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to send message'
      });
    }
  });

  // File upload endpoint
  fastify.post<{
    Reply: ApiResponse<{ url: string; fileId: string }>;
  }>('/messages/upload', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin', 'attendant'])
    ]
  }, async (request, reply) => {
    try {
      if (!request.user) {
        reply.code(401).send({
          success: false,
          error: 'User not authenticated'
        });
        return;
      }

      const data = await request.file();
      
      if (!data) {
        reply.code(400).send({
          success: false,
          error: 'No file uploaded'
        });
        return;
      }

      const { filename, mimetype, file } = data;
      const fields = data.fields;
      
      // Get conversation ID from form data
      const conversationIdField = fields.conversationId;
      const conversationId = Array.isArray(conversationIdField) 
        ? conversationIdField[0]?.value 
        : conversationIdField?.value;

      if (!conversationId) {
        reply.code(400).send({
          success: false,
          error: 'Conversation ID is required'
        });
        return;
      }

      // Validate file type
      const allowedTypes = [
        'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
        'application/pdf', 'application/msword', 
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain',
        'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4',
        'video/mp4', 'video/webm', 'video/ogg'
      ];

      if (!allowedTypes.includes(mimetype)) {
        reply.code(400).send({
          success: false,
          error: 'File type not supported'
        });
        return;
      }

      // Generate unique filename
      const fileExtension = path.extname(filename || '');
      const uniqueFilename = `${randomUUID()}${fileExtension}`;
      
      // Create upload directory
      const uploadDir = path.join(process.cwd(), 'uploads', 'messages');
      await mkdir(uploadDir, { recursive: true });
      
      const filePath = path.join(uploadDir, uniqueFilename);
      const relativeUrl = `/uploads/messages/${uniqueFilename}`;

      // Save file
      await pipeline(file, createWriteStream(filePath));

      // Get file size
      const stats = await import('fs/promises').then(fs => fs.stat(filePath));
      const fileSize = stats.size;

      // Process image if needed (create thumbnail, optimize)
      if (mimetype.startsWith('image/')) {
        try {
          const thumbnailPath = path.join(uploadDir, `thumb_${uniqueFilename}`);
          await sharp(filePath)
            .resize(300, 300, { fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 80 })
            .toFile(thumbnailPath);
        } catch (error) {
          fastify.log.warn('Failed to create thumbnail:', error);
        }
      }

      // Save file info to database
      const newFileUpload: NewFileUpload = {
        fileName: uniqueFilename,
        originalName: filename || 'unknown',
        mimeType: mimetype,
        fileSize,
        filePath: relativeUrl,
        uploadedBy: request.user.userId,
        uploadedAt: new Date(),
        isActive: true
      };

      const savedFile = await db.insert(fileUploads).values(newFileUpload).returning();
      const fileRecord = savedFile[0]!;

      reply.send({
        success: true,
        data: {
          url: relativeUrl,
          fileId: fileRecord.id
        },
        message: 'File uploaded successfully'
      });

    } catch (error) {
      fastify.log.error('File upload error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to upload file'
      });
    }
  });

  // Get message history
  fastify.get<{
    Params: { conversationId: string };
    Querystring: { page?: number; limit?: number };
    Reply: ApiResponse<{ messages: any[]; total: number; page: number; limit: number }>;
  }>('/messages/:conversationId', {
    preHandler: [fastify.authenticate],
    schema: {
      params: {
        type: 'object',
        properties: {
          conversationId: { type: 'string' }
        },
        required: ['conversationId']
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
      const { conversationId } = request.params;
      const { page = 1, limit = 50 } = request.query;
      const offset = (page - 1) * limit;

      // Get messages with sender info
      const messageResults = await db
        .select({
          id: messages.id,
          conversationId: messages.conversationId,
          whatsappMessageId: messages.whatsappMessageId,
          senderId: messages.senderId,
          senderType: messages.senderType,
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
        .where(eq(messages.conversationId, conversationId))
        .orderBy(messages.timestamp)
        .limit(limit)
        .offset(offset);

      // Get total count
      const totalResult = await db
        .select({ count: db.$count() })
        .from(messages)
        .where(eq(messages.conversationId, conversationId));

      const total = totalResult[0]?.count || 0;

      reply.send({
        success: true,
        data: {
          messages: messageResults,
          total,
          page,
          limit
        }
      });

    } catch (error) {
      fastify.log.error('Get messages error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to get messages'
      });
    }
  });
}