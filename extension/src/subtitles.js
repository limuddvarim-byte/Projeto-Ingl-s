// Leitura da legenda que está na tela em cada serviço (função pura sobre o DOM, testável).
export const SUBTITLE_SELECTORS = {
  netflix: ['.player-timedtext-text-container', '.player-timedtext'],
  disney: ['.dss-subtitle-renderer-cue-window', '.dss-subtitle-renderer-cue', '[class*="subtitle-renderer"]', '.TimedTextOverlay'],
  max: ['[data-testid="CueBoxContainer"]', '[class*="CaptionWindow"]', '[class*="TextTrackRenderer"]'],
  prime: ['.atvwebplayersdk-captions-text', '[class*="captions-text"]'],
  youtube: ['.ytp-caption-window-container .captions-text', '.ytp-caption-segment'],
  crunchyroll: ['[data-testid*="subtitle"]', '[class*="subtitle-text"]', '[class*="Subtitle"]'],
  appletv: ['.web-player-subtitles', '[class*="subtitle"]', '[class*="caption"]'],
};

export function cleanSubtitle(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[​ ]/g, ' ')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/^\s*[-–—]\s*/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function visible(el) {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

export function readSubtitle(doc, service) {
  const sels = [...(SUBTITLE_SELECTORS[service] || []), ...Object.values(SUBTITLE_SELECTORS).flat()];
  for (const sel of sels) {
    let els = [...doc.querySelectorAll(sel)].filter(visible);
    els = els.filter((e) => !els.some((o) => o !== e && o.contains(e))); // só os de fora
    const text = cleanSubtitle(els.map((e) => e.innerText || e.textContent).join('\n'));
    if (text) return text;
  }
  // faixas de legenda nativas do <video>
  for (const v of doc.querySelectorAll('video')) {
    for (const track of v.textTracks || []) {
      if (track.mode === 'disabled' || !track.activeCues) continue;
      const text = cleanSubtitle([...track.activeCues].map((c) => c.text || '').join('\n'));
      if (text) return text;
    }
  }
  return '';
}
