import type { NexusAiKind, NexusAiRequest } from "@/types";
import { NexusError } from "@/utils/errors";

function apiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
  return configured ? `${configured}/api/nexus` : "/api/nexus";
}

async function parseError(response: Response): Promise<never> {
  let message = "A inteligência ficou indisponível. O Nexus usará o modo local.";
  try { const payload = await response.json() as { error?: { message?: string } }; message = payload.error?.message ?? message; } catch { /* safe */ }
  throw new NexusError(response.status === 429 ? "rate_limited" : response.status >= 500 ? "server_error" : "invalid_response", message, response.status);
}

export async function requestNexusAi<T>(request: NexusAiRequest, options: { signal?: AbortSignal; timeoutMs?: number } = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.min(45_000, Math.max(2_000, options.timeoutMs ?? 35_000)));
  const abort = () => controller.abort(); options.signal?.addEventListener("abort", abort, { once: true });
  try {
    const response = await fetch(apiUrl(), {
      method: "POST", headers: { "Content-Type": "application/json", "X-Nexus-Client-Id": request.clientId, "X-Nexus-Request-Id": request.requestId },
      body: JSON.stringify(request), signal: controller.signal,
    });
    if (!response.ok) return await parseError(response);
    const payload = await response.json() as { result?: T };
    if (payload.result === undefined) throw new NexusError("invalid_response");
    return payload.result;
  } finally {
    clearTimeout(timeout); options.signal?.removeEventListener("abort", abort);
  }
}

export async function streamBrainResponse(
  request: NexusAiRequest & { kind: "brain" },
  onDelta: (delta: string) => void,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<{ content: string; model?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.min(60_000, Math.max(5_000, options.timeoutMs ?? 50_000)));
  const abort = () => controller.abort(); options.signal?.addEventListener("abort", abort, { once: true });
  try {
    const response = await fetch(`${apiUrl()}?stream=1`, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "text/event-stream", "X-Nexus-Client-Id": request.clientId, "X-Nexus-Request-Id": request.requestId },
      body: JSON.stringify(request), signal: controller.signal,
    });
    if (!response.ok) return await parseError(response);
    if (!response.body || typeof response.body.getReader !== "function") {
      const payload = await response.json() as { result?: { content?: string; model?: string } };
      const content = payload.result?.content ?? ""; onDelta(content); return { content, model: payload.result?.model };
    }
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = ""; let content = ""; let model: string | undefined;
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n"); buffer = events.pop() ?? "";
      for (const event of events) {
        const line = event.split("\n").find((item) => item.startsWith("data:")); if (!line) continue;
        const data = JSON.parse(line.slice(5).trim()) as { delta?: string; model?: string; done?: boolean; error?: string };
        if (data.error) throw new Error(data.error);
        if (data.delta) { content += data.delta; onDelta(data.delta); }
        if (data.model) model = data.model;
      }
    }
    return { content, ...(model ? { model } : {}) };
  } finally {
    clearTimeout(timeout); options.signal?.removeEventListener("abort", abort);
  }
}

export function buildAiRequest(kind: NexusAiKind, clientId: string, requestId: string, payload: unknown, context?: unknown): NexusAiRequest {
  return { kind, clientId, requestId, payload, ...(context !== undefined ? { context } : {}) };
}
