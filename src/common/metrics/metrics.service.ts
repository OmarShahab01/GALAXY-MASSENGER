import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Metrics } from "prom-client";
import { Inject } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class MetricsService implements OnModuleInit, OnModuleDestroy {
  private readonly counterMetrics: Map<string, Metrics.Counter> = new Map();
  private readonly histogramMetrics: Map<string, Metrics.Histogram> = new Map();
  private readonly gaugeMetrics: Map<string, Metrics.Gauge> = new Map();

  constructor(
    @Inject("METRICS_PREFIX")
    private readonly metricsPrefix: string,
    private readonly configService: ConfigService,
  ) {
    // Clear any existing metrics before registering new ones
    Metrics.clear();
  }

  onModuleInit() {
    this.registerDefaultMetrics();
  }

  onModuleDestroy() {
    // Clean up if needed
  }

  private registerDefaultMetrics() {
    // HTTP request metrics
    const httpRequestDurationMicroseconds = new Metrics.Histogram({
      name: `${this.metricsPrefix}_http_request_duration_seconds`,
      help: "Duration of HTTP requests in seconds",
      labelNames: ["method", "route", "status_code"],
      buckets: [0.1, 0.5, 1, 1.5, 2, 5, 10],
    });
    this.histogramMetrics.set(
      "http_request_duration",
      httpRequestDurationMicroseconds,
    );

    // HTTP requests total
    const httpRequestsTotal = new Metrics.Counter({
      name: `${this.metricsPrefix}_http_requests_total`,
      help: "Total number of HTTP requests",
      labelNames: ["method", "route", "status_code"],
    });
    this.counterMetrics.set("http_requests_total", httpRequestsTotal);

    // Active WebSocket connections
    const wsConnections = new Metrics.Gauge({
      name: `${this.metricsPrefix}_ws_connections_active`,
      help: "Number of active WebSocket connections",
    });
    this.gaugeMetrics.set("ws_connections_active", wsConnections);

    // Database query count
    const dbQueriesTotal = new Metrics.Counter({
      name: `${this.metricsPrefix}_db_queries_total`,
      help: "Total number of database queries",
      labelNames: ["operation", "entity"],
    });
    this.counterMetrics.set("db_queries_total", dbQueriesTotal);

    // Message processing latency
    const messageProcessingLatency = new Metrics.Histogram({
      name: `${this.metricsPrefix}_message_processing_seconds`,
      help: "Time spent processing messages",
      labelNames: ["type"],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
    });
    this.histogramMetrics.set(
      "message_processing_latency",
      messageProcessingLatency,
    );
  }

  // Helper methods to increment/observe metrics
  observeHttpRequestDuration(
    duration: number,
    method: string,
    route: string,
    statusCode: number,
  ) {
    const metric = this.histogramMetrics.get("http_request_duration");
    if (metric) {
      metric.observe(
        { method, route, statusCode: statusCode.toString() },
        duration / 1000,
      );
    }
  }

  incrementHttpRequests(method: string, route: string, statusCode: number) {
    const metric = this.counterMetrics.get("http_requests_total");
    if (metric) {
      metric.inc({ method, route, statusCode: statusCode.toString() });
    }
  }

  setWsConnections(count: number) {
    const metric = this.gaugeMetrics.get("ws_connections_active");
    if (metric) {
      metric.set(count);
    }
  }

  incrementDbQueries(operation: string, entity: string) {
    const metric = this.counterMetrics.get("db_queries_total");
    if (metric) {
      metric.inc({ operation, entity });
    }
  }

  observeMessageProcessingLatency(duration: number, type: string) {
    const metric = this.histogramMetrics.get("message_processing_latency");
    if (metric) {
      metric.observe({ type }, duration / 1000);
    }
  }

  getMetrics(): string {
    return Metrics.registerMetrics();
  }
}
