# Multi-Attendant Chatbot System

## Overview

A real-time multi-attendant chatbot system integrated with WhatsApp using Baileys API that enables multiple customer service representatives to handle customer inquiries simultaneously. The system provides intelligent chat routing, real-time messaging, conversation management, and comprehensive analytics.

**Key Features:**
- WhatsApp integration with Baileys API
- Real-time messaging with WebSocket support
- Multiple attendant management
- Intelligent chat routing and queue system
- Conversation history and analytics
- File sharing capabilities (images, documents, audio)
- Automated responses and chatbot integration
- Mobile-responsive web interface
- Docker containerization for easy deployment

## Technology Stack & Dependencies

### Backend (Node.js)
- **Runtime:** Node.js 18+
- **Framework:** Fastify
- **WhatsApp Integration:** Baileys
- **Real-time Communication:** Socket.IO
- **Database:** PostgreSQL
- **ORM:** Drizzle ORM
- **Validation:** Zod
- **Authentication:** JWT (@fastify/jwt)
- **File Upload:** @fastify/multipart
- **Security:** @fastify/helmet, @fastify/cors
- **Testing:** Vitest, Supertest
- **Containerization:** Docker

### Frontend (React.js)
- **Framework:** React 18+ with TypeScript
- **State Management:** Redux Toolkit
- **UI Library:** Material-UI (MUI)
- **Real-time Client:** Socket.IO Client
- **HTTP Client:** Axios
- **Routing:** React Router
- **Forms:** React Hook Form
- **Testing:** Jest, React Testing Library

### Infrastructure
- **Database:** PostgreSQL 15+
- **Message Queue:** Redis for session and WhatsApp state management
- **File Storage:** Local storage with Docker volumes
- **Containerization:** Docker & Docker Compose
- **WhatsApp State Management:** Redis for Baileys sessions

## Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        A[Customer Web App] 
        B[Attendant Dashboard]
        C[Admin Panel]
    end
    
    subgraph "API Gateway"
        D[Fastify Server]
        E[Socket.IO Server]
    end
    
    subgraph "Business Logic Layer"
        F[Chat Service]
        G[User Service]
        H[Queue Service]
        I[Analytics Service]
        J[WhatsApp Service]
    end
    
    subgraph "Data Layer"
        J[(PostgreSQL)]
        K[(Redis Cache)]
        L[File Storage]
    end
    
    subgraph "WhatsApp Integration"
        M[Baileys Client]
        N[WhatsApp Sessions]
    end
    
    F --> M
    M --> N
    N --> K
    
    A --> D
    B --> D
    C --> D
    A -.-> E
    B -.-> E
    
    D --> J
    E --> J
    
    F --> J[(PostgreSQL)]
    G --> J
    H --> K
    I --> J
    
    F --> L
```

## Frontend Architecture

### Component Hierarchy

```mermaid
graph TD
    App --> Router
    Router --> CustomerChat
    Router --> AttendantDashboard
    Router --> AdminPanel
    
    CustomerChat --> ChatWindow
    CustomerChat --> MessageInput
    CustomerChat --> FileUpload
    
    AttendantDashboard --> ConversationList
    AttendantDashboard --> ActiveChat
    AttendantDashboard --> AttendantStatus
    
    ActiveChat --> ChatWindow
    ActiveChat --> MessageInput
    ActiveChat --> CustomerInfo
    
    AdminPanel --> AttendantManagement
    AdminPanel --> Analytics
    AdminPanel --> SystemSettings
```

### State Management Architecture

```mermaid
graph LR
    subgraph "Redux Store"
        A[Auth State]
        B[Chat State]
        C[UI State]
        D[User State]
    end
    
    subgraph "Components"
        E[Chat Components]
        F[Dashboard Components]
        G[Admin Components]
    end
    
    E --> B
    F --> B
    F --> D
    G --> A
    G --> D
    
    subgraph "Middleware"
        H[Socket Middleware]
        I[API Middleware]
    end
    
    B --> H
    A --> I
