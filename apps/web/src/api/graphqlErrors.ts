import { CombinedGraphQLErrors } from "@apollo/client/errors";

export function getGraphQLErrorMessage(
  error: unknown,
  fallback = "Unknown error occurred",
): string {
  if (CombinedGraphQLErrors.is(error) && error.errors.length > 0) {
    return error.errors[0].message;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "graphQLErrors" in error &&
    Array.isArray((error as { graphQLErrors?: Array<{ message?: string }> }).graphQLErrors) &&
    (error as { graphQLErrors: Array<{ message?: string }> }).graphQLErrors.length > 0
  ) {
    return (error as { graphQLErrors: Array<{ message?: string }> }).graphQLErrors[0].message || fallback;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
