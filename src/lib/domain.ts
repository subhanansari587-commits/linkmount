export const PRODUCTION_BASE_URL = 'https://high-profile.f2fintech.com';

/**
 * Resolves the canonical public base URL for links and QR code payloads.
 */
export function getBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, '');
  }
  if (process.env.NODE_ENV === 'production') {
    return PRODUCTION_BASE_URL;
  }
  return 'http://localhost:3000';
}
