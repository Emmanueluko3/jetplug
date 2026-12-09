let inMemoryAccessToken: string | null = null;

function scrubLegacyTokenStorage() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token?: string | null): void {
  inMemoryAccessToken = token && token !== "undefined" ? token : null;
  scrubLegacyTokenStorage();
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null;
  scrubLegacyTokenStorage();
}

export function hasAccessToken(): boolean {
  return Boolean(inMemoryAccessToken);
}
