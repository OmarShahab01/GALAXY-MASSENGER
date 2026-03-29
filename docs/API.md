# Galaxy Messenger API Documentation

## Base Information

- **Base URL**: `/api/v1`
- **Authentication**: Bearer token (JWT)
- **Content-Type**: `application/json`
- **Response Format**: JSON

## Authentication Flow

1. Register: `POST /auth/register`
2. Login: `POST /auth/login` → returns accessToken + refreshToken
3. Access protected endpoints with `Authorization: Bearer <accessToken>`
4. When accessToken expires, use `POST /auth/refresh` with refreshToken

## API Endpoints

### Authentication

#### Register User
```http
POST /auth/register
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "username": "johndoe",
  "password": "securepassword",
  "firstName": "John",
  "lastName": "Doe"
}
```

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "username": "johndoe",
    "firstName": "John",
    "lastName": "Doe",
    "avatarUrl": null,
    "isOnline": false,
    "lastSeen": null,
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z"
  },
  "accessToken": "eyJhbGci...",
  "refreshToken": "eyJhbGci..."
}
```

#### Login User
```http
POST /auth/login
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "securepassword"
}
```

**Response**: Same as register

#### Refresh Access Token
```http
POST /auth/refresh
```

**Request Body:**
```json
{
  "refreshToken": "refresh-token-here"
}
```

**Response:**
```json
{
  "accessToken": "new-access-token",
  "refreshToken": "new-refresh-token"
}
```

### Users

#### Get User Profile
```http
GET /users/:id
```

**Authentication**: Required

**Response:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "username": "johndoe",
  "firstName": "John",
  "lastName": "Doe",
  "avatarUrl": null,
  "isOnline": true,
  "lastSeen": null,
  "createdAt": "2024-01-15T10:30:00.000Z",
  "updatedAt": "2024-01-15T10:30:00.000Z"
}
```

#### Search Users by Username
```http
GET /users/search/:username
```

**Authentication**: Required

**Query Parameters:**
- `username`: Partial username to search

**Response:**
```json
[
  {
    "id": "uuid",
    "email": "user@example.com",
    "username": "johndoe",
    ...
  }
]
```

### Chats

#### Create Chat (1-to-1)
```http
POST /chats
```

**Authentication**: Required

**Request Body:**
```json
{
  "participants": [
    { "userId": "uuid-of-other-user" }
  ]
}
```

**Response:**
```json
{
  "id": "chat-uuid",
  "type": "private",
  "lastMessageId": null,
  "createdAt": "2024-01-15T10:30:00.000Z",
  "participants": [
    {
      "id": "member-uuid",
      "userId": "uuid-of-creator",
      "role": "member",
      "joinedAt": "2024-01-15T10:30:00.000Z",
      "user": { /* user object */ }
    },
    {
      "id": "member-uuid",
      "userId": "uuid-of-other",
      "role": "member",
      "joinedAt": "2024-01-15T10:30:00.000Z",
      "user": { /* user object */ }
    }
  ]
}
```

#### Get User's Chats
```http
GET /chats
```

**Query Parameters:**
- `type` (optional): `private` or `group`

**Response:**
```json
[
  {
    "id": "chat-uuid",
    "type": "private",
    "lastMessageId": "message-uuid",
    "createdAt": "2024-01-15T10:30:00.000Z",
    "participants": [...],
    "lastMessage": { /* message object */ }
  }
]
```

#### Get Chat Details
```http
GET /chats/:chatId
```

**Response**: Same as chat object above

#### Send Message
```http
POST /chats/:chatId/messages
```

**Request Body:**
```json
{
  "content": "Hello, how are you?",
  "messageType": "text",  // text, image, file, video, audio
  "fileUrl": "https://...",  // optional, for media
  "fileName": "photo.jpg",   // optional
  "fileSize": 1024,          // optional
  "mimeType": "image/jpeg"   // optional
}
```

