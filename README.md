# Galaxy Messenger

Production-grade real-time messaging platform built with NestJS, WebSocket, PostgreSQL, and Redis.

## Features

### MVP (Phase 1)

- **User System**: Registration, login, profile management, JWT + refresh rotation
- **1-to-1 Chat**: Private conversations with instant delivery
- **Real-time Updates**: Live message delivery via WebSocket (Socket.io)
- **Online/Offline Presence**: Track user availability via Redis
- **Typing Indicators**: See when someone is typing
- **Read Receipts**: Mark messages as read

### Production-Grade Features (Built-in)

- **Structured Logging**: Winston JSON logs for audit trail
- **Metrics & Monitoring**: Prometheus metrics endpoint (`/metrics`)
- **Distributed Tracing**: OpenTelemetry with Jaeger/Zipkin export
- **Security Headers**: Helmet.js (HSTS, CSP, XSS protection)
- **Request Auditing**: Audit middleware logs all HTTP requests
- **Rate Limiting**: Configurable per-endpoint throttling
- **Health Checks**: `/api/v1/health` endpoint for monitoring

### Phase 2 (Planned)

- Group chats (backend ready, needs UI)
- File upload (images, documents)
- Message search (PostgreSQL full-text)
- Message reactions
- Message editing/deletion
- Push notifications (FCM/APNs)
- End-to-end encryption (Signal Protocol)
- Voice/video calls (WebRTC)

## Architecture

### Clean Architecture

- **Domain Layer**: Entities, repository interfaces
- **Application Layer**: Services, DTOs, use cases
- **Infrastructure Layer**: TypeORM, Redis, Socket.io
- **Presentation Layer**: Controllers, Gateways, filters

### Key Design Patterns

- Repository pattern for data persistence abstraction
- Event-driven architecture for real-time
- CQRS for complex queries
- JWT with refresh rotation for stateless auth
- Redis pub/sub for scalable real-time

## Tech Stack

| Component          | Technology                            |
| ------------------ | ------------------------------------- |
| Backend            | NestJS (TypeScript)                   |
| Database           | PostgreSQL (TypeORM)                  |
| Cache/Realtime     | Redis (PubSub, presence)              |
| Realtime Transport | Socket.io                             |
| Auth               | JWT + Refresh Tokens (Passport.js)    |
| Hashing            | bcrypt (12 rounds)                    |
| Validation         | class-validator                       |
| API Docs           | Swagger / OpenAPI                     |
| Logging            | Winston (structured JSON)             |
| Metrics            | Prometheus (prom-client)              |
| Tracing            | OpenTelemetry SDK (Jaeger/Zipkin)     |
| Security           | Helmet.js (HSTS, CSP, XSS protection) |
| Container          | Docker + Docker Compose               |
| Orchestration      | Kubernetes (manifests included)       |

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 12+
- Redis 6+
- npm or yarn

### Installation

1. Clone and install dependencies:

```bash
npm install
```

2. Set up environment variables:

```bash
cp .env.example .env
# Edit .env with your configuration
```

Required environment variables:

```env
NODE_ENV=development
PORT=3000

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=yourpassword
DB_NAME=galaxy_messenger

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT (generate secure random strings)
JWT_SECRET=your-256-bit-secret-change-this
JWT_REFRESH_SECRET=another-secret-change-this
```

3. Set up PostgreSQL database:

```bash
createdb galaxy_messenger
psql galaxy_messenger < database/schema.sql
```

4. Start Redis server:

```bash
redis-server
```

5. Run the application:

```bash
# Development
npm run start:dev

# Production
npm run build
npm run start:prod
```

### Running Tests

```bash
# Unit tests
npm test

# E2E tests
npm run test:e2e

# Coverage
npm run test:cov
```

## API Documentation

Once running, visit: `http://localhost:3000/api/docs`

### Base URL

```
http://localhost:3000/api/v1
```

## API Endpoints

### Authentication

| Method | Endpoint         | Description          |
| ------ | ---------------- | -------------------- |
| POST   | `/auth/register` | Register a new user  |
| POST   | `/auth/login`    | Login user           |
| POST   | `/auth/refresh`  | Refresh access token |

### Users

| Method | Endpoint                  | Authentication | Description              |
| ------ | ------------------------- | -------------- | ------------------------ |
| GET    | `/users/:id`              | Required       | Get user profile         |
| GET    | `/users/search/:username` | Required       | Search users by username |

### Chats

| Method | Endpoint                  | Authentication | Description              |
| ------ | ------------------------- | -------------- | ------------------------ |
| POST   | `/chats`                  | Required       | Create a new chat        |
| GET    | `/chats`                  | Required       | Get user's chats         |
| GET    | `/chats/:chatId`          | Required       | Get chat details         |
| POST   | `/chats/:chatId/messages` | Required       | Send message             |
| GET    | `/chats/:chatId/messages` | Required       | Get messages (paginated) |
| POST   | `/chats/:chatId/read`     | Required       | Mark messages as read    |

## WebSocket Events

Connect to: `ws://localhost:3000/ws`

**Authentication**: Send token in handshake

```javascript
const socket = io("ws://localhost:3000/ws", {
  auth: { token: "your-jwt-token" },
});
```

### Client → Server

