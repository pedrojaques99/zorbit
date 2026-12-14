# PLANO — orbit-mouse (nome provisório)

App público (MIT) que **acha qualquer mouse**, conta os botões, **desenha o modelo da pessoa** e deixa
mapear cada botão, roda e gesto por aplicativo, com a órbita no cursor e o print que não trava.
Nasceu da tela /mouse do Jaques Studio (`Z:\Cursor\jaques-os\PLANO-mouse.md`), que vai passar a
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
       ShareX como o Win+Shift+S. O Studio passa a importar `@orbit-mouse/core`.
6. [ ] **App** — Electron: perfis por app à esquerda, mouse com rótulos no meio, inspetor à direita.
7. [ ] **Público** — README em inglês, LICENSE MIT, SECURITY, repo no GitHub do dono (pede o nome final e o ok).

## Base de modelos

Antes de catalogar à mão: avaliar o `libratbag` (MIT, Linux), que tem centenas de `.device` com
VID/PID. Conferir se traz contagem de botões antes de prometer; senão a base cresce pela calibragem.
