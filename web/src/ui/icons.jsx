// Ícones dos atalhos da launcher.
import { Globe, BookOpen, GraduationCap, Languages, Film, Tv, Music2, Headphones, Mic, Podcast, Newspaper, Gamepad2, Camera, Heart, Star, Coffee, Rocket, Brain, Code, MessageCircle, Map, Plane, Sparkles, Zap, Library, Bookmark, Clapperboard, Radio } from 'lucide-preact';

export const L = { Globe, BookOpen, GraduationCap, Languages, Film, Tv, Music2, Headphones, Mic, Podcast, Newspaper, Gamepad2, Camera, Heart, Star, Coffee, Rocket, Brain, Code, MessageCircle, Map, Plane, Sparkles, Zap, Library, Bookmark, Clapperboard, Radio };
import { faviconUrl } from '../core/tiles.js';

export const GRADIENTS = [
  ['#19d8c8', '#3d7dff'], ['#8b5cff', '#ff4fa3'], ['#ff9b3d', '#ff4fa3'], ['#3d7dff', '#8b5cff'], ['#00c9a7', '#c6f432'],
  ['#ff4d6d', '#ff9b3d'], ['#111114', '#4b4b55'], ['#0b1a5e', '#1f80ff'], ['#ff5e00', '#ffa83d'], ['#7a0006', '#ff1f2b'],
  ['#1b0f8f', '#7b2ff7'], ['#002a5c', '#00a8e1'], ['#f7b733', '#fc4a1a'], ['#43e97b', '#38f9d7'], ['#fa709a', '#fee140'], ['#30cfd0', '#330867'],
];

export const LUCIDE_CHOICES = Object.keys(L);

export const EMOJI_CHOICES = ['📚', '🎬', '🍿', '🎧', '🎮', '🇺🇸', '🇬🇧', '🗽', '🧠', '✍️', '💬', '🌎', '🚀', '⭐', '🔥', '🎵', '📺', '📰', '🧩', '☕', '🎯', '💡', '🦉', '🌈'];

const BUILTIN_BG = {
  chrome: ['#ffffff', '#e9eef7'], netflix: ['#000000', '#1a0002'], disney: ['#0b1a5e', '#1f80ff'], max: ['#1b0f8f', '#7b2ff7'],
  crunchyroll: ['#ff5e00', '#ffa83d'], prime: ['#002a5c', '#00a8e1'], appletv: ['#0a0a0c', '#3a3a44'], youtube: ['#ffffff', '#f1f1f1'],
  chatgpt: ['#0a7f62', '#19c39a'], gemini: ['#0f1530', '#26315f'], realworld: ['#ff7a00', '#ffb347'], claude: ['#c9643f', '#e88a62'],
};

