import "server-only";
import { randomUUID } from "node:crypto";
import type { components } from "@/generated/plantdocket-api";
import { signCaller, type Service } from "./caller";
import { config } from "./config";

export type Me = components["schemas"]["Me"];
export type ApiError = components["schemas"]["Error"];

type CallInit = { method?: string; body?: string; principalId: string | null; requestId?: string; idempotencyKey?: string };

/** Call a private service with the signed caller context. principalId null = service-only call. */
export function callLibrary(path: string, init: CallInit): Promise<Response> {
  return callService("library", path, init);
}

export async function callService(service: Service, path: string, init: CallInit): Promise<Response> {
  const c = config();
  return fetch(`${service === "transfer" ? c.transferUrl : c.libraryUrl}${path}`, {
    method: init.method ?? "GET",
    body: init.body,
    headers: {
      "x-pd-auth": signCaller(c.serviceName, c.serviceKey, init.principalId),
      "x-request-id": init.requestId ?? randomUUID(),
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...(init.idempotencyKey ? { "idempotency-key": init.idempotencyKey } : {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
}

export async function getMe(principalId: string): Promise<Me | null> {
  const res = await callLibrary("/v1/me", { principalId });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`library /v1/me failed: ${res.status} ${res.headers.get("x-request-id")}`);
  return res.json();
}
