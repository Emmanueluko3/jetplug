import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { GqlExecutionContext } from "@nestjs/graphql";
import pino from "pino";
import { Observable, tap } from "rxjs";

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = pino({
    name: LoggingInterceptor.name,
    redact: ["req.headers.authorization", "req.headers.cookie"],
  });

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const startedAt = Date.now();
    const requestLabel = this.getRequestLabel(context);

    return next.handle().pipe(
      tap({
        next: () => this.logger.info({ durationMs: Date.now() - startedAt }, `${requestLabel} completed`),
        error: (error: Error) =>
          this.logger.error({ durationMs: Date.now() - startedAt, error }, `${requestLabel} failed`),
      }),
    );
  }

  private getRequestLabel(context: ExecutionContext): string {
    if (context.getType<string>() === "graphql") {
      const gql = GqlExecutionContext.create(context);
      return `GraphQL ${gql.getInfo().parentType.name}.${gql.getInfo().fieldName}`;
    }

    const request = context.switchToHttp().getRequest<{ method?: string; url?: string }>();
    return `${request.method ?? "REQUEST"} ${request.url ?? ""}`.trim();
  }
}
