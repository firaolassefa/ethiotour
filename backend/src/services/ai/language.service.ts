/**
 * Language translation service.
 *
 * Translates tourism-scoped phrases between English and Amharic.
 * Priority:
 *   1. OpenAI GPT (if a valid key is configured)
 *   2. MyMemory free translation API (no key needed, any phrase)
 *   3. Built-in tourism phrase dictionary (offline fallback)
 */

import OpenAI from "openai";
import axios from "axios";
import { env } from "../../env";

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });
const TIMEOUT_MS = 4500;

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface TranslationResult {
  translation: string;
  category: string;
}

export interface TranslationError {
  error: "PHRASE_NOT_AVAILABLE";
  suggestions: string[];
}

export type TranslationResponse = TranslationResult | TranslationError;

// ─── Built-in tourism phrase dictionary ───────────────────────────────────────

const PHRASE_DICT: Record<string, { amharic: string; category: string }> = {
  // Greetings
  hello: { amharic: "ሰላም (Selam)", category: "greetings" },
  "good morning": {
    amharic: "እንደምን አደሩ (Endemin aderu)",
    category: "greetings",
  },
  "good evening": { amharic: "እንደምን ዋሉ (Endemin walu)", category: "greetings" },
  goodbye: { amharic: "ቸር ይስጥልኝ (Cher yistiligni)", category: "greetings" },
  "how are you": { amharic: "እንደምን ነህ? (Endemin neh?)", category: "greetings" },
  "my name is": { amharic: "ስሜ ... ነው (Sime ... new)", category: "greetings" },

  // Politeness
  "thank you": { amharic: "አመሰግናለሁ (Amesegnalehu)", category: "greetings" },
  please: { amharic: "እባክዎ (Ebakwo)", category: "greetings" },
  "excuse me": { amharic: "ይቅርታ (Yikirta)", category: "greetings" },
  sorry: { amharic: "ይቅርታ (Yikirta)", category: "greetings" },
  yes: { amharic: "አዎ (Awo)", category: "greetings" },
  no: { amharic: "አይ (Ay)", category: "greetings" },

  // Directions
  "where is the hotel": {
    amharic: "ሆቴሉ የት ነው? (Hotelu yet new?)",
    category: "directions",
  },
  "where is the restaurant": {
    amharic: "ሬስቶራንቱ የት ነው? (Restorantu yet new?)",
    category: "directions",
  },
  "where is the toilet": {
    amharic: "ሽንት ቤቱ የት ነው? (Shint betu yet new?)",
    category: "directions",
  },
  "where is the airport": {
    amharic: "አውሮፕላን ጣቢያ የት ነው? (Awropplan tabiya yet new?)",
    category: "directions",
  },
  "turn left": { amharic: "ወደ ግራ ዞር (Wede gra zor)", category: "directions" },
  "turn right": { amharic: "ወደ ቀኝ ዞር (Wede qen zor)", category: "directions" },
  "straight ahead": {
    amharic: "ቀጥ ብሎ ሂድ (Qet bilo hid)",
    category: "directions",
  },

  // Food
  "i am hungry": { amharic: "ሆዴ ታርቧል (Hode tarbwal)", category: "food" },
  water: { amharic: "ውሃ (Wuha)", category: "food" },
  coffee: { amharic: "ቡና (Buna)", category: "food" },
  injera: { amharic: "እንጀራ (Injera)", category: "food" },
  "the food is delicious": {
    amharic: "ምግቡ ጣፋጭ ነው (Migbu tafafach new)",
    category: "food",
  },
  "i am vegetarian": {
    amharic: "채식주의자 ነኝ (Vegetarian negn)",
    category: "food",
  },
  "what ethiopian food should i try": {
    amharic: "ምን የኢትዮጵያ ምግብ ልሞክር? (Min ye-Ethiopia migb limokir?)",
    category: "food",
  },

  // Accommodation
  "i have a reservation": {
    amharic: "ቦታ ቀድሜ ይዤ ነበር (Bota qedme yizhe neber)",
    category: "accommodation",
  },
  "how much per night": {
    amharic: "በአንድ ሌሊት ስንት ነው? (Be-and lelit sint new?)",
    category: "accommodation",
  },
  "check in": { amharic: "መግቢያ (Megbiya)", category: "accommodation" },
  "check out": { amharic: "መውጫ (Mewcha)", category: "accommodation" },

  // Emergencies
  "i need help": {
    amharic: "እርዳታ ያስፈልገኛል (Irdata yasfelignal)",
    category: "emergencies",
  },
  "please call a doctor": {
    amharic: "እባክዎ ዶክተር ይጥሩ (Ebakwo dokter yitru)",
    category: "emergencies",
  },
  "call the police": {
    amharic: "ፖሊስ ይጥሩ (Polis yitru)",
    category: "emergencies",
  },
  "i am lost": { amharic: "መንገዴን ጠፋ (Mengeden tefa)", category: "emergencies" },
  "i am sick": { amharic: "ታምሜ ነኝ (Tamme negn)", category: "emergencies" },

  // Travel
  "how much does this cost": {
    amharic: "ይህ ስንት ነው? (Yih sint new?)",
    category: "travel",
  },
  "how much": { amharic: "ስንት ነው? (Sint new?)", category: "travel" },
  "i want to visit lalibela": {
    amharic: "ላሊበላ መጎብኘት እፈልጋለሁ (Lalibela megobnet ifelgalehu)",
    category: "travel",
  },
  "what time does the tour start": {
    amharic: "ጉብኝቱ መቼ ይጀምራል? (Gubinyitu meche yijemliral?)",
    category: "travel",
  },
  "i need a guide": {
    amharic: "ጋይድ ያስፈልገኛል (Guide yasfelignal)",
    category: "travel",
  },
  "take me to": {
    amharic: "ወደ ... ውሰደኝ (Wede ... wisedenyi)",
    category: "travel",
  },

  // Culture
  "happy new year": {
    amharic: "መልካም አዲስ ዓመት (Melkam Addis Amet)",
    category: "culture",
  },
  timkat: {
    amharic: "ጥምቀት — Ethiopian Epiphany festival",
    category: "culture",
  },
  enkutatash: { amharic: "እንቁጣጣሽ — Ethiopian New Year", category: "culture" },
};

