import type { FastifyInstance } from 'fastify';
import { getWhatsAppService } from '../services/whatsapp.service.js';
import type { ApiResponse } from '../types/index.js';

export default async function whatsappRoutes(fastify: FastifyInstance) {
  // Get QR code for WhatsApp connection
  fastify.get<{
    Reply: ApiResponse<{ qrCode: string | null; isConnected: boolean }>;
  }>('/qr', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin'])
    ]
  }, async (request, reply) => {
    try {
      const whatsappService = getWhatsAppService();
      
      const qrCode = whatsappService.getQRCode();
      const isConnected = whatsappService.isWhatsAppConnected();

      reply.send({
        success: true,
        data: {
          qrCode,
          isConnected
        }
      });
    } catch (error) {
      fastify.log.error('Get QR code error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to get QR code'
      });
    }
  });

  // Initialize WhatsApp connection
  fastify.post('/connect', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin'])
    ]
  }, async (request, reply) => {
    try {
      const whatsappService = getWhatsAppService();
      
      await whatsappService.initialize();

      reply.send({
        success: true,
        message: 'WhatsApp connection initiated'
      });
    } catch (error) {
      fastify.log.error('Connect WhatsApp error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to connect WhatsApp'
      });
    }
  });

  // Disconnect WhatsApp
  fastify.delete('/disconnect', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin'])
    ]
  }, async (request, reply) => {
    try {
      const whatsappService = getWhatsAppService();
      
      await whatsappService.disconnect();

      reply.send({
        success: true,
        message: 'WhatsApp disconnected successfully'
      });
    } catch (error) {
      fastify.log.error('Disconnect WhatsApp error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to disconnect WhatsApp'
      });
    }
  });

  // Get WhatsApp connection status
  fastify.get('/status', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    try {
      const whatsappService = getWhatsAppService();
      
      const isConnected = whatsappService.isWhatsAppConnected();
      const qrCode = whatsappService.getQRCode();

      reply.send({
        success: true,
        data: {
          isConnected,
          qrCode: isConnected ? null : qrCode,
          needsQR: !isConnected && !qrCode
        }
      });
    } catch (error) {
      fastify.log.error('Get WhatsApp status error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to get WhatsApp status'
      });
    }
  });

  // Send message to WhatsApp (for testing purposes)
  fastify.post<{
    Body: {
      to: string;
      message: string;
      type?: 'text' | 'image' | 'document';
      mediaPath?: string;
      caption?: string;
    };
  }>('/send', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin', 'attendant'])
    ],
    schema: {
      body: {
        type: 'object',
        properties: {
          to: { type: 'string' },
          message: { type: 'string' },
          type: { type: 'string', enum: ['text', 'image', 'document'] },
          mediaPath: { type: 'string' },
          caption: { type: 'string' }
        },
        required: ['to', 'message']
      }
    }
  }, async (request, reply) => {
    try {
      const { to, message, type, mediaPath, caption } = request.body;
      
      const whatsappService = getWhatsAppService();
      
      if (!whatsappService.isWhatsAppConnected()) {
        reply.code(400).send({
          success: false,
          error: 'WhatsApp is not connected'
        });
        return;
      }

      const result = await whatsappService.sendMessage(to, message, {
        type,
        mediaPath,
        caption
      });

      if (!result) {
        reply.code(500).send({
          success: false,
          error: 'Failed to send message'
        });
        return;
      }

      reply.send({
        success: true,
        data: result,
        message: 'Message sent successfully'
      });
    } catch (error) {
      fastify.log.error('Send WhatsApp message error:', error);
      reply.code(500).send({
        success: false,
        error: 'Failed to send message'
      });
    }
  });
}