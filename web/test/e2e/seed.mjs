// Dados de exemplo para testes visuais/e2e.
export function seedDoc(now = Date.now()) {
  const D = 86400000;
  const phrases = {};
  const sessions = {};
  const texts = [
    ['I <b>ran out of</b> milk this morning.', 0],
    ['She <span class="term" data-note="desistiu de algo">gave up</span> on her <u style="text-decoration-color: #ff4fa3">dreams</u> too early.', 0],
    ['<span style="color: #19d8c8">Break a leg</span> tonight!', 1],
    ['It is raining cats and dogs', 2],
    ["You've got to be kidding me", 0],
  ];
  texts.forEach(([html, ago], i) => {
    const id = 'p_demo' + i;
    phrases[id] = { id, html, text: html.replace(/<[^>]+>/g, ''), back: i === 0 ? 'Fiquei sem leite hoje de manhã.' : '', createdAt: now - ago * D - i * 1000, updatedAt: now, deletedAt: null, deleteReason: null, audio: null, anki: null, source: 'manual' };
  });
  for (let i = 0; i < 40; i++) {
    const id = 'p_old' + i;
    const created = now - (5 + (i % 25)) * D;
    const learned = i % 3 !== 0;
    phrases[id] = { id, html: 'old phrase ' + i, text: 'old phrase ' + i, back: '', createdAt: created, updatedAt: now, deletedAt: learned ? created + ((i % 6) + 1) * D : null, deleteReason: learned ? 'learned' : null };
  }
  phrases.p_today_l = { id: 'p_today_l', html: 'learned today', text: 'learned today', createdAt: now - 3 * D, updatedAt: now, deletedAt: now - 1000, deleteReason: 'learned' };
  const svcs = ['netflix', 'youtube', 'disney', 'crunchyroll', 'max', 'prime', 'appletv'];
  for (let d = 0; d < 60; d++) {
    const n = (d * 7) % 4;
    for (let k = 0; k < n; k++) {
      const id = `s_${d}_${k}`;
      const svc = svcs[(d + k * 3) % svcs.length];
      sessions[id] = { id, service: svc, start: now - d * D - k * 3600000 - 3600000, seconds: 600 + ((d * 13 + k * 17) % 50) * 60, source: 'auto', ended: true, updatedAt: now, deletedAt: null };
    }
  }
  return { schema: 1, phrases, texts: {}, sessions, tiles: {}, settings: {} };
}
