export const getBaseUrl = () => import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export function getToken(): string | null {
  return localStorage.getItem('vince_token');
}

export function setToken(token: string) {
  localStorage.setItem('vince_token', token);
}

export function clearToken() {
  localStorage.removeItem('vince_token');
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  // #region agent log
  const baseUrl = getBaseUrl();
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  fetch('http://127.0.0.1:7468/ingest/03ef42e8-0084-497f-adf6-681c1c1c3adf',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'2b1257'},body:JSON.stringify({sessionId:'2b1257',location:'client.ts:apiFetch',message:'apiFetch start',data:{path,url,baseUrl,viteEnv:typeof import.meta.env.VITE_API_URL},timestamp:Date.now(),hypothesisId:'A'})}).catch(()=>{});
  // #endregion
  const token = getToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers: {
        ...(!isFormData && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    });
  } catch (e) {
    const err = e as Error;
    // #region agent log
    fetch('http://127.0.0.1:7468/ingest/03ef42e8-0084-497f-adf6-681c1c1c3adf',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'2b1257'},body:JSON.stringify({sessionId:'2b1257',location:'client.ts:apiFetch',message:'fetch threw',data:{url,name:err?.name,message:err?.message},timestamp:Date.now(),hypothesisId:'B_C_E'})}).catch(()=>{});
    // #endregion
    throw e;
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error((err as { message?: string }).message ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
