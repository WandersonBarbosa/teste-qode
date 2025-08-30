import type { FastifyInstance } from 'fastify';
import { authService } from '../services/auth.service.js';
import { loginSchema, createUserSchema, updateUserStatusSchema } from '../db/schema.js';
import type { ApiResponse } from '../types/index.js';

export default async function authRoutes(fastify: FastifyInstance) {
  // Login endpoint
  fastify.post<{
    Body: { email: string; password: string };
    Reply: ApiResponse<{ user: any; token: string; refreshToken: string }>;
  }>('/login', {
    schema: {
      body: loginSchema,
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                user: { type: 'object' },
                token: { type: 'string' },
                refreshToken: { type: 'string' }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { email, password } = request.body;

      const authResult = await authService.authenticate(email, password);
      
      if (!authResult) {
        reply.code(401).send({
          success: false,
          error: 'Invalid email or password'
        });
        return;
      }

      const { user, token } = authResult;

      // Generate refresh token
      const refreshToken = authService.generateRefreshToken({
        userId: user.id,
        email: user.email,
        role: user.role,
        name: user.name
      });

      // Update user status to online
      await authService.updateUserStatus(user.id, 'online');

      reply.send({
        success: true,
        data: {
          user,
          token,
          refreshToken
        },
        message: 'Login successful'
      });
    } catch (error) {
      fastify.log.error('Login error:', error);
      reply.code(500).send({
        success: false,
        error: 'Internal server error'
      });
    }
  });

  // Refresh token endpoint
  fastify.post<{
    Body: { refreshToken: string };
    Reply: ApiResponse<{ token: string; refreshToken: string }>;
  }>('/refresh', {
    schema: {
      body: {
        type: 'object',
        properties: {
          refreshToken: { type: 'string' }
        },
        required: ['refreshToken']
      }
    }
  }, async (request, reply) => {
    try {
      const { refreshToken } = request.body;

      const payload = authService.verifyRefreshToken(refreshToken);
      
      // Get fresh user data
      const user = await authService.getUserById(payload.userId);
      if (!user) {
        reply.code(401).send({
          success: false,
          error: 'User not found'
        });
        return;
      }

      // Generate new tokens
      const newTokenPayload = {
        userId: user.id,
        email: user.email,
        role: user.role,
        name: user.name
      };

      const newToken = authService.generateToken(newTokenPayload);
      const newRefreshToken = authService.generateRefreshToken(newTokenPayload);

      reply.send({
        success: true,
        data: {
          token: newToken,
          refreshToken: newRefreshToken
        }
      });
    } catch (error) {
      reply.code(401).send({
        success: false,
        error: 'Invalid or expired refresh token'
      });
    }
  });

  // Logout endpoint
  fastify.post('/logout', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    try {
      if (!request.user) {
        reply.code(401).send({
          success: false,
          error: 'User not authenticated'
        });
        return;
      }

      // Update user status to offline
      await authService.updateUserStatus(request.user.userId, 'offline');

      reply.send({
        success: true,
        message: 'Logged out successfully'
      });
    } catch (error) {
      fastify.log.error('Logout error:', error);
      reply.code(500).send({
        success: false,
        error: 'Internal server error'
      });
    }
  });

  // Get current user info
  fastify.get('/me', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    try {
      if (!request.user) {
        reply.code(401).send({
          success: false,
          error: 'User not authenticated'
        });
        return;
      }

      const user = await authService.getUserById(request.user.userId);
      if (!user) {
        reply.code(404).send({
          success: false,
          error: 'User not found'
        });
        return;
      }

      reply.send({
        success: true,
        data: user
      });
    } catch (error) {
      fastify.log.error('Get user info error:', error);
      reply.code(500).send({
        success: false,
        error: 'Internal server error'
      });
    }
  });

  // Update user status
  fastify.put('/status', {
    preHandler: [fastify.authenticate],
    schema: {
      body: updateUserStatusSchema
    }
  }, async (request, reply) => {
    try {
      if (!request.user) {
        reply.code(401).send({
          success: false,
          error: 'User not authenticated'
        });
        return;
      }

      const { status } = request.body as { status: 'online' | 'offline' | 'busy' };

      const success = await authService.updateUserStatus(request.user.userId, status);
      
      if (!success) {
        reply.code(500).send({
          success: false,
          error: 'Failed to update status'
        });
        return;
      }

      reply.send({
        success: true,
        message: 'Status updated successfully'
      });
    } catch (error) {
      fastify.log.error('Update status error:', error);
      reply.code(500).send({
        success: false,
        error: 'Internal server error'
      });
    }
  });

  // Create new user (admin only)
  fastify.post('/users', {
    preHandler: [
      fastify.authenticate,
      fastify.authorize(['admin'])
    ],
    schema: {
      body: createUserSchema
    }
  }, async (request, reply) => {
    try {
      const userData = request.body as {
        email: string;
        password: string;
        name: string;
        role: 'admin' | 'attendant';
        maxConcurrentChats?: number;
        skills?: string[];
      };

      const newUser = await authService.createUser(userData);

      reply.code(201).send({
        success: true,
        data: newUser,
        message: 'User created successfully'
      });
    } catch (error) {
      fastify.log.error('Create user error:', error);
      
      if (error instanceof Error && error.message.includes('duplicate key')) {
        reply.code(409).send({
          success: false,
          error: 'Email already exists'
        });
        return;
      }

      reply.code(500).send({
        success: false,
        error: 'Failed to create user'
      });
    }
  });
}