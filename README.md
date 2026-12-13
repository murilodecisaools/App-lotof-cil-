# Loto Método (Lotofácil) — app Android

App que gera **1 jogo por vez** da Lotofácil com o mesmo método da planilha de 522+ concursos
(janela de 50 concursos, decaimento 0,98, prior k=20, score = 70% frequência + 30% atraso,
11 dezenas do núcleo + 4 sorteadas com viés pelo score).

- Identidade visual roxo e azul claro.
- Botão **Gerar novo jogo** (cada jogo gerado é salvo automaticamente no **Histórico**).
- No histórico, cada jogo é conferido com o concurso seguinte ao da base e mostra os acertos.
- Atualiza os resultados sozinho: ao abrir o app, ao voltar a internet, ao voltar para o app e à
  00:05 (se o app estiver aberto). Funciona offline com a base embutida (concursos 3283 a 3852).
- Fontes: API oficial da Caixa e, se falhar, a API api.guidi.dev.br.

> Aviso: a Lotofácil é um sorteio aleatório e sem memória. O app organiza o histórico em sugestões,
> mas nenhum método aumenta a chance real de acertar.

## Como gerar o APK pelo GitHub (sem instalar nada no PC)

1. No GitHub, crie um repositório novo (pode ser **privado**), por exemplo `loto-metodo`.
2. Envie **todo o conteúdo desta pasta** para o repositório: *Add file → Upload files*, arraste os
   arquivos e pastas (inclusive `.github`, `www`, `assets`, `keystore`) e clique em *Commit changes*.
   - Se a pasta `.github` não subir (pastas com ponto às vezes são ignoradas), crie o arquivo na mão:
     *Add file → Create new file*, nome `.github/workflows/build-apk.yml`, e cole o conteúdo do arquivo.
3. Abra a aba **Actions**. O fluxo **Gerar APK** roda sozinho a cada envio (ou clique em
   *Run workflow*). Leva de 6 a 12 minutos.
4. Quando terminar (✓ verde), baixe o APK em **Releases** (lado direito da página do repositório) →
   arquivo `LotoMetodo.apk`. Também fica em *Actions → execução → Artifacts*.
5. No POCO C75: abra o arquivo baixado e permita *Instalar apps desconhecidos* para o navegador
   quando o Android pedir. Se o Play Protect avisar, toque em *Instalar mesmo assim* (o app não é
   da Play Store).

## Atualizações

- Todo APK usa a mesma chave (`keystore/debug.keystore`), então é possível instalar um APK novo
  **por cima** do antigo sem perder o histórico de jogos.
- Para mudar parâmetros do método, edite `CFG` em `www/model.js` (N, LAMBDA, K, PESO_FREQ, TETO, R, VIES).
- Para atualizar a base embutida, edite `www/data.js` (formato `[concurso, "AAAA-MM-DD", [15 dezenas]]`).
  Não é obrigatório: o app baixa os concursos que faltarem quando tiver internet.

## Se o build falhar

Abra a execução em *Actions*, clique no passo vermelho e copie as últimas linhas do log.

## Estrutura

```
www/            app (index.html, style.css, app.js, model.js, store.js, data.js)
assets/         ícone e tela de abertura (viram os ícones do Android no build)
keystore/       chave fixa de assinatura (app pessoal)
.github/workflows/build-apk.yml   receita que gera o APK
capacitor.config.json  package.json
```
