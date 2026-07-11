# Nexus AI 2.0 — Evolution Update

## Objetivo

Esta atualização expande o Nexus AI sem apagar ou substituir a experiência funcional da versão 1. Perfil, plano ativo, tarefas, XP, streak, histórico, sessões de foco, preferências e dados importados continuam preservados por uma migração local versionada.

## Fundação segura

- `storageVersion` passa de 1 para 2.
- Antes da primeira migração, o JSON original é salvo em `@nexus-ai/pre-migration-v1`.
- A migração adiciona apenas campos novos e mantém as seções antigas.
- Até cinco checkpoints locais podem ser mantidos.
- Dados persistidos são validados com Zod antes de serem usados ou salvos.
- Se uma seção nova estiver danificada, ela volta ao padrão sem apagar perfil, plano, XP ou histórico.
- `featureFlags` permite desligar Brain, Professor, operações, hábitos, widgets e outros módulos isoladamente.
- Ações de widget carregam IDs únicos e são reconciliadas apenas uma vez.

## Nexus Brain

Nova aba completa com conversas locais, pesquisa, renomeação, arquivamento, exclusão, retomada de chats antigos, resumo progressivo e memória compartilhada. O pacote enviado ao backend contém apenas contexto compacto: missão, rotina, plano, números de progresso, padrões e memórias ativadas. O banco completo nunca é anexado a cada mensagem.

Mensagens usam streaming quando o ambiente suporta `ReadableStream`. Cancelamento, regeneração e fallback local permanecem disponíveis. Respostas da IA nunca alteram dados diretamente. Mudanças devem virar propostas confirmáveis.

## Replanejamento inteligente

A proposta local considera energia, tempo restante, prioridade, duração e tarefas concluídas. A tela compara antes e depois. Tarefas concluídas permanecem no plano, e XP/histórico não são recalculados. Um checkpoint é criado antes da confirmação.

## Captura rápida

A captura por texto interpreta categoria, prioridade, duração, data e XP. A IA pode refinar o rascunho, mas a ficha sempre aparece editável antes de salvar. A arquitetura de voz está reservada, porém `RECORD_AUDIO` permanece bloqueada nesta versão.

## Revisão semanal

O relatório combina conclusão, XP, foco, streak, categorias, adiamentos e tempo da missão. Quando a OpenRouter falha, um relatório determinístico local é salvo. Dia e horário pertencem ao perfil.

## Command Center

Inclui presets Nexus Original, AMOLED, Minimalista, Produtividade, Gamer, Pixel Command, Focus First, Progress First, Compacto, Cinemático e Personalizado. Cards podem ser exibidos, ocultados, redimensionados e reordenados.

## Progressão

Atributos: Foco, Execução, Consistência e Disciplina. A intensidade de gamificação vai de Desativada a Boss Mode. Desafios e chefes são opcionais e não aplicam punições agressivas por falhas.

## Focus OS

Modos Pomodoro 25/5, Profundo 50/10, Fluxo livre, Sprint curto e Personalizado. Sessões guardam intenção, meta mensurável, tempo real de foco, pausas, interrupções, recuperação após fechar o app, reflexão e tarefa associada.

## Widget Studio Android

O widget passa a responder ao espaço fornecido pelo launcher, cobrindo de 1×1 a 5×2 dentro dos limites Android. Configurações podem ser associadas a instâncias por `appWidgetId`. Tarefas podem ser marcadas diretamente no widget. A alteração visual ocorre no receiver e uma fila idempotente reconcilia o XP com o app quando o processo React Native estiver disponível.

## Planejamento, hábitos e operações

- Planejamento semanal: sete dias, capacidade, sobrecarga e movimento acessível por botões.
- Hábitos: frequência, meta semanal, streak, pausa e histórico próprios.
- Operações: objetivo, prazo, fases, risco, XP especial e desafio final.

## Professor Orbit e mascotes

O mascote principal atual permanece intacto. Professor Orbit é um personagem secundário e opcional. O onboarding pergunta por especialização, variedade ou configuração posterior. Roadmaps combinam fundamentos, prática, exercícios, projeto, revisão e checkpoints de domínio.

## OpenRouter e segurança

`OPENROUTER_API_KEY` deve existir apenas no servidor ou Secret do Replit/Render. O APK recebe somente a URL pública do backend por `EXPO_PUBLIC_API_URL`. O backend aplica limite de payload, rate limit, idempotência, timeout, fallback de modelo, circuit breaker, validação de JSON e respostas `no-store`.

## Lançamento

1. Aplicar em branch de evolução.
2. Executar `npm ci`.
3. Executar `npm run verify:release`.
4. Criar build EAS `preview` e instalar o APK em um aparelho de teste.
5. Validar migração usando dados reais exportados da v1.
6. Somente depois promover para produção.
