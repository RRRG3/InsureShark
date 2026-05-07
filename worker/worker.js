// ===== INSURESHARK — CLOUDFLARE WORKER API PROXY =====
// Securely proxies requests to Gemini API so end users never see the API key.
// Deploy: wrangler deploy
// Set secret: wrangler secret put GEMINI_API_KEY

const GEMINI_MODEL = 'gemini-2.0-flash';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const MAX_CONTENT_ITEMS = 40;
const MAX_INPUT_CHARS = 60000;

// Simple in-memory rate limiter (per-worker instance)
const rateLimiter = new Map();
const RATE_LIMIT = 15; // requests per minute per IP
const RATE_WINDOW = 60000; // 1 minute in ms

function checkRateLimit(ip) {
  const now = Date.now();
  const record = rateLimiter.get(ip);
  
  if (!record || now - record.windowStart > RATE_WINDOW) {
    rateLimiter.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  
  if (record.count >= RATE_LIMIT) {
    return false;
  }
  
  record.count++;
  return true;
}

// Clean up old entries periodically
function cleanupRateLimiter() {
  const now = Date.now();
  for (const [ip, record] of rateLimiter) {
    if (now - record.windowStart > RATE_WINDOW * 2) {
      rateLimiter.delete(ip);
    }
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin');
    const allowedOrigins = parseAllowedOrigins(env);
    const allowedOrigin = resolveAllowedOrigin(origin, allowedOrigins);

    // CORS preflight
    if (request.method === 'OPTIONS') {
      if (origin && !allowedOrigin) {
        return jsonResponse({ error: 'Origin not allowed' }, 403);
      }
      return new Response(null, { headers: corsHeaders(allowedOrigin) });
    }

    // Health check (allow GET)
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return jsonResponse({ status: 'ok', model: GEMINI_MODEL }, 200, allowedOrigin);
    }

    if (origin && !allowedOrigin) {
      return jsonResponse({ error: 'Origin not allowed' }, 403, allowedOrigin);
    }

    // Only allow POST for other endpoints
    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405, allowedOrigin);
    }

    // Rate limiting
    const clientIP = request.headers.get('cf-connecting-ip') || 'unknown';
    if (!checkRateLimit(clientIP)) {
      return jsonResponse({ error: 'Rate limit exceeded. Please wait a moment.' }, 429, allowedOrigin);
    }

    // Periodic cleanup
    if (Math.random() < 0.01) cleanupRateLimiter();

    const path = new URL(request.url).pathname;

    try {
      if (path === '/analyze' || path === '/') {
        const authError = validateAuth(request, env);
        if (authError) {
          return jsonResponse({ error: authError }, 401, allowedOrigin);
        }
        return await handleAnalyze(request, env, allowedOrigin);
      }

      return jsonResponse({ error: 'Not found' }, 404, allowedOrigin);
    } catch (err) {
      console.error('Worker error:', err);
      return jsonResponse({ error: 'Internal server error' }, 500, allowedOrigin);
    }
  }
};

