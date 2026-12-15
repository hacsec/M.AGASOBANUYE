export function normalizeApiBaseUrl(value: string | undefined, isProduction?: boolean): string
export function buildApiUrl(baseUrl: string, path: string): string
export function formatApiError(status: number, message?: string): string
