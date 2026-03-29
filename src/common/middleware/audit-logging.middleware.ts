import winston from "winston";
import { Request, Response, NextFunction } from "express";
import { v4 as uuidv4 } from "uuid";

// Create a dedicated audit logger
const auditLogger = winston.createLogger({
  level: "debug",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json(),
  ),
});

if (process.env.NODE_ENV !== "production") {
  auditLogger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          return `${timestamp} ${level}: ${message} ${Object.keys(meta).length ? JSON.stringify(meta) : ""}`;
        }),
      ),
    }),
  );
}

export function auditLoggingMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const requestId = uuidv4();
  const startTime = Date.now();

  // Store requestId for this request
  (req as any).requestId = requestId;

  // Log request
  auditLogger.debug("Request received", {
    type: "request",
    requestId,
    method: req.method,
    url: req.url,
    ip: req.ip || req.connection?.remoteAddress,
    userAgent: req.get("user-agent"),
    timestamp: new Date().toISOString(),
  });

  // Capture response
  const originalSend = res.send;
  res.send = function (body) {
    const duration = Date.now() - startTime;

    auditLogger.debug("Request completed", {
      type: "response",
      requestId,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      contentLength: body?.length || 0,
      timestamp: new Date().toISOString(),
    });

    // @ts-ignore
    originalSend.apply(res, arguments);
  };

  next();
}
