import { fetchAuthSession } from "aws-amplify/auth";
import { MOCK, mockApi } from "../dev/mock";

const API_URL = import.meta.env.VITE_API_URL;

// One error type for every failed API call, so pages can check
// `err.code === "PROFILE_NOT_FOUND"` or show `err.fields` next to form inputs.
export class ApiError extends Error {
  status: number;
  code?: string;
  fields?: Record<string, string>;

  constructor(status: number, message: string, code?: string, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

// Calls our API with the signed-in user's ID token attached.
// Amplify refreshes the token on its own when it's close to expiring.
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (MOCK) {
    try {
      return (await mockApi(path, init)) as T;
    } catch (e) {
      const m = e as { mockStatus: number; code: string; message: string };
      throw new ApiError(m.mockStatus, m.message, m.code);
    }
  }

  const session = await fetchAuthSession();
  const idToken = session.tokens?.idToken?.toString();
  if (!idToken) {
    throw new ApiError(401, "Your session has expired. Please sign in again.", "NOT_SIGNED_IN");
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", idToken);
  if (init.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(API_URL + path, { ...init, headers });
  } catch {
    throw new ApiError(0, "Can't reach Dibs right now. Check your internet connection.");
  }

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      res.status === 401
        ? "Your session has expired. Please sign in again."
        : typeof data?.message === "string"
          ? data.message
          : "Something went wrong. Please try again.";
    throw new ApiError(res.status, message, data?.code, data?.fields);
  }

  return data as T;
}
