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

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=strong-password-here
DB_NAME=galaxy_messenger

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=optional-redis-password

# JWT (generate with: openssl rand -base64 32)
JWT_SECRET=your-secure-secret-min-32-chars
JWT_REFRESH_SECRET=another-secure-secret-min-32-chars
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Rate Limiting
RATE_LIMIT_WINDOW=60000
RATE_LIMIT_MAX=100

# CORS (set to your domain)
CORS_ORIGIN=https://yourdomain.com

# OpenTelemetry (optional but recommended)
OTEL_ENABLED=true
OTEL_SERVICE_NAME=galaxy-messenger
OTEL_EXPORTER_TYPE=jaeger
OTEL_EXPORTER_JAEGER_ENDPOINT=http://jaeger-collector:14268/api/traces

# Application Version
APP_VERSION=1.0.0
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

## Kubernetes Deployment

### Prerequisites

- Kubernetes cluster (v1.24+)
- `kubectl` configured
- Ingress controller (NGINX) installed: `helm install ingress-nginx ingress-nginx/ingress-nginx`
- (Optional) cert-manager for automatic TLS: `helm install cert-manager jetstack/cert-manager`
- External PostgreSQL and Redis (or deploy using provided manifests)

### Deployment Steps

1. **Create namespace**:

   ```bash
   kubectl apply -f k8s/namespace.yaml
   ```

2. **Create secrets** (edit first):

   ```bash
   kubectl create secret generic galaxy-messenger-secrets \
     --namespace galaxy-messenger \
     --from-literal=JWT_SECRET='your-secret' \
     --from-literal=JWT_REFRESH_SECRET='your-refresh-secret' \
     --from-literal=DB_PASSWORD='your-db-password'
   ```

3. **Create ConfigMap**:

   ```bash
   kubectl apply -f k8s/configmap.yaml
   ```

4. **Deploy application**:

   ```bash
   kubectl apply -f k8s/deployment.yaml
   kubectl apply -f k8s/service.yaml
   ```

5. **Setup Ingress** (for HTTPS):

   ```bash
   # Edit k8s/ingress.yaml to set your domain
   kubectl apply -f k8s/ingress.yaml
   ```

   Ensure you have TLS certificates. With cert-manager:

   ```yaml
   apiVersion: cert-manager.io/v1
   kind: ClusterIssuer
   metadata:
     name: letsencrypt-prod
   spec:
     acme:
       server: https://acme-v02.api.letsencrypt.org/directory
       email: admin@yourdomain.com
       privateKeySecretRef:
         name: letsencrypt-prod
       solvers:
         - http01:
             ingress:
               class: nginx
   ```

6. **Enable autoscaling**:

   ```bash
   kubectl apply -f k8s/hpa.yaml
   ```

7. **Verify deployment**:
   ```bash
   kubectl get pods -n galaxy-messenger
   kubectl get svc -n galaxy-messenger
   kubectl get ingress -n galaxy-messenger
   ```

### Logs Access

```bash
# View pod logs
kubectl logs -f deployment/galaxy-messenger-app -n galaxy-messenger

# If using a logging agent (Loki, EFK), query there
```

### Updating Deployment

```bash
# Build and push new image
docker build -t galaxy-messenger:latest .
docker push galaxy-messenger:latest

# Update image in deployment
kubectl set image deployment/galaxy-messenger-app \
  galaxy-messenger=galaxy-messenger:latest \
  -n galaxy-messenger

# Or use CD pipeline
```

## Scaling Guide

### Horizontal Scaling with Load Balancer

1. **Deploy multiple instances**:

