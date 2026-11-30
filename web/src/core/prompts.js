// Prompts automáticos para o verso (back) do flashcard.
import { highlights, oneLine } from './richtext.js';

export const AI_TARGETS = [
  { id: 'chatgpt', name: 'ChatGPT', url: (q) => `https://chatgpt.com/?q=${encodeURIComponent(q)}`, pkg: 'com.openai.chatgpt', color: '#10a37f' },
  { id: 'gemini', name: 'Gemini', url: (q) => `https://gemini.google.com/app#ingles_q=${encodeURIComponent(q)}`, pkg: 'com.google.android.apps.bard', color: '#4f8cff' },
  { id: 'claude', name: 'Claude', url: (q) => `https://claude.ai/new?q=${encodeURIComponent(q)}`, pkg: 'com.anthropic.claude', color: '#d97757' },
];

/**
 * Monta o prompt para uma frase.
 * kind: 'translation' (tradução PT-BR) | 'definition' (definição em inglês)
 */
export function buildPrompt(kind, html) {
  const full = oneLine(html);
  const hl = highlights(html);
  const part = hl.join(' … ');
  if (kind === 'translation') {
    if (!hl.length) {
      return `Qual tradução daria para fazer com "${full}" na lingua portuguesa (do Brasil) para se parecer com a estrutura do inglês, mas mesmo assim fazendo o mesmo sentido em português`;
    }
    return (
      `Traduza somente a parte destacada que te dei na frase inteira, não traduza o restante apenas dê uma tradução da parte destacada e uma explicação de como pode ser usado, seu sentido e como essa estrutura da qual não sei o que é nos países de quem fala inglês é conhecida\n\n` +
      `Frase inteira: "${full}"\nParte destacada: "${part}"`
    );
  }
  if (!hl.length) {
    return `What does "${full}" mean? Give me an explanation that doesn't make it even harder to understand, isn't long or exhausting to read, and is still clear, objective, and complete and with 15 examples of usage each.`;
  }
  return (
    `What does "${part}" mean in this sentence? What did the narrator mean by it? Give me an explanation that doesn't make it even harder to understand, isn't long or exhausting to read, and is still clear, objective, and complete.\n\n` +
    `Sentence: "${full}"`
  );
}

export function promptLabel(kind, html) {
  const f = highlights(html).length > 0;
  if (kind === 'translation') return f ? 'Tradução do trecho destacado' : 'Tradução (estrutura do inglês)';
  return f ? 'Definição do trecho destacado' : 'Definição + 15 exemplos';
}
