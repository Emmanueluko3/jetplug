import { ArgumentsHost, Catch, HttpException, HttpStatus } from "@nestjs/common";
import { GqlExceptionFilter } from "@nestjs/graphql";
import { GraphQLError } from "graphql";

interface StandardError {
  message: string;
  code: string;
  field?: string;
}

const statusCodeMap: Record<number, string> = {
  [HttpStatus.UNAUTHORIZED]: "UNAUTHENTICATED",
  [HttpStatus.FORBIDDEN]: "FORBIDDEN",
  [HttpStatus.NOT_FOUND]: "NOT_FOUND",
  [HttpStatus.BAD_REQUEST]: "VALIDATION_ERROR",
  [HttpStatus.CONFLICT]: "BOOKING_CONFLICT",
  [HttpStatus.TOO_MANY_REQUESTS]: "VALIDATION_ERROR",
};

@Catch()
export class AllExceptionsFilter implements GqlExceptionFilter {
  catch(exception: unknown, _host: ArgumentsHost) {
    const error = this.normalize(exception);

    return new GraphQLError(error.message, {
      extensions: {
        code: error.code,
        field: error.field,
      },
    });
  }

  private normalize(exception: unknown): StandardError {
    if (exception instanceof GraphQLError) {
      return {
        message: exception.message,
        code: String(exception.extensions.code ?? "INTERNAL_SERVER_ERROR"),
        field: typeof exception.extensions.field === "string" ? exception.extensions.field : undefined,
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      const body = typeof response === "object" && response !== null ? response : undefined;
      const message = this.getMessage(body, exception.message);

      return {
        message,
        code: this.getCode(body, statusCodeMap[status] ?? "INTERNAL_SERVER_ERROR"),
        field: this.getField(body),
      };
    }

    if (exception instanceof Error) {
      return {
        message: exception.message || "Internal server error",
        code: "INTERNAL_SERVER_ERROR",
      };
    }

    return {
      message: "Internal server error",
      code: "INTERNAL_SERVER_ERROR",
    };
  }

  private getMessage(body: object | undefined, fallback: string): string {
    if (!body || !("message" in body)) {
      return fallback;
    }

    const message = body.message;
    return Array.isArray(message) ? message[0] : String(message);
  }

  private getCode(body: object | undefined, fallback: string): string {
    if (!body || !("code" in body)) {
      return fallback;
    }

    return String(body.code);
  }

  private getField(body: object | undefined): string | undefined {
    if (!body || !("field" in body)) {
      return undefined;
    }

    return String(body.field);
  }
}
