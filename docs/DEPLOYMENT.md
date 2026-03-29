# Deployment Guide

## Development Setup

### Local PostgreSQL Setup

```bash
# Install PostgreSQL on macOS
brew install postgresql
brew services start postgresql

# Create database
createdb galaxy_messenger
```

```bash
# Install PostgreSQL on Ubuntu/Debian
sudo apt-get install postgresql postgresql-contrib
sudo -u postgres psql
CREATE DATABASE galaxy_messenger;
\q
```

### Local Redis Setup

```bash
# macOS
brew install redis
brew services start redis

# Ubuntu/Debian
sudo apt-get install redis-server
sudo systemctl start redis
```

### Initialize Database Schema

```bash
# Option 1: Using schema.sql directly
psql galaxy_messenger < database/schema.sql

# Option 2: Using TypeORM migrations (development)
npm run migration:generate
npm run migration:run
```

### Configure Environment

```bash
cp .env.example .env
# Edit .env with your local settings
# Generate JWT secrets:
openssl rand -base64 32
```

### Start Development Server

```bash
npm run install
npm run start:dev
```

The API will be available at:
- REST API: http://localhost:3000/api/v1
- WebSocket: ws://localhost:3000/ws
- API Docs: http://localhost:3000/api/docs

## Production Deployment

### Option 1: Docker (Recommended)

```bash
# Build and run
docker-compose up -d

# View logs
docker-compose logs -f app

# Stop
docker-compose down
```

**Environment Variables** for production:
```env
NODE_ENV=production
PORT=3000

# Strong secrets (generate with openssl rand -base64 32)
JWT_SECRET=your-secure-secret-min-32-chars
JWT_REFRESH_SECRET=another-secure-secret-min-32-chars

# PostgreSQL with strong password
DB_PASSWORD=strong-password-here

# Recommended: Enable Redis persistence
REDIS_PASSWORD=optional-redis-password
```

### Option 2: Manual Deployment

1. **Build the application**:
```bash
npm ci --only=production
npm run build
```

2. **Set up systemd service**:
```ini
# /etc/systemd/system/galaxy-messenger.service
[Unit]
Description=Galaxy Messenger
After=network.target postgresql.service redis.service

[Service]
Type=simple
User=galaxy
WorkingDirectory=/opt/galaxy-messenger
EnvironmentFile=/opt/galaxy-messenger/.env
ExecStart=/opt/galaxy-messenger/dist/main
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

3. **Run migrations**:
```bash
npm run migration:run
```

4. **Start service**:
```bash
sudo systemctl daemon-reload
sudo systemctl enable galaxy-messenger
sudo systemctl start galaxy-messenger
```

### Option 3: Cloud Platforms

#### Heroku

```bash
heroku create galaxy-messenger
heroku addons:create heroku-postgresql:standard-0
heroku addons:create heroku-redis:standard-0

heroku config:set JWT_SECRET=$(openssl rand -base64 32)
heroku config:set JWT_REFRESH_SECRET=$(openssl rand -base64 32)

git push heroku main
heroku run npm run migration:run
```

#### Railway

```bash
# Connect GitHub repo and auto-deploy
# Add PostgreSQL and Redis plugins
# Set env variables in dashboard
```

#### DigitalOcean App Platform

```bash
# Push to GitHub
# Create new app in DigitalOcean
# Add PostgreSQL and Redis components
# Configure environment variables
# Deploy
```

## Scaling Guide

### Horizontal Scaling with Load Balancer

1. **Deploy multiple instances**:
```yaml
# docker-compose.yml scale
version: '3.8'
services:
  app:
    # ... config
    deploy:
      replicas: 3
```

2. **Configure load balancer** (NGINX):
```nginx
upstream galaxy_backend {
    least_conn;
    server app1:3000;
    server app2:3000;
    server app3:3000;
}

