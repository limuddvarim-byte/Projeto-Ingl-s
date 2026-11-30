# ☁️ Sincronização da tríade com a Cloudflare

A tríade (app do PC, app do celular e extensão) guarda tudo localmente **e** sincroniza por um servidor seu,
gratuito, na Cloudflare: frases, textos, tempos de streaming, atalhos da launcher, ajustes e os áudios da ElevenLabs.

São 3 etapas: **criar o servidor → embutir o link no app → usar a mesma chave nos 3**.

---

## 1. Criar o servidor (uma vez só, ~5 minutos)

Você vai precisar de uma conta grátis em <https://dash.cloudflare.com/sign-up>.

### Opção A — pelo painel, sem instalar nada

1. No painel da Cloudflare abra **Storage & Databases → KV → Create** e crie um namespace chamado `INGLES`.
2. Abra **Compute (Workers) → Create → Create Worker**, dê o nome `ingles-sync` e clique em **Deploy**.
3. Clique em **Edit code**, apague tudo e cole o conteúdo do arquivo **`ingles-sync-worker.js`**
   (ele está anexado em toda [Release](../../../releases/latest)). Clique em **Deploy**.
4. Volte ao Worker → **Settings → Bindings → Add → KV namespace**:
   - *Variable name*: `INGLES`
   - *KV namespace*: o `INGLES` que você criou.
5. Copie o endereço do Worker, algo como `https://ingles-sync.SEU-NOME.workers.dev`.
   Abrindo esse endereço no navegador deve aparecer `{"ok":true,"app":"Inglês",...}`.

### Opção B — pelo terminal (Node.js instalado)

```bash
cd worker
npx wrangler login
npx wrangler kv namespace create INGLES     # copie o "id" que aparecer
# cole o id em worker/wrangler.toml, no lugar de COLE_AQUI_O_ID_DO_KV
npx wrangler deploy                          # mostra o endereço https://ingles-sync....workers.dev
```

---

## 2. Embutir o link no app (para não precisar digitar)

O endereço do servidor pode ficar **dentro** do app do PC, do APK e da extensão. Assim cada versão nova
já sai das Releases apontando para o seu servidor:

1. No GitHub, abra este repositório → **Settings → Secrets and variables → Actions → aba _Variables_**.
2. Clique em **New repository variable**:
   - **Name:** `SYNC_URL`
   - **Value:** `https://ingles-sync.SEU-NOME.workers.dev`
3. Salve. O próximo build (qualquer envio para o repositório, ou **Actions → Build e Release → Run workflow**)
   gera a tríade com o link embutido — ele aparece preenchido em **Ajustes → Sincronização**.

> O link embutido é só o padrão. Dá para trocar a qualquer momento em **Ajustes → Sincronização**, em cada aparelho.
> Como funciona por dentro: o build lê a variável `SYNC_URL` e grava em `web/src/config.js`, que vai junto para os três.

---

## 3. Ligar a sincronização nos três

1. Em um dos apps (por exemplo, no PC) abra **Ajustes → Sincronização**, clique em **Gerar chave nova** e depois em
   **Salvar e sincronizar**. Copie a chave (`ING-XXXX-…`).
2. No celular e na extensão, abra **Ajustes → Sincronização**, cole **a mesma chave** e clique em **Salvar e sincronizar**.

Pronto: o que você fizer em um aparece nos outros (a sincronização roda sozinha a cada alteração, a cada minuto
com o app aberto e, na extensão, a cada 5 minutos em segundo plano).

### Segurança

- A chave é a “senha” da sua conta: quem tiver a chave e o endereço vê seus dados. Não compartilhe.
- O servidor nunca grava a chave em si — só um hash SHA-256 dela.
- Se a chave vazar: gere outra em um aparelho, sincronize e cole a nova nos outros (os dados antigos ficam sob a chave antiga).

### Custos

O plano gratuito da Cloudflare (100 mil requisições/dia no Workers e 1 GB no KV) é muito mais do que a tríade usa.