function Glyph({ name }) {
  switch (name) {
    case 'chrome':
      return (
        <svg class="glyph" viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="22" fill="#e94235" />
          <path d="M24 24 L43.05 13 A22 22 0 0 1 24 46 Z" fill="#fbbc04" />
          <path d="M24 24 L24 46 A22 22 0 0 1 4.95 13 Z" fill="#34a853" />
          <circle cx="24" cy="24" r="10" fill="#fff" />
          <circle cx="24" cy="24" r="7.6" fill="#4285f4" />
        </svg>
      );
    case 'netflix':
      return (
        <svg class="glyph" viewBox="0 0 48 48">
          <path d="M14 6h7l7 22V6h6v36h-7l-7-22v22h-6z" fill="#e50914" />
        </svg>
      );
    case 'disney':
      return (
        <svg class="glyph" viewBox="0 0 48 48">
          <text x="22" y="33" text-anchor="middle" font-family="Pacifico, cursive" font-size="24" fill="#fff">D</text>
          <text x="36" y="25" text-anchor="middle" font-family="Poppins" font-weight="700" font-size="16" fill="#fff">+</text>
          <path d="M6 30 Q24 8 42 22" stroke="#9fd0ff" stroke-width="1.6" fill="none" opacity=".8" />
        </svg>
      );
    case 'max':
      return (
        <svg class="glyph" viewBox="0 0 48 48">
          <text x="24" y="31" text-anchor="middle" font-family="Poppins" font-weight="700" font-size="17" fill="#fff" letter-spacing="-0.5">max</text>
        </svg>
      );
    case 'crunchyroll':
      return (
        <svg class="glyph" viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="17" fill="none" stroke="#fff" stroke-width="5" />
          <circle cx="29" cy="20" r="7" fill="#fff" />
        </svg>
      );
    case 'prime':
      return (
        <svg class="glyph" viewBox="0 0 48 48">
          <text x="24" y="26" text-anchor="middle" font-family="Poppins" font-weight="700" font-size="14" fill="#fff">prime</text>
          <path d="M11 31 Q24 39 37 31" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" />
          <path d="M34 29 l4 2 -3 3" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" />
        </svg>
      );
    case 'appletv':
      return (
        <svg class="glyph" viewBox="0 0 48 48">
          <text x="24" y="32" text-anchor="middle" font-family="Poppins" font-weight="600" font-size="20" fill="#fff">tv</text>
          <circle cx="24" cy="11" r="2.6" fill="#fff" />
        </svg>
      );
    case 'youtube':
      return (
        <svg class="glyph" viewBox="0 0 48 48">
          <rect x="4" y="11" width="40" height="27" rx="9" fill="#ff0033" />
          <path d="M20 18v13l11-6.5z" fill="#fff" />
        </svg>
      );
    case 'chatgpt':
      return (
        <svg class="glyph" viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round">
          {[0, 60, 120, 180, 240, 300].map((r) => (
            <path d="M24 24 L24 9 A7 7 0 0 1 36 14 L31 20" transform={`rotate(${r} 24 24)`} />
          ))}
        </svg>
      );
    case 'gemini':
      return (
        <svg class="glyph" viewBox="0 0 48 48">
          <defs>
            <linearGradient id="gm" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#4f8cff" />
              <stop offset=".6" stop-color="#9b72ff" />
              <stop offset="1" stop-color="#ff7aa2" />
            </linearGradient>
          </defs>
          <path d="M24 4 C25.5 15 33 22.5 44 24 C33 25.5 25.5 33 24 44 C22.5 33 15 25.5 4 24 C15 22.5 22.5 15 24 4Z" fill="url(#gm)" />
        </svg>
      );
    case 'claude':
      return (
        <svg class="glyph" viewBox="0 0 48 48" stroke="#fff" stroke-width="3.4" stroke-linecap="round">
          {[0, 30, 60, 90, 120, 150].map((r) => (
            <line x1="24" y1="8" x2="24" y2="40" transform={`rotate(${r} 24 24)`} />
          ))}
        </svg>
      );
    default:
      return null;
  }
}

export function TileIcon({ tile, size }) {
  const icon = tile.icon || { type: 'lucide', value: 'Globe' };
  const grad = tile.gradient || (icon.type === 'builtin' ? BUILTIN_BG[icon.value] : null) || GRADIENTS[0];
  const style = { background: `linear-gradient(135deg, ${grad[0]}, ${grad[1]})` };
  if (size) Object.assign(style, { width: size, height: size, borderRadius: size * 0.3 });
  let inner = null;
  if (icon.type === 'builtin' && icon.value === 'realworld') inner = <img src="icons/real-world.png" alt="" draggable={false} />;
  else if (icon.type === 'builtin') inner = <Glyph name={icon.value} />;
  else if (icon.type === 'image') inner = <img src={icon.value} alt="" draggable={false} />;
  else if (icon.type === 'favicon') inner = <img class="fav" src={faviconUrl((tile.urls || [])[0] || '')} alt="" draggable={false} />;
  else if (icon.type === 'emoji') inner = <span class="emoji">{icon.value}</span>;
  else {
    const C = L[icon.value] || L.Globe;
    inner = <C class="glyph" color="#fff" strokeWidth={2} />;
  }
  return (
    <div class="app-icon" style={style}>
      {inner}
    </div>
  );
}

export function ServiceLogo({ id }) {
  return (
    <div class="logo" style={{ background: `linear-gradient(135deg, ${BUILTIN_BG[id][0]}, ${BUILTIN_BG[id][1]})` }}>
      <Glyph name={id} />
    </div>
  );
}
