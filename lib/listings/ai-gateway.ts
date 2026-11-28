import {
  DraftModelError,
  photosForWriting,
  writingPrompt,
  type DraftPhoto,
  type WritingFacts,
} from "./ai-draft";

/**
 * Public AI Gateway catalog, November 2026: input and output token prices are both "0".
 * Text only. A free vision model is not selected here; photographs are not attached.
 * This module does not call the model unless `callWritingModel` is invoked.
 */
export const WRITING_MODEL = "nvidia/nemotron-3.5-lightning-free";

function failureCode(error: unknown): "ai-timeout" | "ai-unavailable" | "ai-rate-limited" | "ai-no-credit" | "ai-invalid" {
  if (error instanceof DraftModelError) return error.code;
  if (error instanceof SyntaxError) return "ai-invalid";
  const name = error instanceof Error ? error.name : "";
  if (name === "AbortError" || name === "TimeoutError") return "ai-timeout";
  const status =
    typeof error === "object" && error && "statusCode" in error ? Number((error as { statusCode?: number }).statusCode) : 0;
  if (status === 429) return "ai-rate-limited";
  if (status === 401 || status === 402 || status === 403) return "ai-no-credit";
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (
    message.includes("credit") ||
    message.includes("insufficient") ||
    message.includes("quota") ||
    message.includes("unauthenticated") ||
    name === "GatewayAuthenticationError"
  ) {
    return "ai-no-credit";
  }
  if (name === "NoObjectGeneratedError" || name === "AI_NoObjectGeneratedError") return "ai-invalid";
  return "ai-unavailable";
}

/**
 * Reads `AI_GATEWAY_API_KEY` from the environment via the AI SDK.
 * Callers must already have checked that the feature is on.
 * Tests do not call this.
 */
export async function callWritingModel(facts: WritingFacts, photos: DraftPhoto[]): Promise<unknown> {
  const { generateText, Output } = await import("ai");
  const { z } = await import("zod");
  const images = photosForWriting(photos);
  const prompt = writingPrompt(facts);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const result = await generateText({
      model: WRITING_MODEL,
      reasoning: "none",
      maxOutputTokens: 700,
      abortSignal: controller.signal,
      output: Output.object({
        schema: z.object({
          title: z.string(),
          description: z.string(),
        }),
      }),
      ...(images.length > 0
        ? {
            messages: [
              {
                role: "user" as const,
                content: [
                  { type: "text" as const, text: prompt },
                  ...images.map((photo) => ({
                    type: "file" as const,
                    mediaType: photo.contentType,
                    data: photo.bytes,
                  })),
                ],
              },
            ],
          }
        : { prompt }),
    });
    return result.output;
  } catch (error) {
    throw new DraftModelError(failureCode(error));
  } finally {
    clearTimeout(timer);
  }
}