```yaml
# docker-compose.yml scale
version: "3.8"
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
import { createAdapter } from "@socket.io/redis-adapter";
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
        { host: "db-read-1", port: 5432 },
        { host: "db-read-2", port: 5432 },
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

## Monitoring & Observability

### Application Metrics (Prometheus)

The application exposes Prometheus metrics at `/metrics` endpoint. The following metrics are collected:

- `galaxy_messenger_http_request_duration_seconds` (Histogram) - HTTP request latency
- `galaxy_messenger_http_requests_total` (Counter) - Total HTTP requests by method, route, status
- `galaxy_messenger_ws_connections_active` (Gauge) - Active WebSocket connections
- `galaxy_messenger_db_queries_total` (Counter) - Database queries by operation and entity
- `galaxy_messenger_message_processing_seconds` (Histogram) - Message processing latency

#### Prometheus Configuration

```yaml
scrape_configs:
  - job_name: "galaxy-messenger"
    scrape_interval: 15s
    static_configs:
      - targets:
          ["galaxy-messenger-service.galaxy-messenger.svc.cluster.local:3000"]
    metrics_path: /metrics
```

#### Grafana Dashboards

Import the provided dashboard (see `docs/grafana-dashboard.json`) to monitor:

- Request rates and latencies
- Error rates
- Active connections
- Database query performance
- System resources

### Distributed Tracing (OpenTelemetry)

OpenTelemetry is integrated for distributed tracing. Traces can be exported to Jaeger or Zipkin.

#### Configuration

Set the following environment variables:

```env
OTEL_ENABLED=true
OTEL_SERVICE_NAME=galaxy-messenger
OTEL_EXPORTER_TYPE=jaeger  # or zipkin
OTEL_EXPORTER_JAEGER_ENDPOINT=http://jaeger-collector:14268/api/traces
OTEL_EXPORTER_ZIPKIN_ENDPOINT=http://zipkin:9411/api/v2/spans
```

#### Jaeger Setup

```yaml
# Jaeger all-in-one for development
docker run -d --name jaeger \
-e COLLECTOR_ZIPKIN_HOST_PORT=:9411 \
-p 16686:16686 \
-p 6831:6831/udp \
-p 6832:6832/udp \
jaegertracing/all-in-one:latest
```

Visit `http://localhost:16686` to view traces.

### Structured Logging (Winston)

All application logs are structured JSON for easy parsing. Logs include:

- Request/Response audit trail
- Error stack traces
- Performance metrics

#### Log Collection

Configure your logging agent (Fluentd, Filebeat, Loki) to collect logs from:

- `stdout` (container logs)
- `logs/combined.log` (file, if mounted)
- `logs/error.log` (error-only file)

Example Loki query:

