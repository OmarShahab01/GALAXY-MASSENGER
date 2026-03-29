import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from "@nestjs/common";
import { diag, DiagConsoleLogger, DiagLogLevel } from "@opentelemetry/api";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { Resource } from "@opentelemetry/resources";
import { SemanticResourceAttributes } from "@opentelemetry/semantic-conventions";
import { ExpressInstrumentation } from "@opentelemetry/instrumentation-express";
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http";
import { WinstonInstrumentation } from "@opentelemetry/instrumentation-winston";
import { JaegerExporter } from "@opentelemetry/exporter-jaeger";
import { ZipkinExporter } from "@opentelemetry/exporter-zipkin";
import { ConfigService } from "@nestjs/config";
import { MetricsService } from "../metrics/metrics.service";

@Injectable()
export class TracingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger("Tracing");
  private sdk?: NodeSDK;

  constructor(
    private readonly configService: ConfigService,
    private readonly metricsService: MetricsService,
  ) {}

  onModuleInit() {
    this.initTracing();
  }

  onModuleDestroy() {
    this.sdk?.shutdown();
  }

  private initTracing() {
    if (this.configService.get<string>("OTEL_ENABLED") !== "true") {
      this.logger.log("OpenTelemetry tracing disabled");
      return;
    }

    // Set up diagnostics
    diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.ERROR);

    // Create resource with service info
    const resource = new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: this.configService.get<string>(
        "OTEL_SERVICE_NAME",
        "galaxy-messenger",
      ),
      [SemanticResourceAttributes.SERVICE_VERSION]:
        this.configService.get<string>("APP_VERSION", "1.0.0"),
      [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]:
        this.configService.get<string>("NODE_ENV", "development"),
    });

    // Create exporter based on configuration
    const exporterType = this.configService.get<string>(
      "OTEL_EXPORTER_TYPE",
      "jaeger",
    );
    let exporter;

    if (exporterType === "jaeger") {
      exporter = new JaegerExporter({
        endpoint: this.configService.get<string>(
          "OTEL_EXPORTER_JAEGER_ENDPOINT",
          "http://localhost:14268/api/traces",
        ),
      });
    } else if (exporterType === "zipkin") {
      exporter = new ZipkinExporter({
        url: this.configService.get<string>(
          "OTEL_EXPORTER_ZIPKIN_ENDPOINT",
          "http://localhost:9411/api/v2/spans",
        ),
      });
    } else {
      this.logger.warn(`Unknown exporter type: ${exporterType}`);
      return;
    }

    // Configure SDK
    this.sdk = new NodeSDK({
      resource,
      traceExporter: exporter,
      metricExporter: undefined, // Using Prometheus separately
      sampler: {
        type: "parentbased_always_on",
      },
      instrumentations: [
        new ExpressInstrumentation(),
        new HttpInstrumentation(),
        new WinstonInstrumentation({
          logLevel: "info",
        }),
      ],
    });

    // Initialize the SDK
    this.sdk.start();

    this.logger.log(`OpenTelemetry initialized with ${exporterType} exporter`);
  }
}
