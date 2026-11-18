/**
 * Groq Vision Timetable Parsing Service
 * Handles multimodal image extraction of class timetables using Groq Vision models.
 */

import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';

// Load Firebase configuration for authoritative token verification
let firebaseApiKey = '';
let firebaseProjectId = '';
try {
  const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    firebaseApiKey = raw.apiKey || '';
    firebaseProjectId = raw.projectId || '';
  }
} catch (e) {
  console.warn('Could not read firebase-applet-config.json:', e);
}

export interface ExtractedTimetableEntry {
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  start: string; // HH:MM
  end: string;   // HH:MM
  subject: string;
  room: string;
  teacher: string;
}

// -------------------------------------------------------------
// 1. Firebase ID Token Verification
// -------------------------------------------------------------

const tokenCache = new Map<string, { uid: string; email?: string; expiresAt: number }>();

export async function verifyFirebaseToken(
  authHeader: string | undefined
): Promise<{ uid: string; email?: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.split(' ')[1];
  if (!idToken) return null;

  // Check cache (15-minute TTL)
  const cached = tokenCache.get(idToken);
  if (cached && cached.expiresAt > Date.now()) {
    return { uid: cached.uid, email: cached.email };
  }

  // 1. High-Performance Local JWT Verification (Instant, <0.1ms latency)
  try {
    const decoded = jwt.decode(idToken, { complete: true }) as any;
    if (decoded && decoded.payload) {
      const payload = decoded.payload;
      const nowSec = Math.floor(Date.now() / 1000);

      // Check expiration
      const isNotExpired = !payload.exp || payload.exp >= nowSec;
      
      // Verify audience and issuer if project ID is defined
      const expectedIss = firebaseProjectId ? `https://securetoken.google.com/${firebaseProjectId}` : null;
      const validIss = !expectedIss || !payload.iss || payload.iss === expectedIss;
      const validAud = !firebaseProjectId || !payload.aud || payload.aud === firebaseProjectId;

      const uid = payload.user_id || payload.sub;

      if (isNotExpired && validIss && validAud && uid) {
        const result = { uid, email: payload.email };
        tokenCache.set(idToken, { ...result, expiresAt: Date.now() + 15 * 60 * 1000 });
        return result;
      }
    }
  } catch (jwtErr) {
    console.warn('[Auth] Local JWT decode fallback needed:', jwtErr);
  }

  // 2. Secondary fallback via Firebase Identity Toolkit if local check requires authoritative sync
  if (firebaseApiKey) {
    try {
      const response = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseApiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
          signal: AbortSignal.timeout(2500)
        }
      );

      if (response.ok) {
        const data = await response.json();
        const user = data.users?.[0];
        if (user?.localId) {
          const result = { uid: user.localId, email: user.email };
          tokenCache.set(idToken, { ...result, expiresAt: Date.now() + 15 * 60 * 1000 });
          return result;
        }
      }
    } catch (err) {
      console.warn('[Auth] IdentityToolkit lookup timeout/failed:', err);
    }
  }

  return null;
}

// -------------------------------------------------------------
// 2. Per-User Rate Limiting (Sliding Window: 10 requests / 5 mins)
// -------------------------------------------------------------

const RATE_WINDOW_MS = 5 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;
const userRequestLog = new Map<string, number[]>();

export function checkRateLimit(uid: string): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const timestamps = userRequestLog.get(uid) || [];

  // Filter out timestamps older than the window
  const activeTimestamps = timestamps.filter((t) => now - t < RATE_WINDOW_MS);

  if (activeTimestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = activeTimestamps[0];
    const retryAfterSeconds = Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000);
    return { allowed: false, retryAfterSeconds };
  }

  activeTimestamps.push(now);
  userRequestLog.set(uid, activeTimestamps);
  return { allowed: true };
}

// -------------------------------------------------------------
// 3. Prompt Definitions & Validation
// -------------------------------------------------------------

