import axios, { type AxiosRequestConfig } from "axios";
import type { ApiErrorBody } from "../types/api";

interface RetryableRequestConfig extends AxiosRequestConfig {
  _retry?: boolean;
}

const AUTH_SKIP_RETRY_PATHS = [
  "/auth/sign-in",
  "/auth/refresh",
  "/auth/sign-out",
];

let onPermissionsRefreshed: ((permissions: string[]) => void) | null = null;
let onUnauthorizedCallback: (() => void) | null = null;
let refreshPromise: Promise<string[]> | null = null;

export function registerAuthHandlers(handlers: {
  onPermissionsRefreshed?: (permissions: string[]) => void;
  onUnauthorized?: () => void;
}) {
  onPermissionsRefreshed = handlers.onPermissionsRefreshed ?? null;
  onUnauthorizedCallback = handlers.onUnauthorized ?? null;
}

const api = axios.create({
  baseURL: "/api/v1",
  withCredentials: true,
});

function shouldSkipRefresh(url?: string): boolean {
  if (!url) return false;
  return AUTH_SKIP_RETRY_PATHS.some((path) => url.includes(path));
}

async function performRefresh(): Promise<string[]> {
  if (!refreshPromise) {
    refreshPromise = api
      .post<{ permissions: string[] }>("/auth/refresh")
      .then((res) => {
        const permissions = Array.isArray(res.data?.permissions)
          ? res.data.permissions
          : [];
        onPermissionsRefreshed?.(permissions);
        return permissions;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!axios.isAxiosError(error)) {
      return Promise.reject(error);
    }

    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !shouldSkipRefresh(originalRequest.url)
    ) {
      originalRequest._retry = true;
      try {
        await performRefresh();
        return api.request(originalRequest);
      } catch (refreshError) {
        onUnauthorizedCallback?.();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

export function getApiErrorStatus(error: unknown): number | undefined {
  if (axios.isAxiosError(error)) {
    return error.response?.status;
  }
  return undefined;
}

export function extractApiErrorMessage(
  error: unknown,
  fallback = "So'rovni bajarishda xatolik yuz berdi.",
): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    if (!error.response) {
      return "Server bilan aloqa o'rnatib bo'lmadi. Tarmoqni tekshiring.";
    }
    const rawMessage = error.response.data?.message;
    if (Array.isArray(rawMessage)) {
      const joined = rawMessage
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .join(". ");
      if (joined) return joined;
    } else if (typeof rawMessage === "string" && rawMessage.trim().length > 0) {
      return rawMessage;
    }
    if (error.response.status === 403) {
      return "Sizda bu amal uchun ruxsat yo'q.";
    }
    if (error.response.status >= 500) {
      return "Serverda ichki xatolik yuz berdi.";
    }
  } else if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

export default api;
