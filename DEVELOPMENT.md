# Development setup instructions

## Prerequisites
- Node.js 18+
- Docker and Docker Compose
- PostgreSQL (if running locally)
- Redis (if running locally)

## Quick Start with Docker

1. Clone the repository:
```bash
git clone <repository-url>
cd teste-zatech
```

2. Start all services:
```bash
docker-compose up -d
```

3. Access the application:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- Health check: http://localhost:3001/health

## Development Setup

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Copy environment file:
```bash
cp .env.example .env
```

4. Start PostgreSQL and Redis (either via Docker or locally)

5. Run database migrations:
```bash
npm run db:migrate
```

6. Start development server:
```bash
npm run dev
```

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Copy environment file:
```bash
cp .env.example .env
```

4. Start development server:
```bash
npm run dev
```

## Default Login Credentials

- **Admin**: admin@chatbot.com / admin123
- **Attendant**: attendant@chatbot.com / attendant123

## API Documentation

### Authentication Endpoints
- `POST /api/auth/login` - Login user
- `POST /api/auth/refresh` - Refresh JWT token
- `POST /api/auth/logout` - Logout user
- `GET /api/auth/me` - Get current user info
- `PUT /api/auth/status` - Update user status

### WhatsApp Endpoints
- `GET /api/whatsapp/status` - Get WhatsApp connection status
- `GET /api/whatsapp/qr` - Get QR code for connection (Admin only)
- `POST /api/whatsapp/connect` - Initialize WhatsApp connection (Admin only)
- `DELETE /api/whatsapp/disconnect` - Disconnect WhatsApp (Admin only)

### Chat Endpoints
- `GET /api/chats` - Get conversations list
- `GET /api/chats/:id` - Get conversation details
- `GET /api/chats/:id/messages` - Get conversation messages
- `POST /api/chats` - Create new conversation
- `PUT /api/chats/:id/assign` - Assign conversation to attendant
- `PUT /api/chats/:id/close` - Close conversation

### Statistics Endpoints
- `GET /api/stats/queue` - Get queue statistics (Admin only)
- `GET /api/stats/attendants` - Get attendant statistics (Admin only)

## Database Schema

The system uses PostgreSQL with the following main tables:
- `users` - System users (admins and attendants)
- `customers` - WhatsApp customers
- `conversations` - Chat conversations
- `messages` - Individual messages
- `whatsapp_sessions` - WhatsApp connection sessions
- `quick_responses` - Pre-defined responses
- `chat_queue` - Queue management
- `file_uploads` - File upload tracking

## Socket.IO Events

### Client to Server
- `authenticate` - Authenticate socket connection
- `join-conversation` - Join a conversation room
- `leave-conversation` - Leave a conversation room
- `send-message` - Send a message
- `typing-start` / `typing-stop` - Typing indicators
- `mark-read` - Mark message as read
- `update-status` - Update user status

### Server to Client
- `authenticated` - Authentication successful
- `message-received` - New message received
- `conversation-assigned` - Conversation assigned to attendant
- `conversation-queued` - New conversation in queue
- `user-typing` - User typing indicator
- `user-status-changed` - User status update
- `notification` - System notification

## WhatsApp Integration

The system uses the Baileys library for WhatsApp Web integration:

1. **Connection**: Admin users can initiate WhatsApp connection
2. **QR Code**: System generates QR code for WhatsApp Web authentication
3. **Message Handling**: Incoming messages are processed and stored
4. **Auto-assignment**: Messages are automatically queued and assigned to available attendants
5. **Media Support**: Images, documents, audio, and video files are supported

## Features

### For Attendants
- Real-time chat interface
- Conversation management
- Message history
- File sharing
- Quick responses
- Typing indicators
- Status management

### For Administrators
- All attendant features
- WhatsApp connection management
- User management
- Queue statistics
- System monitoring
- Analytics dashboard

### System Features
- Real-time messaging with Socket.IO
- Automatic chat queue and assignment
- Intelligent routing based on attendant availability
- Conversation history and search
- File upload and media handling
- Mobile-responsive interface
- PWA (Progressive Web App) support

## Production Deployment

1. Set production environment variables
2. Build the applications:
```bash
# Backend
cd backend && npm run build

# Frontend
cd frontend && npm run build
```

3. Use Docker Compose for production:
```bash
docker-compose -f docker-compose.prod.yml up -d
```

## Monitoring and Logging

- Health checks available at `/health`
- Structured logging with Pino
- Database connection monitoring
- Socket.IO connection tracking
- WhatsApp connection status

## Security Considerations

- JWT token authentication
- Password hashing with bcrypt
- CORS configuration
- Input validation with Zod
- SQL injection prevention with Drizzle ORM
- XSS protection
- Rate limiting (recommended for production)

## Troubleshooting

### Common Issues

1. **WhatsApp not connecting**: Check if QR code is generated and scanned within time limit
2. **Socket disconnections**: Verify network connectivity and firewall settings
3. **Database connection errors**: Ensure PostgreSQL is running and credentials are correct
4. **File upload issues**: Check disk space and upload directory permissions

### Logs

- Backend logs: Available in console or configured log files
- Frontend errors: Check browser console
- Database logs: PostgreSQL server logs
- Docker logs: `docker-compose logs [service-name]`