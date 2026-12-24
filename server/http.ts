export class ApiError extends Error {
  constructor(public status: number, message: string, public field?: string) {
    super(message);
  }
}

export type ApiReq = {
  method: string;
  path: string; // e.g. /api/admin/login
  query: Record<string, string>;
  headers: Record<string, string | undefined>;
  body: unknown;
  ip?: string;
};

export type ApiRes = {
  status: number;
  headers: Record<string, string | string[]>;
  body: unknown; // object -> JSON, string -> sent as is
};

export const json = (status: number, body: unknown, headers: Record<string, string | string[]> = {}): ApiRes => ({
  status,
  headers: { 'Cache-Control': 'no-store', ...headers },
  body,
});

export const str = (v: unknown, max = 10000): string => (typeof v === 'string' ? v.slice(0, max) : '');