**Response:**
```json
{
  "id": "message-uuid",
  "chatId": "chat-uuid",
  "senderId": "user-uuid",
  "content": "Hello, how are you?",
  "messageType": "text",
  "fileUrl": null,
  "fileName": null,
  "fileSize": null,
  "mimeType": null,
  "isRead": false,
  "readAt": null,
  "createdAt": "2024-01-15T10:30:00.000Z"
}
```

#### Get Messages (Paginated)
```http
GET /chats/:chatId/messages?limit=50&offset=0
```

**Query Parameters:**
- `limit` (default: 50)
- `offset` (default: 0)
- `before` (timestamp to get messages before)

**Response:**
```json
{
  "messages": [
    {
      "id": "uuid",
      "chatId": "uuid",
      "senderId": "uuid",
      "content": "Hello",
      ...
      "sender": { /* user object */ }
    }
  ],
  "hasMore": true
}
```

#### Mark Messages as Read
```http
POST /chats/:chatId/read?messageId=message-uuid
```

**Query Parameters:**
- `messageId` (optional): Specific message to mark, if absent, all unread messages

**Response:**
```json
{
  "success": true
}
```

## WebSocket API

### Connection

```javascript
const socket = io('ws://localhost:3000/ws', {
  auth: {
    token: 'your-jwt-token'
  }
});
```

### Events

#### Client Emits

**join-chat**: Join a chat room to receive messages
```javascript
socket.emit('join-chat', { chatId: 'uuid' });
socket.on('joined', () => {});
```

**send-message**: Send a message
```javascript
socket.emit('send-message', {
  chatId: 'uuid',
  content: 'Hello world'
});
socket.on('message-sent', (message) => {});
```

**typing-start**: Start typing
```javascript
socket.emit('typing-start', { chatId: 'uuid' });
```

**typing-stop**: Stop typing
```javascript
socket.emit('typing-stop', { chatId: 'uuid' });
```

**mark-read**: Mark message as read
```javascript
socket.emit('mark-read', { chatId: 'uuid', messageId: 'uuid' });
```

#### Client Receives

**new-message**: New message in chat
```javascript
socket.on('new-message', (message) => {});
```

**typing-start**: Someone is typing
```javascript
socket.on('typing-start', { chatId, userId, username }) => {};
```

**typing-stop**: Someone stopped typing
```javascript
socket.on('typing-stop', { chatId, userId }) => {};
```

**messages-read**: Messages read by participant
```javascript
socket.on('messages-read', { chatId, userId, messageId }) => {});
```

**user-online**: User status changed
```javascript
socket.on('user-online', { userId, isOnline }) => {});
```

**user-offline**: User went offline
```javascript
socket.on('user-offline', { userId }) => {});
```

## Error Codes

| Status | Code | Description |
|--------|------|-------------|
| 400 | VALIDATION_ERROR | Invalid input |
| 401 | UNAUTHORIZED | Invalid or missing token |
| 403 | FORBIDDEN | Insufficient permissions |
| 404 | NOT_FOUND | Resource not found |
| 409 | CONFLICT | Duplicate resource (email/username) |
| 429 | RATE_LIMITED | Too many requests |
| 500 | INTERNAL_ERROR | Server error |

## Rate Limits

- Global: 100 requests per minute
- Login: 10 attempts per minute
- Register: 5 attempts per hour

## Best Practices

1. **Token Storage**: Store JWTs securely (HttpOnly cookies or secure storage)
2. **Token Refresh**: Refresh before expiry, implement exponential backoff on 401
3. **WebSocket**: Reconnect with exponential backoff
4. **Error Handling**: Handle all error codes appropriately
5. **Pagination**: Use limit/offset or cursor-based for large datasets
6. **Cache**: Cache user profiles and chat metadata on client

## SDKs

### JavaScript/TypeScript Client

```bash
npm install @galaxymessenger/client
```

### Example Usage

```javascript
import { GalaxyClient } from '@galaxymessenger/client';

const client = new GalaxyClient({
  baseURL: 'http://localhost:3000/api/v1',
  wsURL: 'ws://localhost:3000/ws'
});

// Login
await client.auth.login({ email, password });

// Get chats
const chats = await client.chats.getChats();

// Listen for messages
client.on('message', (message) => {
  console.log('New message:', message);
});
```
