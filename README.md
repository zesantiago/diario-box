# Diário do Box: passo a passo para colocar no ar

Tempo total: uns 30 minutos. Custo: zero.

O que você vai fazer:

1. Criar o banco de dados gratuito (Supabase)
2. Colar as chaves do banco no arquivo `config.js`
3. Publicar o app de graça (GitHub Pages)
4. Instalar no Android
5. Passar o link para a sua namorada

Os nomes dos botões no Supabase e no GitHub mudam de vez em quando. Se algum não bater exatamente, procure um nome parecido.

## O que tem nesta pasta

| Arquivo | Para que serve |
|---|---|
| `index.html` | Telas e visual do app |
| `app.js` | Lógica: registro, gráficos, metas, login e sincronização |
| `config.js` | Onde você cola as chaves do Supabase (passo 2) |
| `supabase.sql` | Script que cria a tabela no banco (passo 1) |
| `manifest.webmanifest`, `sw.js`, `icons/` | O que faz o app ser instalável, com ícone e funcionando offline |
| `.github/workflows/keepalive.yml` | Opcional: evita que o banco gratuito "durma" (ver Manutenção) |

Se o `config.js` estiver vazio, o app roda em **modo demonstração** e salva só no aparelho. É útil para testar antes de configurar o banco.

## Passo 1: banco de dados (Supabase)

1. Entre em https://supabase.com e crie uma conta. Dá para entrar direto com a conta do GitHub.
2. Clique em **New project**.
   1. Nome: `diario-box`
   2. Database password: crie uma senha forte e guarde. O app não usa essa senha, mas o Supabase pede.
   3. Region: **South America (São Paulo)**
   4. Plano: **Free**
3. Espere o projeto ficar pronto (1 a 2 minutos).
4. No menu da esquerda, abra **SQL Editor**. Clique em **New query**, cole todo o conteúdo do arquivo `supabase.sql` e clique em **Run**. A mensagem esperada é "Success. No rows returned".
5. Login sem confirmação de email (recomendado para começar): vá em **Authentication → Sign In / Providers → Email** e desligue **Confirm email**. Assim a conta funciona na hora. Se preferir manter a confirmação, faça também o passo 3.5 depois.

## Passo 2: colar as chaves no `config.js`

1. No Supabase, abra **Project Settings → API** (em algumas versões fica em **Data API** e **API Keys**).
2. Copie:
   1. **Project URL** (algo como `https://abcd1234.supabase.co`)
   2. A chave **anon public** ou **publishable** (começa com `eyJ...` ou `sb_publishable_...`)
3. Abra `config.js` e preencha:

```js
window.APP_CONFIG = {
  supabaseUrl: "https://abcd1234.supabase.co",
  supabaseKey: "COLE_A_CHAVE_ANON_OU_PUBLISHABLE_AQUI"
};
```

**Importante:** nunca use a chave **service_role** ou **secret**. A chave anon/publishable pode ficar pública. Quem protege os dados são as regras criadas pelo `supabase.sql`: cada conta só enxerga os próprios treinos.

## Passo 3: publicar de graça (GitHub Pages)

### Opção A: pelo site do GitHub (sem instalar nada)

1. Crie uma conta em https://github.com (se ainda não tiver).
2. Clique em **New repository**.
   1. Nome: `diario-box`
   2. Visibilidade: **Public** (o GitHub Pages gratuito exige repositório público; seus dados de treino não ficam no repositório, ficam no Supabase)
3. Na página do repositório, clique em **uploading an existing file** (ou **Add file → Upload files**). Arraste **todo o conteúdo** desta pasta, incluindo a pasta `icons`, e clique em **Commit changes**.
   A pasta `.github` costuma não subir arrastando, porque é uma pasta oculta. Ela é opcional (ver Manutenção).
4. Vá em **Settings → Pages**. Em **Source**, escolha **Deploy from a branch**, branch **main**, pasta **/ (root)**, e clique em **Save**.
5. Em 1 a 2 minutos aparece o link: `https://SEU-USUARIO.github.io/diario-box/`.
6. Volte ao Supabase em **Authentication → URL Configuration**. Em **Site URL**, cole esse link e adicione o mesmo link em **Redirect URLs**. Isso faz os emails de "esqueci a senha" (e de confirmação, se você manteve ligado) voltarem para o app.

### Opção B: com o Claude Code

Abra o Claude Code dentro desta pasta e peça algo como:

> Crie um repositório público no meu GitHub chamado diario-box com todos os arquivos desta pasta (incluindo .github), faça o push para a branch main e ative o GitHub Pages a partir da branch main, pasta raiz. No final me passe o link do site.

Depois faça o item 6 da Opção A.

## Passo 4: instalar no Android

1. Abra o link no **Chrome** do celular.
2. Crie sua conta (email e senha) e entre.
3. Toque no menu **⋮** e depois em **Instalar app** (em alguns aparelhos aparece **Adicionar à tela inicial**).
4. Pronto: o ícone vermelho do Diário do Box aparece junto com os outros apps. Ele abre em tela cheia e funciona sem internet. O que você registrar offline é enviado sozinho quando a conexão voltar. A bolinha no topo mostra o status: verde quando está salvo, amarela quando está aguardando envio.

## Passo 5: sua namorada

Não precisa fazer nada novo. Mande o mesmo link para ela.

1. Ela abre o link e toca em **Criar conta** com o email dela.
2. Cada conta vê só os próprios treinos, metas e recordes. Nem você vê os dela, nem ela os seus.
3. Para instalar: no Android é igual ao passo 4. No **iPhone**, abra o link no **Safari**, toque em **Compartilhar** (o quadrado com a seta) e depois em **Adicionar à Tela de Início**.

O plano gratuito do Supabase suporta muito mais do que duas pessoas.

## Manutenção

**O banco "dorme" se ficar uma semana sem uso.** No plano gratuito, o Supabase pausa projetos com pouca atividade em 7 dias (manda email antes). Usando o app algumas vezes por semana isso não acontece. Se pausar, nada se perde: entre no painel do Supabase, abra o projeto e clique em **Resume project**.

Para viagens ou pausas longas, existe o `keepalive.yml`, que consulta o banco a cada 3 dias de graça pelo GitHub Actions:

1. No repositório: **Settings → Secrets and variables → Actions → New repository secret**. Crie `SUPABASE_URL` e `SUPABASE_KEY` com os mesmos valores do `config.js`.
2. Garanta que o arquivo `.github/workflows/keepalive.yml` está no repositório (pela Opção B ele sobe junto; pelo site, crie o arquivo em **Add file → Create new file** com esse caminho e cole o conteúdo).
3. Observação: o GitHub desliga agendamentos de repositórios públicos depois de 60 dias sem nenhum commit. Se isso acontecer, ele avisa por email e é só reativar na aba **Actions**.

**Backup:** toque no círculo com a sua inicial, no canto superior direito, e depois em **Exportar backup (JSON)**. Vale fazer de vez em quando.

**Atualizar o app:** troque os arquivos no repositório (por upload ou pelo Claude Code). O celular pega a versão nova na segunda vez que você abrir o app depois da atualização.
