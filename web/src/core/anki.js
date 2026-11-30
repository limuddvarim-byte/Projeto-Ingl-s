// Integração com o Anki do computador via AnkiConnect (Anki sincroniza com o AnkiWeb).
export const ANKI_MODEL = 'Inglês (Tríade)';
export const ANKI_CSS = `.card{font-family:Inter,Segoe UI,Arial,sans-serif;font-size:26px;text-align:center;color:#111;background:#fff;padding:24px;line-height:1.5}
.nightMode .card,.night_mode .card{color:#fff;background:#000}
.back{font-size:20px;text-align:left;margin-top:12px}
hr#answer{border:none;height:2px;background:linear-gradient(90deg,#19e3c5,#7c5cff,#ff4fa3);margin:18px 0}
.term{text-decoration:underline dotted #19e3c5;text-underline-offset:4px}`;
export const ANKI_FRONT = '<div class="front">{{Front}}</div>{{Audio}}';
export const ANKI_BACK = '{{FrontSide}}<hr id="answer"><div class="back">{{Back}}</div>';

export function ankiConnect(http, url = 'http://127.0.0.1:8765') {
  let asked = false;
  async function call(action, params = {}) {
    if (!asked && action !== 'requestPermission') {
      asked = true;
      // a extensão precisa ser autorizada uma vez dentro do Anki (aparece um aviso no Anki)
      try {
        await call('requestPermission');
      } catch {}
    }
    let res;
    try {
      res = await http({ method: 'POST', url, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, version: 6, params }) });
    } catch (e) {
      throw new Error('Não encontrei o Anki aberto com o AnkiConnect. Abra o Anki no computador.');
    }
    if (res.status !== 200) throw new Error('AnkiConnect respondeu ' + res.status);
    const data = JSON.parse(res.text);
    if (data.error) throw new Error(data.error);
    return data.result;
  }
  async function ensureModel() {
    const models = await call('modelNames');
    if (!models.includes(ANKI_MODEL)) {
      await call('createModel', {
        modelName: ANKI_MODEL,
        inOrderFields: ['Front', 'Back', 'Audio'],
        css: ANKI_CSS,
        isCloze: false,
        cardTemplates: [{ Name: 'Card 1', Front: ANKI_FRONT, Back: ANKI_BACK }],
      });
    }
  }
  return {
    call,
    decks: () => call('deckNames'),
    createDeck: (name) => call('createDeck', { deck: name }),
    async addNote({ deck, front, back, audioB64, audioName }) {
      await ensureModel();
      await call('createDeck', { deck });
      const note = {
        deckName: deck,
        modelName: ANKI_MODEL,
        fields: { Front: front, Back: back || '', Audio: '' },
        options: { allowDuplicate: true },
        tags: ['ingles-triade'],
      };
      if (audioB64) note.audio = [{ data: audioB64, filename: audioName, fields: ['Audio'] }];
      const id = await call('addNote', { note });
      try {
        await call('sync'); // envia para o AnkiWeb
      } catch {}
      return id;
    },
  };
}
