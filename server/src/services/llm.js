const axios = require('axios');
const { openrouterKey, models, clientUrls } = require('../config/env');

const SYSTEM_PROMPT =
  'You are a helpful, friendly and concise customer support assistant. ' +
  'Answer clearly, ask a clarifying question when the request is ambiguous, ' +
  'and never invent order numbers, policies or account details.';

const HISTORY_LIMIT = 20;

async function callModel(model, messages) {
  const r = await axios.post(
    'https://openrouter.ai/api/v1/chat/completions',
    { model, messages },
    {
      headers: {
        Authorization: `Bearer ${openrouterKey}`,
        'HTTP-Referer': clientUrls[0],
        'X-Title': 'AI Support Agent',
      },
      timeout: 30000,
    }
  );
  const text = r.data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error(`Empty response from ${model}`);
  return text;
}

// Some models reject the "system" role; fold the instructions into the first user turn instead.
function withoutSystemRole(chat) {
  const [first, ...rest] = chat;
  return [{ role: 'user', content: `${SYSTEM_PROMPT}\n\n${first.content}` }, ...rest];
}

/** Sends recent history to OpenRouter, trying fallback models in order. */
exports.reply = async (history) => {
  if (!openrouterKey) throw new Error('OPENROUTER_API_KEY is not set');

  const chat = history
    .filter((m) => !m.error) // skip canned failure replies
    .slice(-HISTORY_LIMIT)
    .map((m) => ({ role: m.role, content: m.content }));
  // Context must start with a user turn.
  while (chat.length && chat[0].role !== 'user') chat.shift();

  let lastErr;
  for (const model of models) {
    try {
      return await callModel(model, [{ role: 'system', content: SYSTEM_PROMPT }, ...chat]);
    } catch (e) {
      lastErr = e;
      if (e.response?.status === 400) {
        try {
          return await callModel(model, withoutSystemRole(chat));
        } catch (e2) {
          lastErr = e2;
        }
      }
      const status = lastErr.response?.status || '';
      const detail = lastErr.response?.data?.error?.message || lastErr.message;
      console.warn(`LLM model ${model} failed: ${status} ${detail}`);
    }
  }
  throw lastErr;
};
