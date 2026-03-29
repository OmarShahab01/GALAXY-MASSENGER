# Quick Start Guide

Get Galaxy Messenger running in 5 minutes!

## Option 1: Docker (Fastest)

```bash
# 1. Clone and enter directory
cd galaxy-messenger

# 2. Set environment variables
cp .env.example .env
# Edit .env and add strong JWT secrets:
# JWT_SECRET=<generate with: openssl rand -base64 32>
# JWT_REFRESH_SECRET=<another random string>

# 3. Start everything
docker-compose up -d

# 4. Check logs
docker-compose logs -f app

# 5. Access
# API: http://localhost:3000/api/v1
# Docs: http://localhost:3000/api/docs
# WS: ws://localhost:3000/ws
```

## Option 2: Local Development

```bash
# 1. Install dependencies
npm install

# 2. Set up PostgreSQL
createdb galaxy_messenger
psql galaxy_messenger < database/schema.sql

# 3. Start Redis
redis-server

# 4. Configure environment
cp .env.example .env
# Edit with your DB credentials and JWT secrets

# 5. Run migrations (optional, schema.sql already applied)
npm run migration:run

# 6. Start development server
npm run start:dev
```

## First Steps After Startup

### 1. Register a User
```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "username": "alice",
    "password": "password123"
  }'
```

### 2. Login
```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "password": "password123"
  }'
```

Save the `accessToken` from response.

### 3. Create a Chat
```bash
curl -X POST http://localhost:3000/api/v1/chats \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "participants": [
      { "userId": "UUID_OF_OTHER_USER" }
    ]
  }'
```

### 4. Test WebSocket
```javascript
const socket = io('ws://localhost:3000/ws', {
  auth: { token: 'YOUR_ACCESS_TOKEN' }
});

socket.on('connect', () => {
  console.log('Connected!');
  socket.emit('join-chat', { chatId: 'CHAT_UUID' });
});

socket.on('new-message', (message) => {
  console.log('New message:', message);
});

socket.emit('send-message', {
  chatId: 'CHAT_UUID',
  content: 'Hello!'
});
```

## Need Help?

- **Full API Docs**: http://localhost:3000/api/docs
- **Deployment Guide**: docs/DEPLOYMENT.md
- **API Reference**: docs/API.md
- **Project Summary**: PROJECT_SUMMARY.md
- **Issues**: Create an issue on GitHub

## Common Issues

### PostgreSQL connection refused
```bash
# Check if PostgreSQL is running
pg_isready
# Or start it
brew services start postgresql  # macOS
sudo systemctl start postgresql  # Linux
```

### Redis connection refused
```bash
# Check if Redis is running
redis-cli ping
# Should return PONG
# Or start it
redis-server
```

### Port already in use
```bash
# Change PORT in .env
PORT=3001
```

### Database errors
```bash
# Reset database (WARNING: loses data)
dropdb galaxy_messenger
createdb galaxy_messenger
psql galaxy_messenger < database/schema.sql
```

## What's Next?

1. **Read the API Docs**: Explore all endpoints
2. **Build a Client**: Use the WebSocket or REST API
3. **Deploy to Cloud**: Follow DEPLOYMENT.md
4. **Add Features**: See PROJECT_SUMMARY.md for Phase 2 features
5. **Scale Up**: Add load balancer, Redis cluster, read replicas

Enjoy building your messaging platform! 🚀
