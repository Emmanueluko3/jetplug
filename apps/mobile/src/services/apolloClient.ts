import { ApolloClient, InMemoryCache, createHttpLink, ApolloLink, concat, Observable } from "@apollo/client";
import * as SecureStore from 'expo-secure-store';

const httpLink = createHttpLink({
  uri: `${process.env.EXPO_PUBLIC_API_URL?.replace('/api', '') || "http://localhost:4000"}/graphql`,
});

export const ACCESS_TOKEN_KEY = "accessToken";
export const REFRESH_TOKEN_KEY = "refreshToken";

export const getStoredAccessToken = () => SecureStore.getItemAsync(ACCESS_TOKEN_KEY);

export const storeAuthTokens = async (access: string, refresh: string) => {
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_TOKEN_KEY, access),
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refresh),
  ]);
};

export const clearAuthTokens = async () => {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
  ]);
};

const authMiddleware = new ApolloLink((operation, forward) => {
  return new Observable((observer) => {
    let subscription: { unsubscribe: () => void } | undefined;

    getStoredAccessToken()
      .then((token) => {
        operation.setContext({
          headers: {
            authorization: token && token !== "undefined" ? `Bearer ${token}` : "",
          },
        });

        subscription = forward(operation).subscribe(observer);
      })
      .catch((error) => observer.error(error));

    return () => subscription?.unsubscribe();
  });
});

export const apolloClient = new ApolloClient({
  link: concat(authMiddleware, httpLink),
  cache: new InMemoryCache(),
});