server {
    listen 80;
    server_name api.galaxymessenger.com;

    location / {
        proxy_pass http://galaxy_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 7d;
        proxy_send_timeout 7d;
        proxy_read_timeout 7d;
    }
}
```

3. **Session persistence**: Add `ip_hash` or sticky sessions in Nginx

4. **Socket.io Adapter**: Enable Redis adapter in `main.ts`:
```typescript
import { createAdapter } from '@socket.io/redis-adapter';
const pubClient = new Redis({ url: process.env.REDIS_URL });
const subClient = pubClient.duplicate();
io.adapter(createAdapter(pubClient, subClient));
```

### Database Scaling

1. **Read replicas**: Configure TypeORM read replica:
```typescript
TypeOrmModule.forRootAsync({
  useFactory: () => ({
    ...typeOrmConfig,
    extra: {
      ...typeOrmConfig.extra,
      readOnlyReplicas: [
        { host: 'db-read-1', port: 5432 },
        { host: 'db-read-2', port: 5432 },
      ],
    },
  }),
});
```

2. **Connection pooling**: Increase pool size:
```typescript
extra: {
  connectionLimit: 50,
}
```

3. **Partitioning**: Partition messages table by date:
```sql
CREATE TABLE messages_2024_01 PARTITION OF messages
FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
```

### Redis Scaling

1. **Redis Cluster**:
```yaml
# redis-cluster.yaml
redis:
  image: redis:7-cluster
  command: redis-server --cluster-enabled yes
```

2. **Redis Sentinel** for high availability:
```yaml
redis-sentinel:
  image: redis:7
  command: redis-sentinel /etc/redis/sentinel.conf
```

## Monitoring

### Application Metrics

```typescript
// Add Prometheus metrics
import { MetricsModule } from '@willsoto/nestjs-prometheus';

@Module({
  imports: [
    MetricsModule.register(),
  ],
})
```

```bash
# Expose metrics at /metrics
```

### Health Checks

```bash
# API Health
curl http://localhost:3000/api/v1/health

# Expected response
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "uptime": 3600
}
```

### Logging

```typescript
import * as winston from 'winston';

export const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
    new winston.transports.Console(),
  ],
});
```

## CI/CD Pipeline

### GitHub Actions

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Use Node.js
        uses: actions/setup-node@v2
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run test
      - run: npm run lint

  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Deploy to Production
        run: |
          echo "${{ secrets.DOCKERFILE }}" > Dockerfile
          docker build -t galaxy-messenger .
          docker push galaxy-messenger
          # Deploy to your infrastructure
```

## Backup Strategy

### Database Backup

```bash
# Daily backup script
#!/bin/bash
BACKUP_DIR="/backups/postgres"
DATE=$(date +%Y%m%d_%H%M%S)
pg_dump galaxy_messenger > $BACKUP_DIR/backup_$DATE.sql

# Upload to S3
aws s3 cp $BACKUP_DIR/backup_$DATE.sql s3://galaxy-backups/
```

### Redis Backup

Redis automatically persists to disk with AOF (Append Only File):
```conf
# redis.conf
appendonly yes
appendfsync everysec
```

## Troubleshooting

### Common Issues

1. **Connection refused to PostgreSQL**:
```bash
# Check if PostgreSQL is running
pg_isready

# Reset password if needed
sudo -u postgres psql
ALTER USER postgres PASSWORD 'newpassword';
```

2. **Redis connection error**:
```bash
# Test Redis connection
redis-cli ping
# Should return PONG
```

3. **Migration fails**:
```bash
# Check if entities match schema
npm run schema:sync

# Revert last migration
npm run migration:revert

# Reset database (dev only)
dropdb galaxy_messenger && createdb galaxy_messenger
npm run schema:sync
```

4. **WebSocket not connecting**:
   - Check CORS settings
   - Verify token is being sent
   - Check firewall/proxy settings
   - Ensure Socket.io version compatibility

### Performance Issues

1. **High database load**:
   - Check indexes: `\di+` in psql
   - Monitor slow queries
   - Consider read replicas

2. **High memory usage**:
   - Check Redis memory: `redis-cli info memory`
   - Adjust TTLs
   - Scale vertically or add nodes

3. **Slow WebSocket**:
   - Check server resources
   - Consider Redis adapter for multi-server
   - Monitor connection count

## Security Checklist

- [ ] Change all default passwords
- [ ] Generate secure JWT secrets
- [ ] Enable HTTPS (SSL certificates)
- [ ] Configure firewall rules
- [ ] Set up VPC/subnets
- [ ] Enable database connection encryption
- [ ] Set up Redis AUTH
- [ ] Configure rate limiting
- [ ] Enable audit logging
- [ ] Regular security updates
- [ ] Backup encryption
- [ ] ISO 27001 compliance (if required)

## Support

For deployment issues, check:
1. Application logs: `logs/app.log`
2. Docker logs: `docker-compose logs app`
3. Database logs: `tail -f /var/log/postgresql/postgresql-*.log`
4. Redis logs: `tail -f /var/log/redis/redis-server.log`