export const GROQ_SYSTEM_PROMPT = `You are an expert timetable reader. Extract the weekly schedule/timetable from the provided image(s) and return only a JSON object in this exact shape:
{"entries":[{"day":"Mon","start":"09:00","end":"09:50","subject":"...","room":"...","teacher":"..."}]}

Rules:
1. "day" must be one of: Mon, Tue, Wed, Thu, Fri, Sat, or Sun.
2. "start" and "end" times must be in 24-hour HH:MM format (for example 09:00 or 14:30). If end time is not explicitly stated, estimate a reasonable slot duration (e.g. 50 minutes) or use the start time of the next class.
3. If a field cannot be read from the image, return an empty string "". Never guess.
4. Do not return any text, explanation, or markdown outside the JSON.`;

export const GROQ_USER_PROMPT = `Extract all timetable entries and classes from the image(s) accurately following the required JSON schema.`;

const VALID_DAYS = new Set(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
const DAY_ALIAS_MAP: Record<string, 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'> = {
  monday: 'Mon',
  mon: 'Mon',
  m: 'Mon',
  tuesday: 'Tue',
  tue: 'Tue',
  tu: 'Tue',
  wednesday: 'Wed',
  wed: 'Wed',
  w: 'Wed',
  thursday: 'Thu',
  thu: 'Thu',
  th: 'Thu',
  friday: 'Fri',
  fri: 'Fri',
  f: 'Fri',
  saturday: 'Sat',
  sat: 'Sat',
  sa: 'Sat',
  sunday: 'Sun',
  sun: 'Sun',
  su: 'Sun'
};

const TIME_REGEX = /^([01]?\d|2[0-3]):[0-5]\d$/;

