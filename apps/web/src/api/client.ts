export const getBaseUrl = () =>
  import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export function getToken(): string | null {
  return localStorage.getItem("vince_token");
}

export function setToken(token: string) {
  localStorage.setItem("vince_token", token);
}

export function clearToken() {
  localStorage.removeItem("vince_token");
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const baseUrl = getBaseUrl();
  const url = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const token = getToken();
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers: {
        ...(!isFormData && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
        ...{'Ngrok-Skip-Browser-Warning': 'true'}
      },
    });
  } catch (e) {
    const err = e as Error;
    throw err;
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error((err as { message?: string }).message ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