```
{app="galaxy-messenger"} |= "error"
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

### Alerting (Prometheus Alertmanager)

Create `alert-rules.yml` for Prometheus:

```yaml
groups:
  - name: galaxy_messenger
    rules:
      - alert: HighErrorRate
        expr: rate(galaxy_messenger_http_requests_total{status_code=~"5.."}[5m]) / rate(galaxy_messenger_http_requests_total[5m]) > 0.05
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
          description: "Error rate is above 5% for 2 minutes"

      - alert: HighLatency
        expr: histogram_quantile(0.95, rate(galaxy_messenger_http_request_duration_seconds_bucket[5m])) > 1
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "95th percentile latency > 1s"
          description: "HTTP request latency is high"

      - alert: ServiceDown
        expr: up{job="galaxy-messenger"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Galaxy Messenger is down"
          description: "No scrapes from Galaxy Messenger for more than 1 minute"

      - alert: HighMemoryUsage
        expr: (process_resident_memory_bytes{job="galaxy-messenger"} / process_virtual_memory_bytes{job="galaxy-messenger"}) > 0.8
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High memory usage"
          description: "Memory usage above 80% for 5 minutes"

      - alert: WSConnectionsHigh
        expr: galaxy_messenger_ws_connections_active > 10000
        for: 2m
        labels:
          severity: warning
        annotations:
          summary: "High number of WebSocket connections"
          description: "Current connections: {{ $value }}"
```

Configure Alertmanager to send notifications to Slack, PagerDuty, or Email.

### Logging

```typescript
import * as winston from "winston";

export const logger = winston.createLogger({
  level: "info",
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: "error.log", level: "error" }),
    new winston.transports.File({ filename: "combined.log" }),
    new winston.transports.Console(),
  ],
});
```

## CI/CD Pipeline

### GitHub Actions

This project includes a full CI/CD pipeline in `.github/workflows/`.

#### CI Pipeline (`ci.yml`)

Runs on every push to `main` or PR:

- Install dependencies with `npm ci`
- Lint code with ESLint
- Type check via `npm run build`
- Run unit tests (`npm test`) and E2E tests (`npm run test:e2e`)
- Upload coverage to Codecov

#### CD Pipeline (`cd.yml`)

Triggers on version tags (`v*.*.*`) or manual workflow dispatch:

- Build the Docker image using multi-stage build
- Push to GitHub Container Registry (GHCR)
- Deploy to Kubernetes cluster (staging or production)
- Run health checks post-deployment

##### Environment Setup

1. **Create GitHub secrets** in your repository settings:
   - `KUBECONFIG_BASE64` (base64-encoded kubeconfig)
   - `DOCKER_REGISTRY_USERNAME` and `DOCKER_REGISTRY_PASSWORD` (if using external registry)

2. **Configure deployment environments** (staging/production) by setting up the appropriate Kubernetes contexts.

##### Manual Deployment

From the GitHub Actions tab, you can manually trigger the `cd` workflow and select:

- `staging` environment for testing
- `production` environment for live release

##### Tagging Release

```bash
git tag v1.2.3
git push origin v1.2.3
```

The CD pipeline automatically builds, tags, and deploys the image with version labels.

### Alternative CI/CD Systems

The pipeline can be adapted for:

- **GitLab CI**
- **Jenkins**
- **CircleCI**
- **AWS CodePipeline**

Key steps:

1. Build Docker image
2. Push to registry
3. Update Kubernetes manifests or use `kubectl set image`
4. Run health checks
5. Optionally run database migrations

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

### Essential

- [x] JWT authentication with short-lived access tokens
- [x] Password hashing with bcrypt (12 rounds)
- [x] Rate limiting (100 req/min per IP)
- [x] Input validation (class-validator)
- [x] CORS configuration
- [x] SQL injection prevention (TypeORM parameterized queries)
- [x] Helmet security headers (HSTS, CSP, XSS, etc.)
- [x] Audit logging (request/response logs)
- [ ] **Change all default passwords** (DB, Redis)
- [ ] **Generate secure JWT secrets** (256+ bits, use openssl)
- [ ] **Enable HTTPS** (SSL/TLS certificates)
- [ ] **Configure firewall rules** (allow only 443/80 from LB, restrict DB/Redis)
- [ ] **Set up VPC/subnets** for isolation
- [ ] **Enable database connection encryption** (SSL mode require)
- [ ] **Set up Redis AUTH** if Redis is exposed
- [ ] **Regular security updates** (OS, dependencies)
- [ ] **Backup encryption** (at rest and in transit)
- [ ] **WAF integration** (Cloudflare, AWS WAF) for DDoS protection
- [ ] **Audit logging retention** (store logs centrally for 90+ days)
- [ ] **Penetration testing** before production launch
- [ ] **ISO 27001 / SOC2 compliance** if handling sensitive data

### Advanced

- [ ] Mutual TLS (mTLS) for service-to-service
- [ ] Secret management with Vault or cloud KMS
- [ ] Automated vulnerability scanning (dependencies, container images)
- [ ] Runtime application security testing (RAST)
- [ ] Anomaly detection on logs/metrics
- [ ] Zero-trust network policies in Kubernetes

## Support

For deployment issues, check:

1. Application logs: `logs/app.log`
2. Docker logs: `docker-compose logs app`
3. Database logs: `tail -f /var/log/postgresql/postgresql-*.log`
4. Redis logs: `tail -f /var/log/redis/redis-server.log`
