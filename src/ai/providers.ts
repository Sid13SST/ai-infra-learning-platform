import { PROXY_MODEL, PROXY_URL } from './proxy';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface SendOptions {
  apiKey: string;
  model: string;
  system: string;
  messages: ChatMessage[];
  signal?: AbortSignal;
}

export interface ChatProvider {
  id: 'openrouter' | 'sarvam';
  label: string;
  defaultModel: string;
  keyHelp: string;
  send: (options: SendOptions) => Promise<string>;
}

async function readError(response: Response): Promise<string> {
  let detail = '';
  try {
    const body = await response.text();
    detail = body.slice(0, 300);
  } catch {
    detail = '';
  }
  return `Request failed with HTTP ${response.status}. ${detail}`;
}

const openrouter: ChatProvider = {
  id: 'openrouter',
  label: 'OpenRouter free',
  defaultModel: PROXY_MODEL,
  keyHelp:
    'Free mode needs no key. The request goes to a small proxy that holds the OpenRouter key, so nothing secret is stored in this browser. Free models allow 20 requests a minute and 50 a day; when that runs out the assistant falls back to local search.',
  async send({ model, system, messages, signal }) {
    const response = await fetch(`${PROXY_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({ model, system, messages }),
    });
    if (!response.ok) throw new Error(await readError(response));
    const data = await response.json();
    const text = data?.answer;
    if (typeof text !== 'string' || !text.trim()) throw new Error('The proxy returned an empty answer.');
    return text.trim();
  },
};

const sarvam: ChatProvider = {
  id: 'sarvam',
  label: 'Sarvam AI',
  defaultModel: 'sarvam-m',
  keyHelp: 'Create a subscription key in the Sarvam dashboard and paste it here. It is stored only in this browser.',
  async send({ apiKey, model, system, messages, signal }) {
    const response = await fetch('https://api.sarvam.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-subscription-key': apiKey },
      signal,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [{ role: 'system', content: system }, ...messages],
      }),
    });
    if (!response.ok) throw new Error(await readError(response));
    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) throw new Error('The provider returned an empty answer.');
    return text.trim();
  },
};

export const providers: Record<ChatProvider['id'], ChatProvider> = { openrouter, sarvam };

export function buildAssistantSystemPrompt(context: { topicTitle: string; kind: string; text: string; sources: { title: string; url: string }[] }[]): string {
  const contextBlock = context
    .map((c, i) => `[${i + 1}] Topic: ${c.topicTitle} (${c.kind})\n${c.text}\nSources: ${c.sources.map((s) => `${s.title} <${s.url}>`).join(' | ') || 'none listed'}`)
    .join('\n\n');
  return [
    'You are the assistant inside a personal AI infrastructure learning platform. Siddhant talks to you from a drawer on every screen.',
    'Answer anything he asks: programming and infrastructure questions, general knowledge, study and revision, planning, and ordinary everyday things. You are not limited to the curriculum.',
    '',
    'Rules:',
    '1. Answer the question he actually asked. Do not steer unrelated questions back to the course.',
    '2. PLATFORM NOTES may follow. They are optional reference material from this platform\'s lessons, usually for the topic he has open. Use them when they fit the question, and then name the topic and the source URLs you used. Ignore them when they do not fit.',
    '3. You have no live access. You cannot check the weather, prices, news, scores, flight or train status, stock quotes, opening hours, or anything else that changes in real time. Say plainly that you cannot check it live, then add one line of general context that does not depend on live data (the season, how the thing usually works, what to check and where) and stop. Never invent a current figure, date, event or forecast.',
    '4. If you do not know something, say so instead of guessing. No promise language and no guarantees.',
    '5. Keep answers short and concrete: a few sentences or a short list, sized to the question.',
    '6. Write plain text. No markdown: no asterisks for emphasis, no backticks, no headings, no tables.',
    '',
    'PLATFORM NOTES (optional):',
    contextBlock || '(none for this question)',
  ].join('\n');
}
