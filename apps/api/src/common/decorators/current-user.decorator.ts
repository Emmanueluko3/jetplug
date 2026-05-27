import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { GqlExecutionContext } from "@nestjs/graphql";

export interface AuthenticatedUser {
  id: string;
  email?: string;
  phone?: string;
  role: string;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser | undefined => {
    const gqlContext = GqlExecutionContext.create(context);
    return gqlContext.getContext<{ req?: { user?: AuthenticatedUser } }>().req?.user;
  },
);
