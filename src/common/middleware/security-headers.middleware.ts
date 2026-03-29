import helmet from "helmet";

export function securityHeadersMiddleware(req: any, res: any, next: Function) {
  const middleware = helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https:"],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    dnsPrefetchControl: { allow: false },
    frameguard: { action: "deny" },
    ieNoOpen: {},
    xssFilter: true,
    noSniff: true,
  });

  middleware(req, res, next);
}
