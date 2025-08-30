import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../db/connection.js';
import { users, type User } from '../db/schema.js';

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  name: string;
}

export class AuthService {
  private readonly jwtSecret: string;
  private readonly saltRounds = 12;

  constructor() {
    this.jwtSecret = process.env.JWT_SECRET!;
    if (!this.jwtSecret) {
      throw new Error('JWT_SECRET environment variable is required');
    }
  }

  /**
   * Hash password using bcrypt
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.saltRounds);
  }

  /**
   * Verify password against hash
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Generate JWT token
   */
  generateToken(payload: JWTPayload): string {
    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: '24h',
      issuer: 'chatbot-system',
      audience: 'chatbot-users'
    });
  }

  /**
   * Verify JWT token
   */
  verifyToken(token: string): JWTPayload {
    try {
      return jwt.verify(token, this.jwtSecret, {
        issuer: 'chatbot-system',
        audience: 'chatbot-users'
      }) as JWTPayload;
    } catch (error) {
      throw new Error('Invalid or expired token');
    }
  }

  /**
   * Authenticate user with email and password
   */
  async authenticate(email: string, password: string): Promise<{ user: Omit<User, 'password'>, token: string } | null> {
    try {
      // Find user by email
      const userResult = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (userResult.length === 0) {
        return null;
      }

      const user = userResult[0]!;

      // Verify password
      const isValidPassword = await this.verifyPassword(password, user.password);
      if (!isValidPassword) {
        return null;
      }

      // Generate token
      const tokenPayload: JWTPayload = {
        userId: user.id,
        email: user.email,
        role: user.role,
        name: user.name
      };

      const token = this.generateToken(tokenPayload);

      // Update last activity
      await db
        .update(users)
        .set({ lastActivity: new Date() })
        .where(eq(users.id, user.id));

      // Return user without password
      const { password: _, ...userWithoutPassword } = user;
      
      return {
        user: userWithoutPassword,
        token
      };
    } catch (error) {
      console.error('Authentication error:', error);
      throw new Error('Authentication failed');
    }
  }

  /**
   * Get user by ID
   */
  async getUserById(userId: string): Promise<Omit<User, 'password'> | null> {
    try {
      const userResult = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      if (userResult.length === 0) {
        return null;
      }

      const user = userResult[0]!;
      const { password: _, ...userWithoutPassword } = user;
      
      return userWithoutPassword;
    } catch (error) {
      console.error('Get user error:', error);
      return null;
    }
  }

  /**
   * Update user status (online, offline, busy)
   */
  async updateUserStatus(userId: string, status: 'online' | 'offline' | 'busy'): Promise<boolean> {
    try {
      const result = await db
        .update(users)
        .set({ 
          status,
          lastActivity: new Date(),
          updatedAt: new Date()
        })
        .where(eq(users.id, userId));

      return true;
    } catch (error) {
      console.error('Update user status error:', error);
      return false;
    }
  }

  /**
   * Create new user (admin only)
   */
  async createUser(userData: {
    email: string;
    password: string;
    name: string;
    role: 'admin' | 'attendant';
    maxConcurrentChats?: number;
    skills?: string[];
  }): Promise<Omit<User, 'password'>> {
    try {
      const hashedPassword = await this.hashPassword(userData.password);

      const newUserResult = await db
        .insert(users)
        .values({
          email: userData.email,
          password: hashedPassword,
          name: userData.name,
          role: userData.role,
          maxConcurrentChats: userData.maxConcurrentChats || 5,
          skills: userData.skills || [],
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .returning();

      const newUser = newUserResult[0]!;
      const { password: _, ...userWithoutPassword } = newUser;
      
      return userWithoutPassword;
    } catch (error) {
      console.error('Create user error:', error);
      throw new Error('Failed to create user');
    }
  }

  /**
   * Check if user has required role
   */
  hasRole(user: JWTPayload, requiredRoles: string[]): boolean {
    return requiredRoles.includes(user.role);
  }

  /**
   * Generate refresh token
   */
  generateRefreshToken(payload: JWTPayload): string {
    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: '7d',
      issuer: 'chatbot-system',
      audience: 'chatbot-refresh'
    });
  }

  /**
   * Verify refresh token
   */
  verifyRefreshToken(token: string): JWTPayload {
    try {
      return jwt.verify(token, this.jwtSecret, {
        issuer: 'chatbot-system',
        audience: 'chatbot-refresh'
      }) as JWTPayload;
    } catch (error) {
      throw new Error('Invalid or expired refresh token');
    }
  }
}

// Export singleton instance
export const authService = new AuthService();