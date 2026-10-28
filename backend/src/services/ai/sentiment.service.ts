/**
 * Sentiment analysis service.
 *
 * Classifies a review text as POSITIVE, NEGATIVE, or NEUTRAL using GPT-4.
 * Returns NEUTRAL on any error or timeout.
 */

import OpenAI from "openai";
import { env } from "../../env";

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });

const TIMEOUT_MS = 4500;

export async function classifySentiment(
  text: string
): Promise<"POSITIVE" | "NEGATIVE" | "NEUTRAL"> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await openai.chat.completions.create(
      {
        model: "gpt-4",
        messages: [
          {
            role: "user",
            content: `Classify as POSITIVE, NEGATIVE, or NEUTRAL. Reply with one word only.\n\nReview: ${text}`,
          },
        ],
        max_tokens: 5,
        temperature: 0,
      },
      { signal: controller.signal }
    );

    clearTimeout(timer);

    const raw = response.choices[0]?.message?.content?.trim().toUpperCase() ?? "";

    if (raw === "POSITIVE" || raw === "NEGATIVE" || raw === "NEUTRAL") {
      return raw;
    }

    return "NEUTRAL";
  } catch {
    clearTimeout(timer);
    return "NEUTRAL";
  }
}
