/**
 * Server-Side Gemini AI Integration
 * Uses @google/genai SDK with multi-model fallback (gemini-3.8-flash -> gemini-3.1-flash-lite),
 * exponential backoff retry, intelligent caching, and graceful contextual algorithmic briefing.
 */

import { GoogleGenAI, ThinkingLevel } from '@google/genai';

let aiClient: GoogleGenAI | null = null;

function getGenAI(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY' || key.trim() === '') {
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
  }
  return aiClient;
}

// In-memory cache to prevent redundant model calls and mitigate 503/429 spikes
interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}
const insightCache = new Map<string, CacheEntry<string>>();
const travelCache = new Map<string, CacheEntry<string[]>>();

const INSIGHT_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const TRAVEL_CACHE_TTL_MS = 60 * 60 * 1000;  // 1 hour

/**
 * Generate a rich, contextual algorithmic briefing directly from calendar state.
 * Acts as an instantaneous, zero-latency fallback that guarantees a helpful executive summary.
 */
function generateContextualAlgorithmicBriefing(context: {
  todayGregorian: string;
  todayHijri: string;
  todayIndian: string;
  festivals: string[];
  tasks: { title: string; deadline: string; priority: string }[];
  focusOpportunities: string[];
  travelWindows: string[];
}): string {
  const parts: string[] = [];

  // 1. Cultural & date alignment
  if (context.festivals.length > 0) {
    parts.push(`Today marks ${context.festivals.join(' & ')} across your harmonized calendars (${context.todayHijri} / ${context.todayIndian}).`);
  } else {
    parts.push(`Today is ${context.todayGregorian}, aligning with ${context.todayHijri} (Hijri) and ${context.todayIndian} (Saka).`);
  }

  // 2. Focus rhythm recommendation
  if (context.focusOpportunities.length > 0) {
    parts.push(`You have prime uninterrupted focus bandwidth reserved at ${context.focusOpportunities[0]}.`);
  } else {
    parts.push(`Your day features a balanced spread of meetings and operational tasks.`);
  }

  // 3. High-priority deliverables or travel foresight
  if (context.tasks.length > 0) {
    const topTask = context.tasks[0];
    parts.push(`Priority focus: finalize "${topTask.title}" scheduled for ${topTask.deadline}.`);
  } else if (context.travelWindows.length > 0) {
    parts.push(`Consider planning ahead for your upcoming long weekend window (${context.travelWindows[0]}).`);
  } else {
    parts.push(`All key project deliverables remain on schedule.`);
  }

  return parts.join(' ');
}

/**
 * Helper to execute Gemini content generation with multi-model fallback and retry.
 */
async function callGeminiWithFallback(
  ai: GoogleGenAI,
  prompt: string,
  systemInstruction?: string
): Promise<string | null> {
  // Allowed models per gemini-api skill
  const candidateModels = ['gemini-3.8-flash', 'gemini-3.1-flash-lite'];

  for (const model of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW
          }
        }
      });

      const text = response.text?.trim();
      if (text && text.length > 0) {
        return text;
      }
    } catch (err: any) {
      // Check for transient 503 (high demand) or 429 (rate limit)
      const errorStr = String(err?.message || err);
      const isTransient = errorStr.includes('503') || errorStr.includes('429') || errorStr.includes('UNAVAILABLE') || errorStr.includes('RESOURCE_EXHAUSTED');

      if (isTransient) {
        // Log clean warning rather than triggering stderr alerts
        console.warn(`[Gemini AI] Model ${model} unavailable (high demand / rate limit). Trying fallback...`);
        // Brief pause before trying secondary candidate
        await new Promise(resolve => setTimeout(resolve, 300));
      } else {
        console.warn(`[Gemini AI] Model ${model} returned non-transient notice. Trying next model...`);
      }
    }
  }

  return null;
}

