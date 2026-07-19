import Groq from "groq-sdk";
import { ApiError } from "../utils/ApiError";

let client: Groq | null = null;

/**
 * Dev/demo mode: active when AI_MOCK_MODE=true is set explicitly, OR
 * automatically when no GROQ_API_KEY is configured at all. This lets
 * the whole app (UI, auth, DB, both AI features) run end-to-end with zero
 * API cost while you're waiting on a key/credits — swap in a real key
 * and mock mode turns itself off, no code changes needed.
 */
const isMockMode = () => process.env.AI_MOCK_MODE === "true" || !process.env.GROQ_API_KEY;

let mockBannerShown = false;
const logMockBannerOnce = () => {
  if (mockBannerShown) return;
  mockBannerShown = true;
  console.warn(
    "🌱 PlantPal AI running in MOCK MODE — no GROQ_API_KEY set (or AI_MOCK_MODE=true). " +
      "Care guides and identifications are simulated. Set GROQ_API_KEY in .env and restart to use real Groq responses."
  );
};

const getClient = (): Groq => {
  if (!client) {
    if (!process.env.GROQ_API_KEY) {
      throw new ApiError(500, "GROQ_API_KEY is not configured on the server");
    }
    client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return client;
};

// Groq's current text and vision model IDs — both are free-tier eligible.
// See https://console.groq.com/docs/models for the latest lineup;
// Groq's model lineup moves fast, so these are overridable via env vars.
const TEXT_MODEL = process.env.GROQ_TEXT_MODEL || "openai/gpt-oss-120b";
const VISION_MODEL = process.env.GROQ_VISION_MODEL || "qwen/qwen3.6-27b";

// Simulated network/"thinking" delay so the frontend loading states
// (spinners, skeletons) are visible and easy to demo in mock mode.
const mockDelay = (ms = 900) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Some Groq models (qwen3.x, gpt-oss) are reasoning models that can emit a
 * <think>...</think> trace before the actual answer, even when asked not
 * to. We ask the API to hide that via reasoning_format/reasoning_effort,
 * but this strips it defensively too — including an unterminated block,
 * which happens if the response gets cut off mid-thought before reaching
 * the real answer (the original symptom of the "could not be parsed"
 * error: max_tokens ran out during reasoning).
 */
const stripThinking = (text: string): string => {
  // Complete <think>...</think> blocks
  let cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, "");
  // Unterminated <think> block that ran out of tokens — drop everything
  // from <think> onward, since there's no real answer after it.
  cleaned = cleaned.replace(/<think>[\s\S]*$/i, "");
  return cleaned.trim();
};

/** Pulls out the first balanced {...} object from a string, ignoring any
 * surrounding prose the model added despite instructions not to. */
const extractJsonObject = (text: string): string => {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return text;
  return text.slice(start, end + 1);
};

interface CareGuideInput {
  title: string;
  category: string;
  careDifficulty: string;
  lightRequirement?: string;
  length: "short" | "detailed";
}

const buildMockCareGuide = (input: CareGuideInput): string => {
  const light = input.lightRequirement || "medium, indirect";
  const waterLine =
    input.careDifficulty === "Easy"
      ? "It's forgiving about watering — let the soil dry out fairly well between waterings and it will tolerate the occasional missed week."
      : input.careDifficulty === "Hard"
      ? "It's particular about watering — check the top inch of soil regularly and aim for a consistent schedule, since both over- and under-watering show up quickly."
      : "Water once the top couple of inches of soil feel dry, and adjust slightly with the seasons.";

  return (
    `${input.title} does best in ${light} light and generally falls into the "${input.careDifficulty.toLowerCase()}" care category for a ${input.category.toLowerCase()} plant. ` +
    `${waterLine} Average room temperature and humidity are fine for most homes; avoid placing it near cold drafts, heating vents, or air conditioning units, which can stress the leaves. ` +
    `Watch for yellowing lower leaves as a sign of overwatering, and crispy brown tips as a sign the air is too dry or it's had too much direct sun. Repot every year or two once roots begin to crowd the pot, moving up only one pot size at a time. ` +
    `\n\n[Simulated care guide — running in AI mock mode. Set GROQ_API_KEY to generate real, model-written guides.]`
  );
};

/**
 * AI Content Generator feature: produces a full plant care guide from
 * structured input (title/category/difficulty/light). Uses Groq's
 * OpenAI-compatible chat completions endpoint.
 */
export const generateCareGuide = async (input: CareGuideInput): Promise<string> => {
  if (isMockMode()) {
    logMockBannerOnce();
    await mockDelay();
    return buildMockCareGuide(input);
  }

  const groq = getClient();

  const wordTarget = input.length === "short" ? "80-120 words" : "220-300 words";

  const prompt = `You are a horticulture expert writing plant listing content for a plant marketplace called PlantPal.

Write a care guide for this plant:
- Name: ${input.title}
- Category: ${input.category}
- Care difficulty: ${input.careDifficulty}
- Light requirement: ${input.lightRequirement || "unspecified"}

Cover: watering schedule, light needs, ideal temperature/humidity, common problems and how to avoid them, and pet toxicity if relevant.
Length: ${wordTarget}. Write in plain paragraphs (no markdown headers, no bullet asterisks). Be specific and practical, not generic.`;

  const response = await groq.chat.completions.create({
    model: TEXT_MODEL,
    max_tokens: 900,
    // gpt-oss-120b is a reasoning model — keep effort low (this task doesn't
    // need deep reasoning) and hide the trace so `content` is just the guide.
    reasoning_effort: "low",
    reasoning_format: "hidden",
    messages: [{ role: "user", content: prompt }],
  } as any);

  const raw = response.choices[0]?.message?.content;
  if (!raw) {
    throw new ApiError(502, "AI did not return a text response");
  }
  const text = stripThinking(raw);
  if (!text) {
    throw new ApiError(502, "AI response was empty after removing its reasoning trace — try again");
  }
  return text.trim();
};