async function handleAnalyze(request, env, allowedOrigin) {
  const workerStart = Date.now();
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return jsonResponse({ error: 'Content-Type must be application/json' }, 415, allowedOrigin);
  }

  // Parse request body
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, allowedOrigin);
  }

  const { systemPrompt, contents, generationConfig, telemetry } = body;
  const cleanTelemetry = sanitizeTelemetry(telemetry);

  if (!contents || !Array.isArray(contents)) {
    return jsonResponse({ error: 'Missing or invalid "contents" field' }, 400, allowedOrigin);
  }
  if (contents.length > MAX_CONTENT_ITEMS) {
    return jsonResponse({ error: `Too many content items (max ${MAX_CONTENT_ITEMS})` }, 400, allowedOrigin);
  }

  const textChars = contents
    .flatMap(entry => Array.isArray(entry?.parts) ? entry.parts : [])
    .map(part => String(part?.text || ''))
    .join('\n')
    .length;
  if (textChars > MAX_INPUT_CHARS) {
    return jsonResponse({ error: `Input too large (max ${MAX_INPUT_CHARS} chars)` }, 413, allowedOrigin);
  }

  // Get API key from Cloudflare Secrets
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse({ error: 'API key not configured on server' }, 500, allowedOrigin);
  }

  // Build Gemini request
  const geminiUrl = `${GEMINI_BASE}/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  const geminiBody = {
    contents: contents,
    generationConfig: sanitizeGenerationConfig(generationConfig) || {
      temperature: 0.8,
      topP: 0.95,
      topK: 40,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json'
    }
  };

  // Add system instruction if provided
  if (systemPrompt) {
    geminiBody.system_instruction = {
      parts: [{ text: systemPrompt }]
    };
  }

  // Forward to Gemini
  const geminiStart = Date.now();
  const geminiRes = await fetch(geminiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(geminiBody)
  });
  const geminiMs = Date.now() - geminiStart;

  const geminiData = await geminiRes.json().catch(() => ({}));

  if (!geminiRes.ok) {
    const errorMsg = geminiData.error?.message || 'Gemini API error';
    return jsonResponse({ error: errorMsg }, geminiRes.status, allowedOrigin);
  }

  // Extract text from Gemini response
  const text = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    return jsonResponse({ error: 'Empty response from AI' }, 502, allowedOrigin);
  }

  const workerMs = Date.now() - workerStart;
  const clientToWorkerMs = Number.isFinite(cleanTelemetry.clientSentAt)
    ? Math.max(0, workerStart - cleanTelemetry.clientSentAt)
    : null;

  return jsonResponse({
    result: text,
    perf: {
      model: GEMINI_MODEL,
      workerMs,
      geminiMs,
      clientToWorkerMs,
      requestId: cleanTelemetry.requestId,
      source: cleanTelemetry.source
    }
  }, 200, allowedOrigin);
}

function parseAllowedOrigins(env) {
  const raw = String(env.ALLOWED_ORIGINS || env.ALLOWED_ORIGIN || '').trim();
  return raw
    .split(',')
    .map(v => v.trim())
    .filter(Boolean);
}

function resolveAllowedOrigin(origin, allowedOrigins) {
  if (!origin) return null;
  for (const allowed of allowedOrigins) {
    if (allowed.endsWith('*') && origin.startsWith(allowed.slice(0, -1))) return origin;
    if (origin === allowed) return origin;
  }
  return null;
}

function validateAuth(request, env) {
  const expectedToken = String(env.WORKER_AUTH_TOKEN || '').trim();
  if (!expectedToken) {
    return 'Worker auth is not configured. Set WORKER_AUTH_TOKEN as a secret.';
  }

  const authHeader = request.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return 'Missing bearer token.';
  }
  const token = authHeader.slice(7).trim();
  if (!token || token !== expectedToken) {
    return 'Invalid bearer token.';
  }
  return null;
}

function sanitizeGenerationConfig(config) {
  if (!config || typeof config !== 'object') return null;
  const safe = {};
  if (typeof config.temperature === 'number') safe.temperature = Math.max(0, Math.min(1.2, config.temperature));
  if (typeof config.topP === 'number') safe.topP = Math.max(0, Math.min(1, config.topP));
  if (typeof config.topK === 'number') safe.topK = Math.max(1, Math.min(100, Math.round(config.topK)));
  if (typeof config.maxOutputTokens === 'number') safe.maxOutputTokens = Math.max(128, Math.min(4096, Math.round(config.maxOutputTokens)));
  if (config.responseMimeType === 'application/json' || config.responseMimeType === 'text/plain') {
    safe.responseMimeType = config.responseMimeType;
  } else {
    safe.responseMimeType = 'application/json';
  }
  return safe;
}

function sanitizeTelemetry(telemetry) {
  const clean = {
    requestId: null,
    source: 'unknown',
    clientSentAt: null
  };

  if (!telemetry || typeof telemetry !== 'object') return clean;

  const requestId = Number(telemetry.requestId);
  if (Number.isFinite(requestId)) clean.requestId = requestId;
  if (typeof telemetry.source === 'string' && telemetry.source.length <= 64) {
    clean.source = telemetry.source;
  }
  const clientSentAt = Number(telemetry.clientSentAt);
  if (Number.isFinite(clientSentAt)) clean.clientSentAt = clientSentAt;

  return clean;
}

function corsHeaders(allowedOrigin) {
  const headers = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400'
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

function jsonResponse(data, status = 200, allowedOrigin = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(allowedOrigin)
    }
  });
}