```

### Key Components

#### CustomerChat Component
- **Purpose:** Main interface for customers to interact with support
- **Props:** `customerId`, `sessionId`
- **State:** `messages`, `connectionStatus`, `typingIndicator`
- **Features:** Real-time messaging, file upload, emoji support

#### AttendantDashboard Component
- **Purpose:** Main workspace for customer service representatives
- **Props:** `attendantId`, `permissions`
- **State:** `activeConversations`, `queuedChats`, `attendantStatus`
- **Features:** Multi-conversation management, quick responses, customer history

#### ConversationList Component
- **Purpose:** Display and manage active/queued conversations
- **Props:** `conversations`, `onSelectConversation`
- **State:** `selectedConversation`, `filterCriteria`
- **Features:** Search, filter, priority sorting

## Backend Architecture

### API Endpoints Reference

#### Fastify API Endpoints

##### Authentication Endpoints
| Method | Endpoint | Description | Auth Required | Validation Schema |
|--------|----------|-------------|---------------|-------------------|
| POST | `/api/auth/login` | Attendant/Admin login | No | `loginSchema` |
| POST | `/api/auth/refresh` | Refresh JWT token | Yes | `refreshSchema` |
| POST | `/api/auth/logout` | Logout user | Yes | - |

##### WhatsApp Integration Endpoints
| Method | Endpoint | Description | Auth Required | Validation Schema |
|--------|----------|-------------|---------------|-------------------|
| GET | `/api/whatsapp/qr` | Get QR code for connection | Admin | - |
| POST | `/api/whatsapp/connect` | Connect WhatsApp session | Admin | `connectSchema` |
| DELETE | `/api/whatsapp/disconnect` | Disconnect WhatsApp | Admin | - |
| GET | `/api/whatsapp/status` | Get connection status | Yes | - |

##### Chat Endpoints
| Method | Endpoint | Description | Auth Required | Validation Schema |
|--------|----------|-------------|---------------|-------------------|
| GET | `/api/chats` | Get conversations list | Yes | `querySchema` |
| GET | `/api/chats/:id` | Get conversation details | Yes | `paramsSchema` |
| POST | `/api/chats` | Create new conversation | Yes | `conversationSchema` |
| PUT | `/api/chats/:id/assign` | Assign chat to attendant | Yes | `assignSchema` |
| PUT | `/api/chats/:id/close` | Close conversation | Yes | `closeSchema` |

##### Message Endpoints
| Method | Endpoint | Description | Auth Required | Validation Schema |
|--------|----------|-------------|---------------|-------------------|
| GET | `/api/messages/:chatId` | Get chat messages | Yes | `paramsSchema` |
| POST | `/api/messages` | Send message to WhatsApp | Yes | `messageSchema` |
| POST | `/api/messages/upload` | Upload media file | Yes | `uploadSchema` |

#### User Management Endpoints
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/users/attendants` | List attendants | Admin |
| POST | `/api/users/attendants` | Create attendant | Admin |
| PUT | `/api/users/attendants/:id` | Update attendant | Admin |
| DELETE | `/api/users/attendants/:id` | Delete attendant | Admin |

### Data Models & Drizzle ORM Schemas

#### User Schema (Drizzle)
```typescript
import { pgTable, uuid, varchar, timestamp, integer, text } from 'drizzle-orm/pg-core';
import { z } from 'zod';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  password: text('password').notNull(), // hashed
  name: varchar('name', { length: 255 }).notNull(),
  role: varchar('role', { length: 20 }).notNull(), // 'admin' | 'attendant'
  status: varchar('status', { length: 20 }).default('offline'), // 'online' | 'offline' | 'busy'
  maxConcurrentChats: integer('max_concurrent_chats').default(5),
  skills: text('skills').array(), // ['technical', 'billing', 'general']
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  lastActivity: timestamp('last_activity')
});

// Zod validation schema
export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
  role: z.enum(['admin', 'attendant']),
  maxConcurrentChats: z.number().min(1).max(20).optional(),
  skills: z.array(z.string()).optional()
});
```

#### Customer Schema (Drizzle)
```typescript
export const customers = pgTable('customers', {
  id: uuid('id').primaryKey().defaultRandom(),
  whatsappId: varchar('whatsapp_id', { length: 50 }).unique().notNull(), // WhatsApp number
  name: varchar('name', { length: 255 }),
  email: varchar('email', { length: 255 }),
  phone: varchar('phone', { length: 20 }),
  profilePicUrl: text('profile_pic_url'),
  isBlocked: boolean('is_blocked').default(false),
  createdAt: timestamp('created_at').defaultNow(),
  lastActivity: timestamp('last_activity')
});

// Zod validation schema
export const customerSchema = z.object({
  whatsappId: z.string().min(10),
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional()
});
```

