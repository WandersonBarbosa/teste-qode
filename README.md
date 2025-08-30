# Multi-Attendant Chatbot System

A real-time multi-attendant chatbot system integrated with WhatsApp using Baileys API that enables multiple customer service representatives to handle customer inquiries simultaneously.

## Features

- 🚀 WhatsApp integration with Baileys API
- 💬 Real-time messaging with WebSocket support
- 👥 Multiple attendant management
- 🎯 Intelligent chat routing and queue system
- 📊 Conversation history and analytics
- 📎 File sharing capabilities (images, documents, audio)
- 🤖 Automated responses and chatbot integration
- 📱 Mobile-responsive web interface
- 🐳 Docker containerization for easy deployment

## Technology Stack

### Backend
- Node.js 18+
- Fastify (Web Framework)
- Baileys (WhatsApp API)
- Socket.IO (Real-time Communication)
- PostgreSQL (Database)
- Drizzle ORM (Database ORM)
- Zod (Validation)
- Redis (Session Management)

### Frontend
- React 18+ with TypeScript
- Material-UI (MUI)
- Redux Toolkit (State Management)
- Socket.IO Client
- React Hook Form

## Quick Start

### Prerequisites
- Docker and Docker Compose
- Node.js 18+ (for development)

### Running with Docker

1. Clone the repository:
```bash
git clone <repository-url>
cd teste-zatech
```

2. Start the services:
```bash
docker-compose up -d
```

3. Access the application:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- Database: localhost:5432

### Development Setup

1. Install dependencies:
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

2. Set up environment variables:
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

3. Run the development servers:
```bash
# Backend
cd backend
npm run dev

# Frontend (in another terminal)
cd frontend
npm start
```

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend       │    │   WhatsApp      │
│   (React)       │◄──►│   (Fastify)     │◄──►│   (Baileys)     │
│                 │    │                 │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Socket.IO     │    │   PostgreSQL    │    │   Redis         │
│   (Real-time)   │    │   (Database)    │    │   (Sessions)    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## API Documentation

### Authentication
- `POST /api/auth/login` - Login attendant/admin
- `POST /api/auth/refresh` - Refresh JWT token
- `POST /api/auth/logout` - Logout user

### WhatsApp Integration
- `GET /api/whatsapp/qr` - Get QR code for connection
- `POST /api/whatsapp/connect` - Connect WhatsApp session
- `DELETE /api/whatsapp/disconnect` - Disconnect WhatsApp
- `GET /api/whatsapp/status` - Get connection status

### Chats
- `GET /api/chats` - Get conversations list
- `GET /api/chats/:id` - Get conversation details
- `POST /api/chats` - Create new conversation
- `PUT /api/chats/:id/assign` - Assign chat to attendant
- `PUT /api/chats/:id/close` - Close conversation

### Messages
- `GET /api/messages/:chatId` - Get chat messages
- `POST /api/messages` - Send message
- `POST /api/messages/upload` - Upload media file

## Environment Variables

### Backend (.env)
```
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://chatbot_user:chatbot_password@localhost:5432/chatbot_db
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-super-secure-jwt-secret-here
```

### Frontend (.env)
```
REACT_APP_API_URL=http://localhost:3001
REACT_APP_SOCKET_URL=http://localhost:3001
```

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.