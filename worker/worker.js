// ===== INSURESHARK — CLOUDFLARE WORKER API PROXY =====
// Securely proxies requests to Gemini API so end users never see the API key.
// Deploy: wrangler deploy
// Set secret: wrangler secret put GEMINI_API_KEY

const GEMINI_MODEL = 'gemini-2.0-flash';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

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
    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: corsHeaders()
      });
    }

    // Health check (allow GET)
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return jsonResponse({ status: 'ok', model: GEMINI_MODEL });
    }

    // Only allow POST for other endpoints
    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    // Rate limiting
    const clientIP = request.headers.get('cf-connecting-ip') || 'unknown';
    if (!checkRateLimit(clientIP)) {
      return jsonResponse({ error: 'Rate limit exceeded. Please wait a moment.' }, 429);
    }

    // Periodic cleanup
    if (Math.random() < 0.01) cleanupRateLimiter();

    const path = new URL(request.url).pathname;

    try {
      if (path === '/analyze' || path === '/') {
        return await handleAnalyze(request, env);
      }

      return jsonResponse({ error: 'Not found' }, 404);
    } catch (err) {
      console.error('Worker error:', err);
      return jsonResponse({ error: 'Internal server error' }, 500);
    }
  }
};

async function handleAnalyze(request, env) {
  // Parse request body
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const { systemPrompt, contents, generationConfig } = body;

  if (!contents || !Array.isArray(contents)) {
    return jsonResponse({ error: 'Missing or invalid "contents" field' }, 400);
  }

  // Get API key from Cloudflare Secrets
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse({ error: 'API key not configured on server' }, 500);
  }

  // Build Gemini request
  const geminiUrl = `${GEMINI_BASE}/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  const geminiBody = {
    contents: contents,
    generationConfig: generationConfig || {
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
  const geminiRes = await fetch(geminiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(geminiBody)
  });

  const geminiData = await geminiRes.json();

  if (!geminiRes.ok) {
    const errorMsg = geminiData.error?.message || 'Gemini API error';
    return jsonResponse({ error: errorMsg }, geminiRes.status);
  }

  // Extract text from Gemini response
  const text = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    return jsonResponse({ error: 'Empty response from AI' }, 502);
  }

  return jsonResponse({ result: text });
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400'
  };
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders()
    }
  });
}