#### Conversation Schema (Drizzle)
```typescript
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
  tags: text('tags').array()
});

// Zod validation schema
export const conversationSchema = z.object({
  customerId: z.string().uuid(),
  attendantId: z.string().uuid().optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  category: z.string().optional(),
  subject: z.string().optional()
});
```

#### Message Schema (Drizzle)
```typescript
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
  readAt: timestamp('read_at')
});

// Zod validation schema
export const messageSchema = z.object({
  conversationId: z.string().uuid(),
  content: z.string().optional(),
  messageType: z.enum(['text', 'image', 'document', 'audio', 'video']),
  mediaUrl: z.string().url().optional(),
  fileName: z.string().optional()
});
```

#### WhatsApp Session Schema (Drizzle)
```typescript
export const whatsappSessions = pgTable('whatsapp_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  sessionId: varchar('session_id', { length: 100 }).unique().notNull(),
  phoneNumber: varchar('phone_number', { length: 20 }).notNull(),
  isConnected: boolean('is_connected').default(false),
  qrCode: text('qr_code'),
  sessionData: jsonb('session_data'), // Baileys session state
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  lastSeen: timestamp('last_seen')
});
```

### Business Logic Layer

#### WhatsApp Integration Service (Baileys)
```mermaid
graph TD
    A[WhatsApp Message] --> B[Baileys Client]
    B --> C{Message Type}
    C -->|Text| D[Text Processing]
    C -->|Media| E[Media Download]
    C -->|Contact| F[Contact Processing]
    
    D --> G[Store Message]
    E --> H[Store Media]
    F --> G
    
    G --> I[Find/Create Customer]
    I --> J{Existing Conversation?}
    J -->|Yes| K[Update Conversation]
    J -->|No| L[Create Conversation]
    
    K --> M[Queue for Attendant]
    L --> M
    M --> N[Notify Dashboard]
    
    subgraph "Outbound Messages"
        O[Attendant Reply] --> P[Format Message]
        P --> Q[Send via Baileys]
        Q --> R[Update Database]
    end
```

#### Baileys Client Configuration
```typescript
import { makeWASocket, DisconnectReason, useMultiFileAuthState } from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';

class WhatsAppService {
  private sock: WASocket | null = null;
  private qrCode: string | null = null;
  
  async initialize(sessionId: string) {
    const { state, saveCreds } = await useMultiFileAuthState(`./sessions/${sessionId}`);
    
    this.sock = makeWASocket({
      auth: state,
      printQRInTerminal: false,
      logger: pino({ level: 'silent' }),
      browser: ['MultiAttendant Bot', 'Chrome', '1.0.0']
    });
    
    // Handle connection updates
    this.sock.ev.on('connection.update', this.handleConnectionUpdate);
    // Handle incoming messages
    this.sock.ev.on('messages.upsert', this.handleIncomingMessage);
    // Save credentials
    this.sock.ev.on('creds.update', saveCreds);
  }
  
  private handleIncomingMessage = async (m: any) => {
    const message = m.messages[0];
    if (!message.key.fromMe && message.message) {
      await this.processIncomingMessage(message);
    }
  };
}
```

#### Queue Management Service
- **FIFO Queue:** First-in-first-out for standard requests
- **Priority Queue:** VIP customers and urgent issues get priority
- **Skill-based Routing:** Route based on attendant skills and issue category
- **Load Balancing:** Distribute chats evenly among available attendants

#### Message Processing Service
- **Real-time Delivery:** Socket.IO for instant message delivery
- **Message Persistence:** Store all messages in MongoDB
- **File Processing:** Handle file uploads and virus scanning
- **Message Validation:** Sanitize and validate message content

### Middleware & Interceptors

#### Fastify Plugins & Middleware

##### Authentication Plugin
```typescript
import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';
import { z } from 'zod';

const authPlugin = fp(async function (fastify) {
  await fastify.register(jwt, {
    secret: process.env.JWT_SECRET!,
    sign: { expiresIn: '24h' }
  });
  
  // Authentication decorator
  fastify.decorate('authenticate', async function (request, reply) {
    try {
      await request.jwtVerify();
    } catch (err) {
      reply.send(err);
    }
  });
  
  // Role-based authorization
  fastify.decorate('authorize', (roles: string[]) => {
    return async function (request: any, reply: any) {
      if (!roles.includes(request.user.role)) {
        reply.code(403).send({ error: 'Insufficient permissions' });
      }
    };
  });
});

export default authPlugin;
```

