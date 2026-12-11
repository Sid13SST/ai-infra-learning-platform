// OpenRouter proxy for the AI Infrastructure Learning Platform.
// Holds the OpenRouter key server side so the static site never ships one.
// Free Cloudflare Workers plan: no spend, no cron, no storage.

const ALLOWED_ORIGINS = [
  'https://sid13sst.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

// Ordered fallback chain. First entry is the primary answerer; the rest cover
// provider outages and per-model 429s. openrouter/free picks any free model.
const MODELS = [
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'google/gemma-4-31b-it:free',
  'meta/muse-ember-1.1:free',
  'openrouter/free',
];

const MAX_BODY_CHARS = 120000;

function cors(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin) },
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors(origin) });
    }
    if (request.method === 'GET') {
      return json({ ok: true, service: 'ai-infra-ask', models: MODELS, keyConfigured: Boolean(env.OPENROUTER_API_KEY) }, 200, origin);
    }
    if (request.method !== 'POST') return json({ error: 'POST only' }, 405, origin);
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: 'origin not allowed' }, 403, origin);
    if (!env.OPENROUTER_API_KEY) return json({ error: 'no key configured on the proxy' }, 503, origin);

    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ error: 'body must be JSON' }, 400, origin);
    }

    const system = typeof payload.system === 'string' ? payload.system : '';
    const messages = Array.isArray(payload.messages) ? payload.messages : [];
    if (!messages.length) return json({ error: 'messages required' }, 400, origin);
    if (system.length + JSON.stringify(messages).length > MAX_BODY_CHARS) {
      return json({ error: 'context too large' }, 413, origin);
    }

    const asked = typeof payload.model === 'string' && payload.model.endsWith(':free') ? payload.model : null;
    const chain = [...new Set([asked, ...MODELS].filter(Boolean))];
    const failures = [];

    for (const model of chain) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        let response;
        try {
          response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
              'Content-Type': 'application/json',
              'HTTP-Referer': 'https://sid13sst.github.io/ai-infra-learning-platform/',
              'X-Title': 'AI Infrastructure Learning Platform',
            },
            body: JSON.stringify({
              model,
              temperature: 0.2,
              max_tokens: 900,
              messages: [{ role: 'system', content: system }, ...messages],
            }),
          });
        } catch (error) {
          failures.push(`${model}: network ${String(error).slice(0, 120)}`);
          break;
        }

        if (response.ok) {
          const data = await response.json();
          const text = data?.choices?.[0]?.message?.content;
          if (typeof text === 'string' && text.trim()) {
            return json({ answer: text.trim(), model: data.model || model }, 200, origin);
          }
          failures.push(`${model}: empty answer`);
          break;
        }

        if (response.status === 429) {
          const retryAfter = Number(response.headers.get('Retry-After') || 0);
          failures.push(`${model}: 429`);
          if (attempt === 0 && retryAfter <= 5) {
            await sleep(Math.max(600, retryAfter * 1000));
            continue;
          }
          break;
        }

        failures.push(`${model}: ${response.status} ${(await response.text()).slice(0, 160)}`);
        break;
      }
    }

    return json({ error: 'every free model failed', detail: failures.join(' | ').slice(0, 600) }, 502, origin);
  },
};
