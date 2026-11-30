// Preenche o prompt nas IAs quando a tríade abre com #ingles_q=... (usado principalmente no Gemini).
const m = location.hash.match(/ingles_q=([^&]+)/);
if (m) {
  const q = decodeURIComponent(m[1]);
  history.replaceState(null, '', location.pathname + location.search);
  const EDITORS = ['rich-textarea .ql-editor', 'div.ql-editor[contenteditable="true"]', '#prompt-textarea', 'div.ProseMirror[contenteditable="true"]', 'textarea'];
  const SEND = ['button.send-button', 'button[aria-label*="Send" i]', 'button[aria-label*="Enviar" i]', 'button[data-testid="send-button"]'];
  const t0 = Date.now();
  const timer = setInterval(() => {
    const el = EDITORS.map((s) => document.querySelector(s)).find(Boolean);
    if (!el && Date.now() - t0 < 20000) return;
    clearInterval(timer);
    if (!el) return;
    el.focus();
    if (el.tagName === 'TEXTAREA') {
      el.value = q;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (!document.execCommand('insertText', false, q)) {
      el.textContent = q;
      el.dispatchEvent(new InputEvent('input', { bubbles: true }));
    }
    setTimeout(() => {
      const b = SEND.map((s) => document.querySelector(s)).find((x) => x && !x.disabled);
      b?.click();
    }, 600);
  }, 300);
}
