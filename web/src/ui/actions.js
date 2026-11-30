// Ações que envolvem serviços externos: áudio (ElevenLabs), Anki, prompts.
import { platform, openPrompt } from '../platform/index.js';
import { getState, updatePhrase, putBlob, getBlob, toast } from './store.js';
import { textToSpeech } from '../core/elevenlabs.js';
import { hashText, uid } from '../core/ids.js';
import { toAnkiFront, sanitizeHtml, oneLine } from '../core/richtext.js';
import { buildPrompt } from '../core/prompts.js';
import { audioUpToDate, alive } from '../core/doc.js';

export function ttsReady() {
  const s = getState().settings;
  return !!(s.elevenKey && s.elevenVoiceId);
}

/** Gera áudio só para a FRENTE (texto puro, sem explicações das setas, sem o verso). */
export async function generateAudio(phrase) {
  const s = getState().settings;
  const text = oneLine(phrase.html);
  const b64 = await textToSpeech(platform.http, { apiKey: s.elevenKey, voiceId: s.elevenVoiceId, modelId: s.elevenModel }, text);
  const blobId = uid('a_');
  await putBlob(blobId, b64);
  updatePhrase(phrase.id, { audio: { blobId, voiceId: s.elevenVoiceId, textHash: hashText(text), at: Date.now() } });
  return b64;
}

export function phrasesNeedingAudio() {
  const s = getState().settings;
  return alive(getState().doc.phrases).filter((p) => !audioUpToDate(p, s.elevenVoiceId));
}

export async function generateAll(onProgress, isCancelled = () => false) {
  const list = phrasesNeedingAudio();
  let done = 0;
  const errors = [];
  for (const p of list) {
    if (isCancelled()) break;
    try {
      await generateAudio(p);
    } catch (e) {
      errors.push(e.message);
      if (/inválid|401|quota/i.test(e.message)) break;
    }
    done++;
    onProgress?.(done, list.length);
  }
  return { total: list.length, done, errors };
}

export async function playPhrase(phrase) {
  if (!phrase.audio?.blobId) return false;
  const b = await getBlob(phrase.audio.blobId);
  if (!b) {
    toast('Áudio ainda não baixado neste aparelho', 'error');
    return false;
  }
  await platform.playAudio(b);
  return true;
}

export async function sendToAnki(phrase, deck) {
  if (!platform.anki) throw new Error('Anki indisponível aqui');
  const front = toAnkiFront(phrase.html);
  const back = sanitizeHtml(phrase.back || '');
  let audioB64 = null;
  if (phrase.audio?.blobId) audioB64 = await getBlob(phrase.audio.blobId);
  await platform.anki.addNote({ deck, front, back, audioB64, audioName: `ingles_${phrase.id}.mp3` });
  updatePhrase(phrase.id, { anki: { deck, at: Date.now() } });
}

export async function runPrompt(kind, html, target) {
  const prompt = buildPrompt(kind, html);
  await openPrompt(prompt, target);
  return prompt;
}
