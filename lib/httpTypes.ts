import type { IncomingMessage } from 'http';

export interface ApiRequest extends IncomingMessage {
  method?: string;
  body?: unknown;
  query?: Record<string, unknown>;
  params?: Record<string, string | undefined>;
}

export interface ApiResponse {
  status(code: number): {
    json(body: unknown): unknown;
    send?(body: unknown): unknown;
  };
  setHeader(name: string, value: string): unknown;
}

export function getQueryStringParam(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return undefined;
}
