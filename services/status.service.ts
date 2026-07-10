export type IntelligenceStatus = { configured: boolean; primaryModel: string; fallback: string };

export async function getIntelligenceStatus(signal?: AbortSignal): Promise<IntelligenceStatus | null> {
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
  const url = base ? `${base}/api/status` : "/api/status";
  try {
    const response = await fetch(url, { ...(signal ? { signal } : {}), headers: { Accept: "application/json" } });
    if (!response.ok || !(response.headers.get("content-type") ?? "").includes("application/json")) return null;
    return (await response.json()) as IntelligenceStatus;
  } catch {
    return null;
  }
}
