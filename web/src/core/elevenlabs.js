// ElevenLabs: lista de vozes e geração de áudio (somente a frente do card).
export const ELEVEN_MODELS = [
  { id: 'eleven_multilingual_v2', name: 'Multilingual v2 (mais natural)' },
  { id: 'eleven_turbo_v2_5', name: 'Turbo v2.5 (rápido)' },
  { id: 'eleven_flash_v2_5', name: 'Flash v2.5 (mais barato)' },
  { id: 'eleven_v3', name: 'Eleven v3 (expressivo)' },
];

export async function listVoices(http, apiKey) {
  const res = await http({ method: 'GET', url: 'https://api.elevenlabs.io/v1/voices', headers: { 'xi-api-key': apiKey } });
  if (res.status === 401) throw new Error('Chave da ElevenLabs inválida');
  if (res.status !== 200) throw new Error('ElevenLabs respondeu ' + res.status);
  const data = JSON.parse(res.text);
  return (data.voices || []).map((v) => ({
    id: v.voice_id,
    name: v.name,
    accent: v.labels?.accent || '',
    gender: v.labels?.gender || '',
    category: v.category || '',
    preview: v.preview_url || '',
  }));
}

/** Retorna o MP3 em base64. */
export async function textToSpeech(http, { apiKey, voiceId, modelId }, text) {
  const res = await http({
    method: 'POST',
    url: `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
    headers: { 'xi-api-key': apiKey, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: modelId || 'eleven_multilingual_v2' }),
    responseType: 'base64',
  });
  if (res.status !== 200) {
    let msg = 'ElevenLabs respondeu ' + res.status;
    try {
      const j = JSON.parse(res.text || (res.base64 ? atob(res.base64) : ''));
      msg = j.detail?.message || j.detail?.status || msg;
    } catch {}
    throw new Error(msg);
  }
  return res.base64;
}
