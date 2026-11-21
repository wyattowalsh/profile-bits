import { renderLlmsTxt } from "@/src/llms/llms-txt";

export const dynamic = "force-static";

/** Serve the configuration and widget inventory from the current Action schema. */
export function GET(): Response {
  return new Response(renderLlmsTxt(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