interface IdentificationResult {
  species: string;
  confidence: string;
  summary: string;
  careTips: string[];
  toxicity: string;
}

const MOCK_IDENTIFICATIONS: IdentificationResult[] = [
  {
    species: "Monstera Deliciosa (Swiss Cheese Plant)",
    confidence: "High",
    summary:
      "A mature Monstera with characteristic split, fenestrated leaves and visible aerial roots typical of a climbing specimen.",
    careTips: [
      "Water when the top two inches of soil are dry, roughly once a week.",
      "Provide bright, indirect light — direct sun can scorch the leaves.",
      "Give it a moss pole or trellis to climb as it matures for larger fenestrations.",
    ],
    toxicity: "Toxic to Pets",
  },
  {
    species: "Epipremnum aureum (Golden Pothos)",
    confidence: "High",
    summary:
      "A trailing vine with heart-shaped, variegated yellow-and-green leaves, one of the most common and forgiving houseplants.",
    careTips: [
      "Let soil dry out between waterings — pothos is prone to root rot if overwatered.",
      "Tolerates low to bright indirect light, but variegation is more vivid in brighter spots.",
      "Trim leggy vines to encourage bushier growth.",
    ],
    toxicity: "Toxic to Pets",
  },
  {
    species: "Sansevieria trifasciata (Snake Plant)",
    confidence: "Medium",
    summary:
      "Upright, stiff, sword-shaped leaves with light banding, consistent with a Snake Plant, though the photo angle makes the variety hard to pin down.",
    careTips: [
      "Water only once the soil is completely dry, about once a month.",
      "Tolerates low light well but grows faster in bright indirect light.",
      "Avoid overwatering — this is the most common cause of loss for this plant.",
    ],
    toxicity: "Toxic to Pets",
  },
  {
    species: "Zamioculcas zamiifolia (ZZ Plant)",
    confidence: "Medium",
    summary: "Glossy, dark green pinnate leaves growing from thick rhizomes, consistent with a ZZ Plant.",
    careTips: [
      "Extremely drought-tolerant — water only every 2-3 weeks.",
      "Thrives in low to bright indirect light, including windowless rooms.",
      "Avoid overwatering; rhizomes will rot in consistently damp soil.",
    ],
    toxicity: "Toxic to Pets",
  },
  {
    species: "Unidentifiable",
    confidence: "Low",
    summary: "The photo doesn't show enough leaf detail to confidently identify a species.",
    careTips: [
      "Try again with a closer, well-lit photo focused on a single leaf.",
      "Include the stem and any flowers if visible — they help narrow down species.",
      "Natural daylight tends to produce clearer results than indoor lamp light.",
    ],
    toxicity: "Unknown",
  },
];

const buildMockIdentification = (base64Image: string): IdentificationResult => {
  // Deterministic-but-varied pick based on image size, so repeated demo
  // uploads of the same photo return the same result, and different
  // photos are likely to return different ones.
  const index = base64Image.length % MOCK_IDENTIFICATIONS.length;
  const picked = MOCK_IDENTIFICATIONS[index];
  return {
    ...picked,
    summary: `${picked.summary} [Simulated identification — running in AI mock mode. Set GROQ_API_KEY for real image analysis.]`,
  };
};

/**
 * AI Image Understanding feature: identifies a plant species from a photo
 * and returns structured care info. Accepts a base64-encoded image and
 * sends it to Groq's vision model as a data URI, OpenAI-format.
 */
export const identifyPlantFromImage = async (
  base64Image: string,
  mediaType: "image/jpeg" | "image/png" | "image/webp"
): Promise<IdentificationResult> => {
  if (isMockMode()) {
    logMockBannerOnce();
    await mockDelay(1300);
    return buildMockIdentification(base64Image);
  }

  const groq = getClient();

  const response = await groq.chat.completions.create({
    model: VISION_MODEL,
    // Room for both the (hidden) reasoning trace and the real JSON answer —
    // 600 was too tight and let the model get cut off mid-thought.
    max_tokens: 1200,
    // qwen3.6 is a reasoning model — "none" skips the <think> trace
    // entirely for this task, and "hidden" is a second layer of defense
    // in case the model reasons anyway.
    reasoning_effort: "none",
    reasoning_format: "hidden",
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Identify the plant in this image. Respond ONLY with valid JSON (no markdown fences, no preamble, no explanation, no <think> tags) matching exactly this shape:
{
  "species": "common name (scientific name)",
  "confidence": "High" | "Medium" | "Low",
  "summary": "1-2 sentence description of the plant",
  "careTips": ["tip 1", "tip 2", "tip 3"],
  "toxicity": "Pet-Safe" | "Toxic to Pets" | "Unknown"
}
If the image does not clearly show a plant, set species to "Unidentifiable" and confidence to "Low".`,
          },
          {
            type: "image_url",
            image_url: { url: `data:${mediaType};base64,${base64Image}` },
          },
        ],
      },
    ],
  } as any);

  const raw = response.choices[0]?.message?.content;
  if (!raw) {
    throw new ApiError(502, "AI did not return a text response");
  }

  const cleaned = stripThinking(raw).replace(/```json|```/g, "").trim();
  if (!cleaned) {
    throw new ApiError(502, "AI response was empty after removing its reasoning trace — try again");
  }

  try {
    const parsed = JSON.parse(extractJsonObject(cleaned)) as IdentificationResult;
    return parsed;
  } catch {
    throw new ApiError(502, "AI returned a response that could not be parsed");
  }
};
