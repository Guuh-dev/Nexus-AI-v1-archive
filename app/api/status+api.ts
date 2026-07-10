import { FREE_ROUTER, PRIMARY_MODEL } from "@/constants/models";

export function GET(): Response {
  return Response.json(
    {
      configured: Boolean(process.env.OPENROUTER_API_KEY),
      primaryModel: PRIMARY_MODEL,
      fallback: FREE_ROUTER,
    },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