| Event          | Payload                                  | Description            |
| -------------- | ---------------------------------------- | ---------------------- |
| `join-chat`    | `{ chatId: string }`                     | Join a chat room       |
| `leave-chat`   | `{ chatId: string }`                     | Leave a chat room      |
| `send-message` | `{ chatId: string, content: string }`    | Send a message         |
| `typing-start` | `{ chatId: string }`                     | Start typing indicator |
| `typing-stop`  | `{ chatId: string }`                     | Stop typing indicator  |
| `mark-read`    | `{ chatId: string, messageId?: string }` | Mark as read           |

### Server → Client

| Event           | Payload                         | Description            |
| --------------- | ------------------------------- | ---------------------- |
| `new-message`   | `MessageDto`                    | New message received   |
| `message-sent`  | `MessageDto`                    | Your message confirmed |
| `typing-start`  | `{ chatId, userId, username }`  | Someone typing         |
| `typing-stop`   | `{ chatId, userId }`            | Typing stopped         |
| `messages-read` | `{ chatId, userId, messageId }` | Messages read          |
| `user-online`   | `{ userId, isOnline }`          | User status changed    |

## Database Schema

See `database/schema.sql` for complete schema including:

- **users**: User accounts with online status
- **chats**: Conversation groups
- **chat_members**: Chat membership with roles
- **messages**: Message storage with full metadata
- **refresh_tokens**: Token rotation tracking

### Key Features

- UUID primary keys
- Automatic timestamps
- Proper foreign key constraints
- Performance indexes
- ON DELETE CASCADE for cleanup
- Triggers for updated_at

## Scalability Plan

### Horizontal Scaling

1. **Load Balancing**: Deploy multiple instances behind a load balancer
2. **Database**: Use read replicas for scaling reads
3. **Redis Cluster**: For high availability and scaling pub/sub
4. **Socket.io Adapter**: Use Redis adapter for multi-server WebSocket

```typescript
// In production, enable Redis adapter
import { createAdapter } from "@socket.io/redis-adapter";
const pubClient = new Redis({ host: "redis", port: 6379 });
const subClient = pubClient.duplicate();
io.adapter(createAdapter(pubClient, subClient));
```

### Microservices Migration

When scaling beyond single service:

1. **Auth Service**: Authentication & user management
2. **Chat Service**: Message handling & persistence
3. **Presence Service**: Online status & connections
4. **Notification Service**: Push notifications
5. **Media Service**: File uploads & processing
6. **API Gateway**: Request routing & aggregation

### Message Queue Integration

For async processing (offline messages, notifications):

- **RabbitMQ/Kafka**: For event-driven processing
- **Redis Streams**: Simple message queuing
- **Bull/BullMQ**: Redis-based job queue (Node.js)

### CDN Integration

For file/media delivery:

- Upload directly to S3/R2 with pre-signed URLs
- Use CloudFlare/CloudFront for caching
- Process thumbnails asynchronously

## Security

### Implemented

- JWT authentication with short-lived access tokens (15 min)
- Refresh token rotation with revocation
- Password hashing with bcrypt (12 rounds)
- Input validation with class-validator
- CORS configuration
- Rate limiting (100 req/min)
- SQL injection prevention via TypeORM
- XSS protection via Input sanitization

### For Production

1. Use HTTPS everywhere
2. Stronger JWT secrets (256+ bits)
3. Enable HSTS
4. Implement CSRF protection
5. Audit logging
6. WAF integration
7. Security headers

## Performance Optimizations

### Database

- Indexes on all foreign keys and query filters
- Connection pooling
- Archival strategy for old messages
- Partitioning for large tables by date

### Redis

- TTL on all cache entries
- Pipeline for batch operations
- Connection reuse
- Proper memory management

### API

- Response caching where appropriate
- Pagination on all list endpoints
- Compression (gzip/brotli)
- Keep-alive connections

## Monitoring & Observability

### Recommended

- Application metrics (Prometheus)
- Distributed tracing (OpenTelemetry)
- Structured logging (Winston/Pino)
- Health checks endpoint
- Database query monitoring
- Redis connection monitoring

## Development Guidelines

### Code Style

```bash
# Format code
npm run format

# Lint
npm run lint
```

### Database Migrations

```bash
# Generate migration after entity changes
npm run migration:generate

# Run migrations
npm run migration:run

# Revert migration
npm run migration:revert

# Sync schema (dev only)
npm run schema:sync
```

## Project Structure

```
src/
├── config/              # Configuration files
├── entities/            # TypeORM entities
├── modules/             # Feature modules
│   ├── auth/           # Authentication
│   ├── users/          # User management
│   ├── chats/          # Chat & messages
│   └── ...
├── gateways/           # WebSocket gateways
├── common/             # Shared utilities
│   ├── exceptions/
│   ├── filters/
│   ├── guards/
│   ├── interceptors/
│   └── pipes/
├── dto/                # Shared DTOs
├── events/             # Domain events
├── interfaces/         # TypeScript interfaces
├── app.module.ts       # Root module
└── main.ts             # Bootstrap

database/
├── schema.sql          # Complete database schema
└── migrations/         # TypeORM migrations
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Follow clean architecture principles
4. Write tests for new features
5. Ensure all tests pass
6. Submit a pull request

## License

MIT

## Support

For issues and feature requests, use GitHub Issues.
