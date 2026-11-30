// Fontes embutidas (offline) disponíveis em toda a tríade.
// [nome exibido, pacote, categoria]
export const FONT_LIST = [
  ['Inter', 'inter', 'Moderna'], ['Poppins', 'poppins', 'Moderna'], ['Montserrat', 'montserrat', 'Moderna'],
  ['Nunito', 'nunito', 'Arredondada'], ['Quicksand', 'quicksand', 'Arredondada'], ['Raleway', 'raleway', 'Moderna'],
  ['Lato', 'lato', 'Clássica'], ['Roboto', 'roboto', 'Clássica'], ['Open Sans', 'open-sans', 'Clássica'],
  ['Rubik', 'rubik', 'Arredondada'], ['Outfit', 'outfit', 'Moderna'], ['Space Grotesk', 'space-grotesk', 'Tecnológica'],
  ['Sora', 'sora', 'Tecnológica'], ['Manrope', 'manrope', 'Moderna'], ['DM Sans', 'dm-sans', 'Moderna'],
  ['Lexend', 'lexend', 'Leitura'], ['Urbanist', 'urbanist', 'Moderna'], ['Fredoka', 'fredoka', 'Divertida'],
  ['Comfortaa', 'comfortaa', 'Arredondada'], ['Baloo 2', 'baloo-2', 'Divertida'], ['Playfair Display', 'playfair-display', 'Serifa'],
  ['Merriweather', 'merriweather', 'Serifa'], ['Lora', 'lora', 'Serifa'], ['Crimson Pro', 'crimson-pro', 'Serifa'],
  ['Libre Baskerville', 'libre-baskerville', 'Serifa'], ['Cormorant Garamond', 'cormorant-garamond', 'Serifa'],
  ['Caveat', 'caveat', 'Manuscrita'], ['Dancing Script', 'dancing-script', 'Manuscrita'], ['Pacifico', 'pacifico', 'Manuscrita'],
  ['Patrick Hand', 'patrick-hand', 'Manuscrita'], ['Kalam', 'kalam', 'Manuscrita'], ['Indie Flower', 'indie-flower', 'Manuscrita'],
  ['Shadows Into Light', 'shadows-into-light', 'Manuscrita'], ['Satisfy', 'satisfy', 'Manuscrita'], ['Lobster', 'lobster', 'Display'],
  ['Orbitron', 'orbitron', 'Tecnológica'], ['Exo 2', 'exo-2', 'Tecnológica'], ['Rajdhani', 'rajdhani', 'Tecnológica'],
  ['Audiowide', 'audiowide', 'Tecnológica'], ['Chakra Petch', 'chakra-petch', 'Tecnológica'], ['Bebas Neue', 'bebas-neue', 'Display'],
  ['Righteous', 'righteous', 'Display'], ['Press Start 2P', 'press-start-2p', 'Display'], ['JetBrains Mono', 'jetbrains-mono', 'Mono'],
  ['Fira Code', 'fira-code', 'Mono'], ['Josefin Sans', 'josefin-sans', 'Moderna'], ['Comic Neue', 'comic-neue', 'Divertida'],
  ['Atkinson Hyperlegible', 'atkinson-hyperlegible', 'Leitura'], ['Varela Round', 'varela-round', 'Arredondada'],
  ['Bricolage Grotesque', 'bricolage-grotesque', 'Moderna'], ['Plus Jakarta Sans', 'plus-jakarta-sans', 'Moderna'],
  ['Figtree', 'figtree', 'Moderna'], ['Archivo', 'archivo', 'Moderna'], ['Ubuntu', 'ubuntu', 'Clássica'],
];

export const FONTS = FONT_LIST.map(([name, pkg, cat]) => ({ name, pkg, cat }));

export function fontStack(name) {
  return `'${name}', 'Inter', system-ui, sans-serif`;
}
