<p align="center"><img src="assets/logo.png" width="120" alt="Inglês"></p>

<h1 align="center">Inglês</h1>
<p align="center"><b>A tríade:</b> app do computador (Windows) · app do celular (Android) · extensão do Chrome — com os dados sincronizados entre os três.</p>

## ⬇️ Baixar

Tudo fica na **[última Release](../../releases/latest)** (gerada automaticamente a cada atualização):

| | Arquivo | |
|---|---|---|
| 💻 | `Ingles-Setup.exe` | Instalador do Windows (abre junto com o Windows, atualiza por cima) |
| 📱 | `Ingles.apk` | Android (instala por cima das versões antigas, sem perder dados) |
| 🧩 | `Ingles-extensao.zip` | Extensão do Chrome |

Guias: **[Instalação](docs/INSTALACAO.md)** · **[Sincronização com a Cloudflare + link embutido](docs/SINCRONIZACAO-CLOUDFLARE.md)**

## O que tem em cada um

| Função | PC | Celular | Extensão |
|---|:-:|:-:|:-:|
| Launcher (Chrome, HBO Max, Disney+, Crunchyroll, Real World, Netflix, Apple TV, Prime Video, YouTube, ChatGPT, Gemini + atalhos seus com ícone) | ✅ Chrome de estudos separado, em abas | ✅ apps clonados no Espaço Inglês | — |
| Frases: editor rico (negrito, itálico, sublinhado, cor da fonte, cor do sublinhado, setas com explicação), clique na palavra copia | ✅ | ✅ | ✅ |
| Apagar: “foi aprendida” × “digitação incorreta” (a segunda sai das contas) | ✅ | ✅ | ✅ |
| Flashcard frente/verso + prompts de tradução/definição (ChatGPT, Gemini e Claude) | ✅ abre as 3 em abas | ✅ copia e abre o app | ✅ abre as 3 em abas |
| Áudio ElevenLabs (uma frase ou todas de uma vez, só a frente) | ✅ | ✅ | ✅ |
| Anki com áudio | ✅ AnkiConnect → AnkiWeb | ✅ AnkiDroid | ✅ AnkiConnect |
| Ler imagem (OCR ML Kit) → editor de textos | — | ✅ | — |
| Cronômetro de streaming (play/pause), pausar por serviço, tempo manual | via extensão | ✅ notificações + acessibilidade | ✅ automático |
| Legenda da tela → Frases | — | — | ✅ |
| Estatísticas de frases e de streaming com gráficos | ✅ | ✅ | ✅ |
| 50+ fontes, tema AMOLED/claro, cor das frases preto/branco ou turquesa | ✅ | ✅ | ✅ |

## Trocar a logo

Substitua **`assets/logo.png`** (quadrada, 1024×1024) e **`assets/real-world.png`** (ícone laranja do Real World) e envie
para o repositório — o build gera sozinho todos os tamanhos (.ico do Windows, ícones do Android e da extensão).

## Estrutura

```
web/        interface compartilhada (Preact) + lógica + testes   → usada pelos três
desktop/    app do computador em Java 21 + JavaFX (instalador via jpackage)
android/    app Android em Java (WebView + ML Kit + perfil de trabalho)
extension/  extensão do Chrome (Manifest V3)
worker/     servidor de sincronização (Cloudflare Worker + KV)
scripts/    geração de ícones
```

## Desenvolvimento

```bash
cd web && npm ci && node build.mjs     # interface (copia para PC, Android e extensão)
npm test                               # testes de lógica
npm run e2e                            # testes da interface no Chromium
cd ../extension && node build.mjs      # extensão + zip em dist/
cd ../desktop && gradle run            # app do PC
cd ../android && gradle assembleRelease
```
