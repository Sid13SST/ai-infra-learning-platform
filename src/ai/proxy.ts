// The assistant's free mode talks to a small Cloudflare Worker that holds the
// OpenRouter key server side. A static build can never carry the key itself.
// Deployed from proxy/worker.js in this repository.
export const PROXY_URL = 'https://ai-infra-ask.siddhant-prasad8.workers.dev';

// Free variant: 20 requests per minute, 50 per day on an account with no
// credits purchased. The worker falls back through other free models when
// this one is rate limited.
export const PROXY_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b:free';