##### Validation Plugin (Zod)
```typescript
import fp from 'fastify-plugin';
import { z } from 'zod';

const validationPlugin = fp(async function (fastify) {
  fastify.setValidatorCompiler(({ schema }) => {
    return (data) => {
      try {
        return { value: schema.parse(data) };
      } catch (error) {
        return { error };
      }
    };
  });
});

// Zod schemas for validation
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export const messageSchema = z.object({
  conversationId: z.string().uuid(),
  content: z.string().min(1),
  messageType: z.enum(['text', 'image', 'document', 'audio'])
});

export default validationPlugin;
```

## Routing & Navigation

### Frontend Routes
```javascript
const routes = {
  '/': 'Customer Chat Interface',
  '/dashboard': 'Attendant Dashboard',
  '/admin': 'Admin Panel',
  '/admin/attendants': 'Attendant Management',
  '/admin/analytics': 'Analytics Dashboard',
  '/admin/settings': 'System Settings',
  '/login': 'Login Page'
}
```

### Socket.IO Event Routing
```javascript
const socketEvents = {
  // Connection events
  'connection': 'Client connects',
  'disconnect': 'Client disconnects',
  
  // Chat events
  'join-chat': 'Join conversation room',
  'leave-chat': 'Leave conversation room',
  'new-message': 'Send new message',
  'message-received': 'Acknowledge message receipt',
  'typing-start': 'User starts typing',
  'typing-stop': 'User stops typing',
  
  // Attendant events
  'attendant-online': 'Attendant comes online',
  'attendant-offline': 'Attendant goes offline',
  'assign-chat': 'Assign chat to attendant',
  'transfer-chat': 'Transfer chat to another attendant'
}
```

## API Integration Layer

### WhatsApp Integration Flow
```mermaid
sequenceDiagram
    participant C as WhatsApp User
    participant B as Baileys Client
    participant S as Socket.IO Server
    participant A as Attendant Dashboard
    participant D as PostgreSQL
    
    C->>B: Send WhatsApp Message
    B->>D: Store customer & message
    B->>S: Emit new message event
    S->>S: Add to attendant queue
    S->>A: Notify available attendants
    A->>S: Accept conversation
    S->>A: Load conversation history
    
    loop Message Exchange
        A->>S: Send reply
        S->>B: Format for WhatsApp
        B->>C: Send WhatsApp message
        B->>D: Store outbound message
        C->>B: Receive reply
    end
    
    A->>S: Close conversation
    S->>D: Update conversation status
```

### Docker Configuration

#### Docker Compose Setup
```yaml
# docker-compose.yml
version: '3.8'

services:
  # PostgreSQL Database
  postgres:
    image: postgres:15-alpine
    container_name: chatbot_postgres
    environment:
      POSTGRES_DB: chatbot_db
      POSTGRES_USER: chatbot_user
      POSTGRES_PASSWORD: chatbot_pass
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./init.sql:/docker-entrypoint-initdb.d/init.sql
    ports:
      - "5432:5432"
    networks:
      - chatbot_network

  # Redis Cache
  redis:
    image: redis:7-alpine
    container_name: chatbot_redis
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data
    ports:
      - "6379:6379"
    networks:
      - chatbot_network

  # Backend API
  api:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: chatbot_api
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://chatbot_user:chatbot_pass@postgres:5432/chatbot_db
      REDIS_URL: redis://redis:6379
      JWT_SECRET: your-super-secret-jwt-key
    volumes:
      - ./backend/sessions:/app/sessions
      - ./backend/uploads:/app/uploads
    ports:
      - "3000:3000"
    depends_on:
      - postgres
      - redis
    networks:
      - chatbot_network

  # Frontend
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    container_name: chatbot_frontend
    environment:
      REACT_APP_API_URL: http://localhost:3000
    ports:
      - "5173:5173"
    depends_on:
      - api
    networks:
      - chatbot_network

volumes:
  postgres_data:
  redis_data:

networks:
  chatbot_network:
    driver: bridge
```

#### Backend Dockerfile
```dockerfile
# backend/Dockerfile
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy source code
COPY . .

# Create necessary directories
RUN mkdir -p sessions uploads

# Build the application
RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
```

