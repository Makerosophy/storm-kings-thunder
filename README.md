## SKT - Storm King's Thunder

Sito statico in Astro che ospita il diario della campagna Storm King's Thunder.

[![Deploy Astro to Pages](https://github.com/Makerosophy/storm-kings-thunder/actions/workflows/pages.yml/badge.svg)](https://github.com/Makerosophy/storm-kings-thunder/actions/workflows/pages.yml)

### Sviluppo

```bash
npm install
npm run dev
# http://localhost:4321
```

### Contenuti
- Post/avventure in `src/content/blog/*` (`.md` o `.mdx`); usare `N-avventura` come nome per includerli in home e archivio.
- L’archivio cerca per avventura («avventura 6» o solo «6»), capitolo della campagna («capitolo 2»), titolo delle scene e nomi propri citati nel testo, e collega direttamente alle scene corrispondenti. In lettura, l’indice laterale su desktop e il pulsante «Scene» su mobile indicano la posizione corrente.
- Immagini pubbliche in `public/images/*`
- Le nuove avventure si scrivono direttamente in MDX: `src/content/blog/N-avventura.mdx`,
  con il primo numero libero, e immagini in `public/images/sessions/NNN/`.
  Frontmatter: `title` (es. `'23° Avventura'`), `description`, `pubDate`,
  `updatedDate` facoltativo e `subtitle` facoltativo. Il titolo dell’avventura
  è lo stesso in home, archivio e lettura: si usa `subtitle`, altrimenti
  la prima scena `##`, il primo `#` o il `title` del frontmatter, in quest’ordine.
  Il primo `#` resta il contesto del capitolo della campagna.
- I paragrafi in solo grassetto con una data reale (`**29/03/2025**`), una data del calendario
  di Harptos (`**30 di Ches 1486**`) o un riposo (`**Long Rest**`) ricevono uno stile dedicato
  (`src/utils/remark-campaign-markers.mjs`); la data della sessione compare in testata.
- Se la copertina in `src/utils/chapter-covers.ts` è anche un’immagine della prima scena,
  la copia nel testo viene nascosta.
- In build, `integrations/responsive-images.mjs` genera varianti WebP da 480, 800 e 1200 px
  delle immagini in `public/images/` e aggiunge `srcset`; le varianti restano in cache in
  `node_modules/.cache/skt-responsive-images/`.
- Posizione di lettura e avventure lette restano solo nel browser del lettore (`localStorage`).
- Tenere i documenti privati fuori da `public/`: Astro la copia nel sito pubblicato.
  L’eventuale cartella locale `docs-local/` è esclusa da Git.

### Build

```bash
npm run build
npm run preview # verifica la build locale
```

La build fallisce se l'output contiene `dist/docs/`. Lo stesso controllo
si applica nei workflow GitHub Pages prima dell'upload.

### Test

```bash
npm test
```

Richiede Node 22.23.4 o successivo (consigliato Node 26 LTS), che esegue direttamente i file TypeScript.
Il workflow GitHub Pages usa la versione di Node indicata in `.node-version` ed esegue test e controllo dei tipi (`npm run check`) prima della build:
se un test fallisce, il sito non viene pubblicato.
I test in `tests/` coprono la ricerca dell'archivio (`src/utils/archive-search.ts`)
e l'indice dei nomi citati (`src/utils/archive-index.ts`), compresa l'esclusione
dei commenti MDX nascosti.

### Deploy su GitHub Pages
- Workflow: `.github/workflows/pages.yml`
- Il workflow riconosce i siti utente/organizzazione dal nome del repository: `<owner>.github.io`.
- `astro.config.mjs` legge `SITE` e `BASE` da env impostate dal workflow
- URL finale:
  - Repo utente/organizzazione → `https://<utente>.github.io`
  - Repo progetto → `https://<utente>.github.io/<repo>`

### Primo push

```bash
git init
git add .
git commit -m "feat: setup sito SKT, favicon, GH Pages"
git branch -M main
git remote add origin <git-url>
git push -u origin main
```

### Licenza
MIT