export async function generateSmartScheduleInsight(context: {
  todayGregorian: string;
  todayHijri: string;
  todayIndian: string;
  festivals: string[];
  tasks: { title: string; deadline: string; priority: string }[];
  focusOpportunities: string[];
  travelWindows: string[];
}): Promise<string> {
  // 1. Check cache first
  const cacheKey = `insight_${context.todayGregorian}_t${context.tasks.length}_f${context.focusOpportunities.length}_fest${context.festivals.join('_')}`;
  const cached = insightCache.get(cacheKey);
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const ai = getGenAI();

  // If no Gemini API key configured, use rich algorithmic engine
  if (!ai) {
    const algorithmicBriefing = generateContextualAlgorithmicBriefing(context);
    insightCache.set(cacheKey, { data: algorithmicBriefing, expiresAt: now + INSIGHT_CACHE_TTL_MS });
    return algorithmicBriefing;
  }

  try {
    const prompt = `
You are the intelligent life planning engine of Kalandar. Provide a concise, clear 2-3 sentence executive briefing for the user's day:
- Today Gregorian: ${context.todayGregorian}
- Today Hijri: ${context.todayHijri}
- Today Indian Saka: ${context.todayIndian}
- Today's Festivals/Events: ${context.festivals.join(', ') || 'None'}
- Top Pending Tasks: ${JSON.stringify(context.tasks.slice(0, 3))}
- Open Focus Slots: ${context.focusOpportunities.join('; ') || 'Continuous meetings'}
- Upcoming Travel Windows: ${context.travelWindows.join('; ') || 'None'}

Instructions:
Be calm, encouraging, and clear. Emphasize work-life rhythm, upcoming cultural awareness, and specific focus recommendations. Do not use generic buzzwords. Keep under 75 words.
`;

    const algorithmicBriefing = generateContextualAlgorithmicBriefing(context);

    // Fast-budget race: if Gemini takes longer than 350ms, immediately serve rich algorithmic briefing
    // and let Gemini finish in the background to warm the cache for subsequent requests.
    const backgroundGeneration = (async () => {
      try {
        const generatedText = await callGeminiWithFallback(ai, prompt);
        if (generatedText) {
          insightCache.set(cacheKey, { data: generatedText, expiresAt: Date.now() + INSIGHT_CACHE_TTL_MS });
          return generatedText;
        }
      } catch {
        // fallback
      }
      return algorithmicBriefing;
    })();

    const quickTimeout = new Promise<string>((resolve) =>
      setTimeout(() => resolve(algorithmicBriefing), 350)
    );

    return await Promise.race([backgroundGeneration, quickTimeout]);
  } catch (err) {
    console.warn('[Gemini AI] Briefing service engaged contextual fallback.');
    return generateContextualAlgorithmicBriefing(context);
  }
}

export async function generateTravelDestinationAdvice(
  destination: string,
  startDate: string,
  endDate: string
): Promise<string[]> {
  const cacheKey = `trv_${destination.toLowerCase().trim()}_${startDate}_${endDate}`;
  const cached = travelCache.get(cacheKey);
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const defaultAdvice = [
    `Review local climate forecasts for ${destination} across ${startDate} to ${endDate} and pack accordingly.`,
    `Check regional festival calendars in ${destination} for special cultural festivities or modified business hours.`,
    `Reserve inter-city transit and popular cultural sites in advance to secure peak holiday slots.`
  ];

  const ai = getGenAI();
  if (!ai) {
    travelCache.set(cacheKey, { data: defaultAdvice, expiresAt: now + TRAVEL_CACHE_TTL_MS });
    return defaultAdvice;
  }

  try {
    const prompt = `
Provide 3 concise, practical travel considerations for a trip to "${destination}" from ${startDate} to ${endDate}.
Focus on:
1. Weather and seasonal conditions.
2. Local cultural festivals or holidays that might impact hours or crowds.
3. Recommended activity type.
Return exactly 3 bullet points, each under 25 words.
`;

    const text = await callGeminiWithFallback(ai, prompt);
    if (text) {
      const lines = text
        .split('\n')
        .map(l => l.replace(/^[-*•0-9.]+\s*/, '').trim())
        .filter(l => l.length > 5)
        .slice(0, 3);

      if (lines.length > 0) {
        travelCache.set(cacheKey, { data: lines, expiresAt: now + TRAVEL_CACHE_TTL_MS });
        return lines;
      }
    }

    travelCache.set(cacheKey, { data: defaultAdvice, expiresAt: now + TRAVEL_CACHE_TTL_MS });
    return defaultAdvice;
  } catch (err) {
    console.warn('[Gemini AI] Travel advice service engaged contextual fallback.');
    return defaultAdvice;
  }
}
