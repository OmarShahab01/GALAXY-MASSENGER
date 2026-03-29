export class HttpException extends Error {
  constructor(
    public message: string,
    public statusCode: number,
    public response?: any,
  ) {
    super(message);
    this.name = 'HttpException';
  }
}

export class UnauthorizedException extends HttpException {
  constructor(message = 'Unauthorized') {
    super(message, 401);
    this.name = 'UnauthorizedException';
  }
}

export class ForbiddenException extends HttpException {
  constructor(message = 'Forbidden') {
    super(message, 403);
    this.name = 'ForbiddenException';
  }
}

export class NotFoundException extends HttpException {
  constructor(message = 'Resource not found') {
    super(message, 404);
    this.name = 'NotFoundException';
  }
}

export class ConflictException extends HttpException {
  constructor(message = 'Conflict') {
    super(message, 409);
    this.name = 'ConflictException';
  }
}

export class BadRequestException extends HttpException {
  constructor(message = 'Bad request', response?: any) {
    super(message, 400, response);
    this.name = 'BadRequestException';
  }
}

export class ValidationException extends HttpException {
  constructor(validationErrors: any[]) {
    super('Validation failed', 422, { errors: validationErrors });
    this.name = 'ValidationException';
  }
}
