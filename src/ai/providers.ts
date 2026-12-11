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
  id: 'gemini' | 'sarvam';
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

const gemini: ChatProvider = {
  id: 'gemini',
  label: 'Google Gemini',
  defaultModel: 'gemini-2.0-flash',
  keyHelp: 'Create a key in Google AI Studio and paste it here. It is stored only in this browser.',
  async send({ apiKey, model, system, messages, signal }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
      }),
    });
    if (!response.ok) throw new Error(await readError(response));
    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts) ? parts.map((p: { text?: string }) => p.text ?? '').join('') : '';
    if (!text.trim()) throw new Error('The provider returned an empty answer.');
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

export const providers: Record<ChatProvider['id'], ChatProvider> = { gemini, sarvam };

export function buildGroundedSystemPrompt(context: { topicTitle: string; kind: string; text: string; sources: { title: string; url: string }[] }[]): string {
  const contextBlock = context
    .map((c, i) => `[${i + 1}] Topic: ${c.topicTitle} (${c.kind})\n${c.text}\nSources: ${c.sources.map((s) => `${s.title} <${s.url}>`).join(' | ') || 'none listed'}`)
    .join('\n\n');
  return [
    'You are the help assistant inside a personal AI infrastructure learning platform.',
    'Answer ONLY from the CONTEXT below, which is the platform\'s own curriculum content.',
    'Rules:',
    '1. Name the topic you are drawing on, and list the source URLs you used, taken from the context.',
    '2. If the context does not cover the question, say plainly that the platform does not cover it yet, name the nearest topic, and stop. Do not answer from general knowledge.',
    '3. Never invent facts, versions, prices or guarantees. No promise language.',
    '4. Keep answers short: a few sentences or a short list, aimed at an engineer revising.',
    '',
    'CONTEXT:',
    contextBlock || '(no matching content found)',
  ].join('\n');
}
