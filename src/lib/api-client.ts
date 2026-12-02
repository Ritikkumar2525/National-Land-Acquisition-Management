export class ApiClientError extends Error {
  status: number;
  code?: string;
  details?: Record<string, string[] | undefined>;

  constructor(
    status: number,
    message: string,
    code?: string,
    details?: Record<string, string[] | undefined>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const headers = new Headers(init?.headers);
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(input, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const errObj = (data && typeof data === 'object' ? data : {}) as {
      error?: string;
      code?: string;
      details?: Record<string, string[] | undefined>;
    };
    throw new ApiClientError(
      res.status,
      errObj.error || `Request failed (${res.status})`,
      errObj.code,
      errObj.details
    );
  }

  return data as T;
}
