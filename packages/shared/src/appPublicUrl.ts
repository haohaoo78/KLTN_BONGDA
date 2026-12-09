export const DEFAULT_APP_PUBLIC_URL = "http://localhost:5173";

export function resolveAppPublicUrl(value = DEFAULT_APP_PUBLIC_URL): string {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || !["http:", "https:"].includes(url.protocol) || url.href !== url.origin + "/") {
    throw new Error("APP_PUBLIC_URL must be an HTTP(S) origin without credentials, path, query or fragment");
  }
  return url.origin;
}

export function isLoopbackAppUrl(origin: string): boolean {
  return isLoopbackHostname(new URL(origin).hostname);
}

export function isLoopbackHostname(hostname: string): boolean {
  return ["localhost", "127.0.0.1", "[::1]"].includes(hostname.toLowerCase());
}
