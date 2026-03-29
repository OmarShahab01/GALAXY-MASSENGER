import { Module } from "@nestjs/common";
import { WinstonModule as NestWinstonModule } from "@nestjs-winston";
import { utilities as nestWinstonModuleUtilities } from "@nestjs-winston/utilities";
import * as winston from "winston";

@Module({})
export class WinstonModule {
  static forRoot() {
    return NestWinstonModule.forRoot({
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.errors({ stack: true }),
            winston.format.colorize({ all: true }),
            winston.format.printf(
              (info) => `${info.timestamp} ${info.level}: ${info.message}`,
            ),
          ),
        }),
        ...(process.env.NODE_ENV === "production"
          ? [
              new winston.transports.File({
                filename: "logs/error.log",
                level: "error",
                format: winston.format.combine(
                  winston.format.timestamp(),
                  winston.format.errors({ stack: true }),
                  winston.format.json(),
                ),
              }),
              new winston.transports.File({
                filename: "logs/combined.log",
                format: winston.format.combine(
                  winston.format.timestamp(),
                  winston.format.json(),
                ),
              }),
            ]
          : []),
      ],
      exitOnError: false,
    });
  }
}
