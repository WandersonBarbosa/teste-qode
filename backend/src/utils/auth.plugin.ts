import fp from 'fastify-plugin';
import { authService } from '../services/auth.service.js';
import type { FastifyRequest, FastifyReply } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    authorize: (roles: string[]) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export default fp(async function (fastify) {
  // Register authentication hook
  fastify.decorate('authenticate', async function (request: FastifyRequest, reply: FastifyReply) {
    try {
      const authHeader = request.headers.authorization;
      
      if (!authHeader) {
        reply.code(401).send({
          success: false,
          error: 'Authorization header is required'
        });
        return;
      }

      const token = authHeader.replace('Bearer ', '');
      if (!token) {
        reply.code(401).send({
          success: false,
          error: 'Token is required'
        });
        return;
      }

      const payload = authService.verifyToken(token);
      
      // Get fresh user data
      const user = await authService.getUserById(payload.userId);
      if (!user) {
        reply.code(401).send({
          success: false,
          error: 'User not found'
        });
        return;
      }

      // Attach user to request
      request.user = {
        userId: user.id,
        email: user.email,
        role: user.role,
        name: user.name
      };

    } catch (error) {
      reply.code(401).send({
        success: false,
        error: 'Invalid or expired token'
      });
    }
  });

  // Register authorization hook
  fastify.decorate('authorize', function (roles: string[]) {
    return async function (request: FastifyRequest, reply: FastifyReply) {
      if (!request.user) {
        reply.code(401).send({
          success: false,
          error: 'Authentication required'
        });
        return;
      }

      if (!authService.hasRole(request.user, roles)) {
        reply.code(403).send({
          success: false,
          error: 'Insufficient permissions'
        });
        return;
      }
    };
  });
});