function findPhrase(
  phrase: string,
  direction: "en-am" | "am-en",
): TranslationResponse {
  if (direction === "en-am") {
    const key = phrase.toLowerCase().trim();
    const exact = PHRASE_DICT[key];
    if (exact) return { translation: exact.amharic, category: exact.category };

    // Partial match
    const partialKey = Object.keys(PHRASE_DICT).find(
      (k) => k.includes(key) || key.includes(k),
    );
    if (partialKey) {
      return {
        translation: PHRASE_DICT[partialKey]!.amharic,
        category: PHRASE_DICT[partialKey]!.category,
      };
    }

    // Suggest similar phrases
    const suggestions = Object.keys(PHRASE_DICT)
      .filter((k) => k.split(" ").some((w) => key.includes(w) && w.length > 3))
      .slice(0, 4);

    return {
      error: "PHRASE_NOT_AVAILABLE",
      suggestions:
        suggestions.length > 0
          ? suggestions
          : ["Hello", "Thank you", "I need help", "How much does this cost"],
    };
  } else {
    // am-en: search by Amharic value
    const normalized = phrase.trim().toLowerCase();
    const entry = Object.entries(PHRASE_DICT).find(([, v]) =>
      v.amharic.toLowerCase().includes(normalized),
    );
    if (entry) {
      return { translation: entry[0], category: entry[1].category };
    }
    return {
      error: "PHRASE_NOT_AVAILABLE",
      suggestions: ["ሰላም", "አመሰግናለሁ", "እርዳታ ያስፈልገኛል"],
    };
  }
}

// ─── Google Translate (unofficial free endpoint) ──────────────────────────────

