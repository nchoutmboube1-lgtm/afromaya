/**
 * Client for /api/v1, shared by the shop and the dashboard.
 * Signs in with Laravel's session cookie, so no token is kept in the browser.
 */

export type Locale = 'de' | 'fr' | 'en';

export class ApiError extends Error {
    constructor(
        readonly status: number,
        message: string,
        /** Validation messages by field, already translated. */
        readonly errors: Record<string, string[]> = {},
    ) {
        super(message);
    }
}

let locale: Locale = 'de';

export function setApiLocale(next: Locale): void {
    locale = next;
}

function csrfToken(): string | undefined {
    const cookie = document.cookie.split('; ').find((part) => part.startsWith('XSRF-TOKEN='));

    return cookie && decodeURIComponent(cookie.slice('XSRF-TOKEN='.length));
}

async function send(method: string, path: string, body?: unknown): Promise<Response> {
    const isForm = body instanceof FormData;
    const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': locale };

    if (method !== 'GET') {
        headers['X-XSRF-TOKEN'] = csrfToken() ?? '';
    }

    if (body !== undefined && !isForm) {
        headers['Content-Type'] = 'application/json';
    }

    return fetch(`/api/v1${path}`, {
        method,
        headers,
        credentials: 'same-origin',
        body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
}

async function refreshCsrfCookie(): Promise<void> {
    await fetch('/sanctum/csrf-cookie', { credentials: 'same-origin' });
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (method !== 'GET' && !csrfToken()) {
        await refreshCsrfCookie();
    }

    let response = await send(method, path, body);

    // 419: the session ended while the page was open. One new attempt with a fresh token.
    if (response.status === 419) {
        await refreshCsrfCookie();
        response = await send(method, path, body);
    }

    if (response.status === 204) {
        return undefined as T;
    }

    const json = await response.json().catch(() => null);

    if (!response.ok) {
        throw new ApiError(response.status, json?.message ?? response.statusText, json?.errors);
    }

    return json as T;
}

/** Every method returns the whole JSON answer, usually `{ data, meta? }`. */
export const api = {
    get: <T>(path: string) => request<T>('GET', path),
    post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
    put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
    delete: <T = void>(path: string) => request<T>('DELETE', path),
};