#### Frontend Dockerfile
```dockerfile
# frontend/Dockerfile
FROM node:18-alpine as builder

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

## Testing Strategy

### Testing Strategy

#### Unit Testing (Vitest)
```typescript
// tests/services/whatsapp.test.ts
import { describe, it, expect, vi } from 'vitest';
import { WhatsAppService } from '../src/services/whatsapp';

describe('WhatsAppService', () => {
  it('should process incoming text message', async () => {
    const service = new WhatsAppService();
    const mockMessage = {
      key: { remoteJid: '5511999999999@s.whatsapp.net', fromMe: false },
      message: { conversation: 'Hello' },
      messageTimestamp: Date.now()
    };
    
    const result = await service.processIncomingMessage(mockMessage);
    expect(result).toBeDefined();
    expect(result.content).toBe('Hello');
  });
});
```

#### Integration Testing
```typescript
// tests/integration/api.test.ts
import { build } from '../src/app';
import { test } from 'vitest';

test('should create conversation', async () => {
  const app = build({ logger: false });
  
  const response = await app.inject({
    method: 'POST',
    url: '/api/chats',
    headers: {
      authorization: 'Bearer valid-jwt-token'
    },
    payload: {
      customerId: 'customer-uuid',
      subject: 'Test conversation'
    }
  });
  
  expect(response.statusCode).toBe(201);
});
```

#### Database Testing (Drizzle)
```typescript
// tests/database/models.test.ts
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { users, customers } from '../src/db/schema';

const testDb = drizzle(postgres('postgresql://test:test@localhost:5433/test_db'));

describe('Database Models', () => {
  beforeAll(async () => {
    await migrate(testDb, { migrationsFolder: './drizzle' });
  });
  
  it('should create user', async () => {
    const user = await testDb.insert(users).values({
      email: 'test@example.com',
      name: 'Test User',
      role: 'attendant',
      password: 'hashed-password'
    }).returning();
    
    expect(user[0]).toBeDefined();
    expect(user[0].email).toBe('test@example.com');
  });
});
```

## Real-time Features Implementation

### WebSocket Connection Management
```mermaid
graph LR
    A[Client Connection] --> B{Authentication}
    B -->|Valid| C[Join User Room]
    B -->|Invalid| D[Reject Connection]
    
    C --> E{User Type}
    E -->|Customer| F[Join Customer Pool]
    E -->|Attendant| G[Join Attendant Pool]
    
    F --> H[Queue for Assignment]
    G --> I[Available for Chats]
    
    H --> J[Chat Assignment]
    I --> J
    J --> K[Private Chat Room]
```

### Database Migration & Schema Management

#### Drizzle Configuration
```typescript
// drizzle.config.ts
import type { Config } from 'drizzle-kit';

export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  driver: 'pg',
  dbCredentials: {
    connectionString: process.env.DATABASE_URL!,
  },
} satisfies Config;
```

#### Migration Example
```sql
-- drizzle/0001_initial.sql
CREATE TABLE IF NOT EXISTS "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"password" text NOT NULL,
	"name" varchar(255) NOT NULL,
	"role" varchar(20) NOT NULL,
	"status" varchar(20) DEFAULT 'offline',
	"max_concurrent_chats" integer DEFAULT 5,
	"skills" text[],
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	"last_activity" timestamp,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);

CREATE TABLE IF NOT EXISTS "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"whatsapp_id" varchar(50) NOT NULL,
	"name" varchar(255),
	"email" varchar(255),
	"phone" varchar(20),
	"profile_pic_url" text,
	"is_blocked" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"last_activity" timestamp,
	CONSTRAINT "customers_whatsapp_id_unique" UNIQUE("whatsapp_id")
);
```

## Security Considerations

### Authentication & Authorization
- **JWT Tokens:** Secure token-based authentication
- **Role-based Access:** Different permissions for customers, attendants, admins
- **Session Management:** Redis-based session storage
- **Password Security:** Bcrypt hashing with salt

### Data Protection
- **Input Validation:** Joi schema validation for all inputs
- **XSS Protection:** Sanitize user messages and file uploads
- **CORS Configuration:** Restrict cross-origin requests
- **Rate Limiting:** Prevent abuse and DDoS attacks
- **File Upload Security:** Virus scanning and file type validation

### Privacy & Compliance
- **Data Encryption:** Encrypt sensitive data at rest and in transit
- **Message Retention:** Configurable message retention policies
- **GDPR Compliance:** Data export and deletion capabilities
- **Audit Logging:** Track all system activities




















































































