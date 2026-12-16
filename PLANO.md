# PLANO — zorbit

App público (MIT) que **acha qualquer mouse**, conta os botões, **desenha o modelo da pessoa** e deixa
mapear cada botão, roda e gesto por aplicativo, com a órbita no cursor e o print que não trava.
Nasceu da tela /mouse do Jaques Studio, que vai passar a
consumir este motor. Referência visual do dono: foto do mouse com rótulos e linhas de chamada,
lista de perfis por app à esquerda, inspetor à direita.

Decisões do dono (2026-12-14): **Windows primeiro**; imagem = **desenho gerado + foto opcional por IA**;
**app próprio, o Studio consome** (molde do `stalkier-rec-to-text`: electron-vite, workspaces, MIT).

## O que já se sabe (medido)

| Fonte | Dá | Não dá |
|---|---|---|
| Raw Input (`GetRawInputDeviceList/Info`) | toda coleção de mouse, VID/PID, nº de botões, roda horizontal | nome |
| HID (`CreateFile` com acesso 0 + `HidD_*`/`HidP_GetButtonCaps`) | nome do produto, fabricante, botões **declarados** | botões físicos |

- Declarado é teto, não contagem: firmware barato arredonda pra 5. Só modelo conhecido ou a calibragem diz menos.
  (O Xiaomi Wireless Mouse 3 Colorful declara 5 e **tem 5**: eu tinha registrado 3 sem medir, e o dono corrigiu.)
- Teclado (BlackWidow) e macro pad também trazem uma coleção de mouse: entram na lista com `sharesKeyboard`
  e ficam no fim da ordem.
- Tudo via **koffi** (FFI com binário pronto): sem build nativo, sem admin, sem PowerShell.

## Fases

1. [x] **Detecção** — `packages/core/src/detect` + `npm run detect` + 6 testes. Ordena pelo mais provável.
2. [ ] **Calibragem** — "aperte cada botão": hook global (uiohook-napi) conta o que existe de fato
       (esquerdo, direito, meio, X1/X2, roda horizontal) e grava em `KNOWN_MODELS` local; opção de mandar
       a contagem pro repo (PR com o modelo novo).
3. [ ] **Desenho gerado** — SVG paramétrico a partir de {botões, roda horizontal, formato}: simétrico,
       ergonômico, vertical. Cada peça é um alvo com âncora pros rótulos (porta do `Desenho.tsx` do Studio).
4. [ ] **Foto opcional** — gera a imagem de cima do modelo pelo nome (chave da própria pessoa), e as âncoras
       entram nela por um modelo de visão ou arrastando cada rótulo até o botão (fica salvo por modelo).
5. [ ] **Motor** — extrair do Studio: `ahk-acao.cjs` (função → AutoHotkey), mapa por app, órbita no cursor,
       ShareX como o Win+Shift+S. O Studio passa a importar `@zorbit/core`.
6. [ ] **App** — Electron: perfis por app à esquerda, mouse com rótulos no meio, inspetor à direita.
7. [ ] **Público** — README em inglês, LICENSE MIT, SECURITY, repo no GitHub do dono (pede o nome final e o ok).

## Base de modelos

Antes de catalogar à mão: avaliar o `libratbag` (MIT, Linux), que tem centenas de `.device` com
VID/PID. Conferir se traz contagem de botões antes de prometer; senão a base cresce pela calibragem.

## Unificação com o Studio (16/12)

Dois apps mapeavam o mouse (a tela `/mouse` do Jaques Studio e o zorbit) e não podiam rodar juntos
(cada clique disparava duas vezes). Fica o zorbit; o do Studio foi apagado de vez.

- [x] **Gesto de botão direito + arrasto removido** (pedido do dono: "muito ruim"). O clique direito
      nunca é tomado. Mapa antigo com `gesture-*` é limpo ao carregar (`dropGestures` em `src/main/engine.ts`).
- [x] **Bandeja**: fechar a janela não encerra mais (a órbita vive neste processo). `--hidden` sobe só na
      bandeja; instância única. No PC do dono quem sobe é o hub (`services.json`, serviço `zorbit`).
- [x] **Mapa do dono migrado** de `engine/mouse-mapa.json` para `%APPDATA%\zorbit\mouse-map.json`
      (65 ações, 8 perfis, Win+Shift+S → ShareX). Ficaram de fora só os 4 gestos do Chrome.
- [x] **Studio limpo**: módulo `/mouse`, servidor, gerador `ahk-acao.cjs`, `mouse-mapa.json`, modo mouse
      do `desktop/orbit.js` (Ctrl+Shift+F22/F23) e o atalho "Jaques Mouse" da inicialização. A órbita F24
      (conversor de arquivos) continua no Studio. `scripts/mouse/claude-aqui.ps1`, `sharex-como-windows.mjs`
      e `engine/mouse/print.wav` ficam no jaques-os: o mapa e o ShareX apontam para eles.
- [ ] **Polimento da órbita que só o Studio tinha**: até 10 itens (hoje 6), nome ao lado do item mirado,
      ícone do app da frente no centro, micro-interação com mola. Portar de `jaques-os/app/src/orbit/`.