async function translateViaGoogle(
  phrase: string,
  direction: "en-am" | "am-en",
): Promise<TranslationResponse> {
  const sl = direction === "en-am" ? "en" : "am";
  const tl = direction === "en-am" ? "am" : "en";
  const url = `https://translate.googleapis.com/translate_a/single`;

  try {
    const response = await axios.get(url, {
      params: {
        client: "gtx",
        sl,
        tl,
        dt: "t",
        q: phrase,
      },
      timeout: 8000,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
      },
    });

    // Response is a nested array: [[[translated, original, ...]]]
    const data = response.data as Array<Array<Array<string>>>;
    const translated = data?.[0]
      ?.map((chunk) => chunk?.[0] ?? "")
      .join("")
      .trim();

    if (translated && translated.toLowerCase() !== phrase.trim().toLowerCase()) {
      return { translation: translated, category: "general" };
    }
  } catch {
    // fall through
  }
  return findPhrase(phrase, direction);
}

// ─── MyMemory free translation API ────────────────────────────────────────────

async function translateViaMyMemory(
  phrase: string,
  direction: "en-am" | "am-en",
): Promise<TranslationResponse> {
  const langPair = direction === "en-am" ? "en|am" : "am|en";
  try {
    const response = await axios.get("https://api.mymemory.translated.net/get", {
      params: { q: phrase, langpair: langPair },
      timeout: 8000,
    });

    const data = response.data as {
      responseStatus: number;
      responseData: { translatedText: string };
      responseDetails?: string;
    };

    const translated = data.responseData?.translatedText ?? "";

    // Reject if: same as input, empty, or MyMemory quota error
    const isInvalid =
      !translated ||
      translated.trim().toLowerCase() === phrase.trim().toLowerCase() ||
      translated.toUpperCase().includes("QUERY LIMIT") ||
      translated.toUpperCase().includes("MYMEMORY");

    if (data.responseStatus === 200 && !isInvalid) {
      return {
        translation: translated,
        category: "general",
      };
    }
  } catch {
    // network error — fall through
  }
  // MyMemory failed or hit quota — try Google
  return translateViaGoogle(phrase, direction);
}

// ─── translate ─────────────────────────────────────────────────────────────────

export async function translate(
  phrase: string,
  direction: "en-am" | "am-en",
): Promise<TranslationResponse> {
  // Skip OpenAI if key is missing or is still the placeholder
  const apiKey = env.OPENAI_API_KEY;
  const hasRealKey =
    apiKey &&
    apiKey.startsWith("sk-") &&
    apiKey.length > 40 &&
    !apiKey.includes("your-openai") &&
    !apiKey.includes("placeholder");

  if (!hasRealKey) {
    // No AI key — use Google Translate free (browser-side proxy), then MyMemory
    const googleResult = await translateViaGoogle(phrase, direction);
    if (!("error" in googleResult)) return googleResult;
    return translateViaMyMemory(phrase, direction);
  }

  const fromLang = direction === "en-am" ? "English" : "Amharic";
  const toLang = direction === "en-am" ? "Amharic" : "English";

  // When OpenAI is available, translate ANY phrase freely — like Google Translate.
  // Include phonetic pronunciation for Amharic output so tourists can speak it.
  const systemPrompt = `You are a professional ${fromLang} to ${toLang} translator.
Translate the user's phrase accurately and naturally.
Always respond with valid JSON in exactly this format:
{ "translation": "<translated text with phonetic pronunciation in parentheses if translating to Amharic>", "category": "<best category: greetings|directions|food|accommodation|emergencies|travel|culture|general>" }
For Amharic translations, include both the Amharic script and romanized pronunciation, e.g.: "ሰላም (Selam)".
Never refuse to translate. If unsure, give your best translation.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await openai.chat.completions.create(
      {
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: phrase },
        ],
        temperature: 0.2,
      },
      { signal: controller.signal },
    );

    clearTimeout(timer);
    const raw = response.choices[0]?.message?.content ?? "{}";
    const cleaned = raw.replace(/```(?:json)?\n?/g, "").trim();
    const parsed = JSON.parse(cleaned) as TranslationResult;
    if (!parsed.translation || typeof parsed.translation !== "string")
      throw new Error("Invalid translation response");
    return {
      translation: parsed.translation,
      category: parsed.category || "general",
    };
  } catch {
    clearTimeout(timer);
    const googleResult = await translateViaGoogle(phrase, direction);
    if (!("error" in googleResult)) return googleResult;
    return translateViaMyMemory(phrase, direction);
  }
}
