import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { createServer } from 'http';
import { getSocketService } from './services/socket.service.js';
import { getWhatsAppService } from './services/whatsapp.service.js';
import authPlugin from './utils/auth.plugin.js';

// Import routes
import authRoutes from './routes/auth.routes.js';
import whatsappRoutes from './routes/whatsapp.routes.js';
import chatRoutes from './routes/chat.routes.js';
import messageRoutes from './routes/message.routes.js';

const isDevelopment = process.env.NODE_ENV !== 'production';

// Create Fastify instance
const fastify = Fastify({
  logger: {
    level: isDevelopment ? 'info' : 'warn',
    transport: isDevelopment ? {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'HH:MM:ss Z',
        ignore: 'pid,hostname'
      }
    } : undefined
  }
});

// Create HTTP server for Socket.IO
const server = createServer(fastify.server);

async function buildApp() {
  try {
    // Register security plugins
    await fastify.register(helmet, {
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'", "ws:", "wss:"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false
    });

    await fastify.register(cors, {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization']
    });

    // Register multipart for file uploads
    await fastify.register(multipart, {
      limits: {
        fieldNameSize: 100,
        fieldSize: 100,
        fields: 10,
        fileSize: 10 * 1024 * 1024, // 10MB
        files: 5,
        headerPairs: 2000
      }
    });

    // Register authentication plugin
    await fastify.register(authPlugin);

    // Health check endpoint
    fastify.get('/health', async () => {
      const { healthCheck } = await import('./db/connection.js');
      const dbHealthy = await healthCheck();
      
      return {
        status: 'ok',
        timestamp: new Date().toISOString(),
        services: {
          database: dbHealthy ? 'healthy' : 'unhealthy',
          whatsapp: getWhatsAppService().isWhatsAppConnected() ? 'connected' : 'disconnected'
        }
      };
    });

    // API routes
    await fastify.register(authRoutes, { prefix: '/api/auth' });
    await fastify.register(whatsappRoutes, { prefix: '/api/whatsapp' });
    await fastify.register(chatRoutes, { prefix: '/api' });
    await fastify.register(messageRoutes, { prefix: '/api' });

    // Serve static files (uploads)
    await fastify.register(import('@fastify/static'), {
      root: process.cwd(),
      prefix: '/uploads/',
      serve: true
    });

    // 404 handler
    fastify.setNotFoundHandler(async (request, reply) => {
      reply.code(404).send({
        success: false,
        error: 'Route not found',
        statusCode: 404
      });
    });

    // Error handler
    fastify.setErrorHandler(async (error, request, reply) => {
      fastify.log.error(error);

      // Validation errors
      if (error.validation) {
        reply.code(400).send({
          success: false,
          error: 'Validation error',
          details: error.validation
        });
        return;
      }

      // JWT errors
      if (error.message.includes('jwt') || error.message.includes('token')) {
        reply.code(401).send({
          success: false,
          error: 'Authentication failed'
        });
        return;
      }

      // Default error
      reply.code(error.statusCode || 500).send({
        success: false,
        error: isDevelopment ? error.message : 'Internal server error',
        ...(isDevelopment && { stack: error.stack })
      });
    });

    return fastify;
  } catch (error) {
    fastify.log.error('Error building app:', error);
    throw error;
  }
}

async function start() {
  try {
    // Build the app
    const app = await buildApp();
    
    // Initialize Socket.IO
    const socketService = getSocketService(server);
    app.log.info('Socket.IO service initialized');

    // Initialize WhatsApp service
    const whatsappService = getWhatsAppService({
      sessionId: process.env.WHATSAPP_SESSION_ID || 'main-session',
      logLevel: isDevelopment ? 'info' : 'warn'
    });
    
    // Auto-initialize WhatsApp in production
    if (!isDevelopment) {
      try {
        await whatsappService.initialize();
        app.log.info('WhatsApp service auto-initialized');
      } catch (error) {
        app.log.warn('WhatsApp auto-initialization failed:', error);
      }
    }

    // Start server
    const port = parseInt(process.env.PORT || '3001');
    const host = process.env.HOST || '0.0.0.0';

    await app.listen({ port, host });
    app.log.info(`🚀 Server running on http://${host}:${port}`);
    app.log.info(`📊 Health check: http://${host}:${port}/health`);
    app.log.info(`📱 WhatsApp status: ${whatsappService.isWhatsAppConnected() ? '✅ Connected' : '❌ Disconnected'}`);

  } catch (error) {
    console.error('Error starting server:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  
  try {
    // Stop queue processor
    const { chatService } = await import('./services/chat.service.js');
    chatService.stopQueueProcessor();
    
    // Disconnect WhatsApp
    const whatsappService = getWhatsAppService();
    await whatsappService.disconnect();
    
    // Close database connection
    const { closeConnection } = await import('./db/connection.js');
    await closeConnection();
    
    console.log('Shutdown complete');
    process.exit(0);
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  
  try {
    // Stop queue processor
    const { chatService } = await import('./services/chat.service.js');
    chatService.stopQueueProcessor();
    
    // Disconnect WhatsApp
    const whatsappService = getWhatsAppService();
    await whatsappService.disconnect();
    
    // Close database connection
    const { closeConnection } = await import('./db/connection.js');
    await closeConnection();
    
    console.log('Shutdown complete');
    process.exit(0);
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
});

// Start the server
start();

export { buildApp };