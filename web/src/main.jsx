import { render } from 'preact';
import './styles/app.css';
import { App } from './ui/App.jsx';
import { load } from './ui/store.js';

load()
  .then(() => {
    document.getElementById('boot')?.remove();
    render(<App />, document.getElementById('app'));
  })
  .catch((e) => {
    console.error(e);
    document.getElementById('app').innerHTML = `<div style="padding:40px;font-family:sans-serif;color:#fff">Erro ao iniciar: ${String(e.message || e)}</div>`;
  });