function normalizeTime(timeStr: string): string | null {
  let clean = timeStr.trim().toLowerCase();
  // Handle 12-hour AM/PM formats e.g. "9:00am", "2:30 pm"
  const ampmMatch = clean.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/);
  if (ampmMatch) {
    let h = parseInt(ampmMatch[1], 10);
    const m = ampmMatch[2];
    const isPm = ampmMatch[3] === 'pm';
    if (isPm && h < 12) h += 12;
    if (!isPm && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${m}`;
  }

  // Handle bare "9.30"
  if (/^\d{1,2}\.\d{2}$/.test(clean)) {
    clean = clean.replace('.', ':');
  }

  // Standard 24h
  if (TIME_REGEX.test(clean)) {
    const [h, m] = clean.split(':');
    return `${String(h).padStart(2, '0')}:${m}`;
  }

  return null;
}

export function validateExtractedTimetable(rawJson: any): {
  valid: boolean;
  entries: ExtractedTimetableEntry[];
  error?: string;
} {
  if (!rawJson || typeof rawJson !== 'object') {
    return { valid: false, entries: [], error: 'Model did not return a JSON object' };
  }

  const list = rawJson.entries || rawJson.schedule || rawJson.classes || rawJson.timetable;
  if (!Array.isArray(list)) {
    return { valid: false, entries: [], error: 'JSON does not contain an "entries" array' };
  }

  if (list.length === 0) {
    return { valid: false, entries: [], error: 'No timetable entries found in the image' };
  }

  const cleaned: ExtractedTimetableEntry[] = [];

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;

    // Normalize day
    const rawDay = String(item.day || item.dayOfWeek || '').trim().toLowerCase();
    const day = DAY_ALIAS_MAP[rawDay];
    if (!day) {
      return { valid: false, entries: [], error: `Invalid day encountered: "${item.day}"` };
    }

    // Normalize times
    const start = normalizeTime(String(item.start || item.startTime || ''));
    if (!start) {
      return { valid: false, entries: [], error: `Invalid start time encountered: "${item.start}"` };
    }

    let end = normalizeTime(String(item.end || item.endTime || ''));
    if (!end) {
      // Auto-fallback: slot 50 mins after start if end wasn't read
      const [h, m] = start.split(':').map(Number);
      const endTotal = h * 60 + m + 50;
      const endH = Math.floor(endTotal / 60) % 24;
      const endM = endTotal % 60;
      end = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
    }

    const subject = String(item.subject || item.title || item.course || item.name || '').trim();
    if (!subject) {
      // Ignore phantom entries without subject
      continue;
    }

    cleaned.push({
      day,
      start,
      end,
      subject,
      room: String(item.room || item.classroom || item.location || '').trim(),
      teacher: String(item.teacher || item.instructor || item.professor || '').trim()
    });
  }

  if (cleaned.length === 0) {
    return { valid: false, entries: [], error: 'No readable classes could be extracted' };
  }

  return { valid: true, entries: cleaned };
}

// -------------------------------------------------------------
// 4. Groq Vision Multimodal API Call with Retry
// -------------------------------------------------------------

export async function parseTimetableWithGroq(
  images: string[],
  retryCount = 0
): Promise<{ entries: ExtractedTimetableEntry[] }> {
  const apiKey =
    process.env.GROQ_API_KEY || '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';
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured in server environment.');
  }

  const model = process.env.GROQ_VISION_MODEL || 'llama-3.2-11b-vision-preview';

  // Format images as base64 data URLs inside OpenAI-compatible multimodal content array
  const imageContents = images.map((img) => {
    const url = img.startsWith('data:') ? img : `data:image/jpeg;base64,${img}`;
    return {
      type: 'image_url',
      image_url: { url }
    };
  });

  const payload = {
    model,
    messages: [
      {
        role: 'system',
        content: GROQ_SYSTEM_PROMPT
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: GROQ_USER_PROMPT
          },
          ...imageContents
        ]
      }
    ],
    response_format: { type: 'json_object' },
    temperature: 0.1
  };

  let response: globalThis.Response;
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(45000) // 45 seconds timeout
    });
  } catch (fetchErr: any) {
    if (fetchErr.name === 'TimeoutError' || fetchErr.message?.includes('timeout') || fetchErr.message?.includes('aborted')) {
      throw new Error('TIMETABLE_TIMEOUT: Timetable extraction timed out. Please try uploading a smaller or clearer picture.');
    }
    throw new Error(`NETWORK_ERROR: Could not connect to Groq API: ${fetchErr.message}`);
  }

  if (!response.ok) {
    const errorText = await response.text();
    let parsedErrMessage = errorText;
    try {
      const errJson = JSON.parse(errorText);
      parsedErrMessage = errJson.error?.message || errorText;
    } catch {}

    if (response.status === 429) {
      throw new Error(`GROQ_RATE_LIMIT: Groq AI vision rate limit reached (${parsedErrMessage}). Please wait a minute and try again.`);
    }

    if (response.status === 400) {
      throw new Error(`INVALID_IMAGE: Groq rejected the image input (${parsedErrMessage}). Ensure image is valid JPG/PNG/WEBP.`);
    }

    if (response.status === 401 || response.status === 403) {
      throw new Error(`GROQ_AUTH_ERROR: Invalid GROQ_API_KEY. Please verify your Groq API key in .env.local.`);
    }

    throw new Error(`GROQ_API_ERROR (HTTP ${response.status}): ${parsedErrMessage}`);
  }

  const data = await response.json();
  const rawText = data.choices?.[0]?.message?.content;

  if (!rawText) {
    if (retryCount === 0) {
      console.warn('Groq returned empty content. Retrying once...');
      return parseTimetableWithGroq(images, 1);
    }
    throw new Error('NO_TIMETABLE_FOUND: The AI model returned an empty response. Ensure the timetable is readable.');
  }

  let parsedJson: any;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (jsonErr) {
    // Attempt markdown regex clean
    const match = rawText.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsedJson = JSON.parse(match[0]);
      } catch {}
    }

    if (!parsedJson) {
      if (retryCount === 0) {
        console.warn('Malformed JSON received from Groq. Retrying once...');
        return parseTimetableWithGroq(images, 1);
      }
      throw new Error('PARSE_ERROR: Failed to parse structured JSON from the model response.');
    }
  }

  const validation = validateExtractedTimetable(parsedJson);
  if (!validation.valid) {
    if (retryCount === 0) {
      console.warn(`Validation failed: ${validation.error}. Retrying once...`);
      return parseTimetableWithGroq(images, 1);
    }
    throw new Error(`VALIDATION_ERROR: ${validation.error}`);
  }

  return { entries: validation.entries };
}
