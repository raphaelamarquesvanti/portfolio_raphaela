# Rapha Vanti · Portfólio

Portfólio de **Raphaela Vanti**, desenvolvedora full stack e engenheira de dados.
Site estático (HTML, CSS e JavaScript puro, sem build): abre rápido e publica em qualquer hospedagem.

## Ver no computador (VS Code)

```powershell
cd C:\Users\raphs\Projetos\portfolio-rapha-vanti
npm run dev
```

Abre em http://localhost:3002. Ou instale a extensão **Live Server** no VS Code e clique em *Go Live*.

## Onde mudar

| O quê | Onde |
|---|---|
| Textos e contatos da Home | `index.html` (procure por `[PREENCHER]`) |
| Sistemas (página 3D) | `sistemas.html`: cada `<section class="estacao">` é uma parada; o `<template>` dentro dela é o painel que abre |
| SaaS (página 3D) | `saas.html`, no mesmo formato |
| Mundo 3D (robô, logo, cenário) | `src/mundo3d.js` + `css/mundo.css` |
| Cores, fontes e efeitos visuais | `css/estilos.css` (cores no topo, em `:root`) |
| Abertura, cursor, setas, terminal | `js/main.js` |
| Bugs que andam pela página | `js/bugs.js` |
| Apresentações "por dentro" dos projetos | `projetos/*.html` + `css/apresentacao.css` + `js/apresentacao.js` |
| Logos e fotos | `assets/brand/` |

### Trocar ou adicionar fotos
Salve a foto em `assets/brand/` (de preferência `.webp` ou `.jpg`, até ~900 px de largura)
e troque o nome do arquivo no `index.html` (hero: `.foto`; Sobre: `.polaroid`).

### Diagramas de arquitetura (setas)
Cada projeto tem caixinhas `.fluxo__no` (posição em `--x` e `--y`) e o atributo
`data-ligacoes="0-1,1-2"` no `<figure class="fluxo">`, que diz quais caixas ligar com seta
(a contagem começa em 0). As setas são desenhadas sozinhas pelo `js/main.js`.

## Mundo 3D (Projetos e SaaS)

As páginas `sistemas.html` e `saas.html` não aparecem na Home: a Home só tem os botões
"Conhecer sistemas reais" e "Conhecer os SaaS".

- O robô é um personagem **original** da marca (não é o Astro Bot da Sony).
- Rolar a página leva o robô para dentro do cenário; cada parada é um projeto.
- Clicar na tela flutuante ou em "Entrar" faz o logo descer, o robô subir nele e cair dentro do projeto; depois abre o painel com os detalhes.
- Quem usa "Reduzir efeitos" (◐), pede menos movimento no sistema ou não tem WebGL vê a mesma página em lista, sem 3D.

Para **adicionar um projeto**: copie uma `<section class="trecho estacao">` inteira, troque os textos
e os atributos `data-titulo`, `data-subtitulo`, `data-status`, `data-cor` e `data-lado` (`esq` ou `dir`),
e acrescente um `<li><button class="hud__ponto">` no HUD. O 3D se ajusta sozinho.

Se mudar o código do 3D (`src/mundo3d.js`), gere de novo o arquivo usado pelo site:

```bash
npm install
npm run build:3d
```

## Efeitos
- Abertura: terminal "compilando" o portfólio, com um bug que é corrigido (aparece uma vez por visita; botão **Pular**).
- Fundo em camadas: aurora, grade, retícula, ruído e linhas de varredura.
- Hero em camadas com paralaxe do mouse, foto que "buga", selo giratório, fitas e adesivos.
- Títulos com glitch (separação de cor) e texto vazado que preenche no hover.
- Diagramas de arquitetura com setas que se desenham e um "pacote de dados" percorrendo o caminho.
- "Como eu construo": etapas que se montam com setas.
- Bugs que andam pela tela: clique para esmagar; o contador fica no menu.
- **Acessibilidade:** quem ativa "reduzir movimento" no aparelho, ou o botão ◐ no menu, vê tudo sem animação. Sem JavaScript, todo o conteúdo aparece.
- **LGPD:** sem cookies, sem Google Fonts (fontes em `assets/fonts`, licenças OFL e Apache 2.0), sem rastreadores.

## Publicar
Qualquer hospedagem de site estático: Vercel, Netlify ou GitHub Pages
(no GitHub: *Settings → Pages → Deploy from branch → main / root*).

## Próximos passos
- [x] E-mail, WhatsApp, GitHub e formação preenchidos a partir do currículo.
- [ ] Adicionar o LinkedIn na seção Contato.
- [ ] Mais 3 a 5 fotos (trabalho, tela com código, retrato) para o hero e as polaroids.
- [x] Reporte de Vagas com link do sistema e apresentação "por dentro" (`projetos/reporte-de-vagas.html`, telas recriadas com dados fictícios).
- [ ] Fase seguinte do plano: migrar para Next.js + Supabase, com projetos lidos do banco.
