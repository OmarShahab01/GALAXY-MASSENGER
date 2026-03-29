import { NestFactory } from "@nestjs/core";
import { ValidationPipe, RequestMethod } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";
import { TransformInterceptor } from "./common/interceptors/transform.interceptor";
import { auditLoggingMiddleware } from "./common/middleware/audit-logging.middleware";
import { securityHeadersMiddleware } from "./common/middleware/security-headers.middleware";
import { WinstonModule } from "@nestjs-winston";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Trust proxy (for HTTPS detection behind load balancer)
  app.set("trust proxy", 1);

  // Security headers middleware
  app.use(securityHeadersMiddleware);

  // Audit logging middleware
  app.use(auditLoggingMiddleware);

  // Global prefix - exclude health and metrics for monitoring
  app.setGlobalPrefix("api/v1", {
    exclude: [
      { path: "health", method: RequestMethod.ALL },
      { path: "metrics", method: RequestMethod.ALL },
    ],
  });

  // CORS - tighten for production
  const corsOrigin = process.env.CORS_ORIGIN || "*";
  app.enableCors({
    origin: corsOrigin === "*" ? true : corsOrigin.split(","),
    credentials: true,
  });

  // Global pipes
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Global filters
  app.useGlobalFilters(new AllExceptionsFilter());

  // Global interceptors
  app.useGlobalInterceptors(new TransformInterceptor());

  // Swagger
  const config = new DocumentBuilder()
    .setTitle("Galaxy Messenger API")
    .setDescription("Production-grade real-time messaging platform")
    .setVersion("1.0")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api/docs", app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
  console.log(`API Documentation: http://localhost:${port}/api/docs`);
  console.log(`Health: http://localhost:${port}/health`);
  console.log(`Metrics: http://localhost:${port}/metrics`);
}
bootstrap();
