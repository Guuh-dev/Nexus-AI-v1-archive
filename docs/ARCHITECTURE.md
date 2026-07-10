# Arquitetura do Nexus AI

## Visão geral

```mermaid
flowchart TD
  UI[Expo Router UI] --> Store[NexusProvider]
  Store --> Repo[Local Repository]
  Repo --> Storage[AsyncStorage / Web storage]
  Store --> Client[Planning service]
  Client --> API[Expo API Route]
  API --> Router[OpenRouter SDK]
  Router --> Zod[JSON + Zod]
  Zod --> Store
  Store --> Bridge[WidgetDataService]
  Bridge --> Native[Android RemoteViews]
```

## Limites de confiança

1. A interface e o armazenamento são ambientes não confiáveis: todo JSON carregado é validado.
2. O endpoint aceita somente perfil e contexto dentro dos limites do schema.
3. A resposta da IA nunca vira código ou estilo; ela passa por extração JSON, parse, Zod, normalização e hidratação.
4. O módulo do widget recebe apenas um payload compacto, sem chave ou perfil completo.

## Planejamento

O cliente tenta uma única operação com timeout. O servidor usa `deepseek/deepseek-v4-flash:free`, depois `openrouter/free`. A resposta é acumulada por streaming e lida somente no servidor. Se o JSON falhar, há uma reparação remota. Se ainda falhar, um gerador local determinístico cria a missão.

## Estado local

`NexusRepository` isola a interface da implementação AsyncStorage. A UI não depende do provedor concreto; uma sincronização futura pode implementar a mesma interface.

As mutações de tarefa são atômicas. O XP deriva da transição anterior → próxima, impedindo concessões repetidas. O estado em memória é atualizado antes da persistência para que toques rápidos usem a versão mais nova.

## Datas e streak

Datas são chaves locais `YYYY-MM-DD` no fuso do perfil. O rollover arquiva uma data uma única vez, preserva hábitos, carrega até duas pendências prioritárias e cria o próximo plano. Dias sem histórico não destroem automaticamente o streak; um dia arquivado sem atingir a meta encerra a sequência.

## Web e código nativo

Componentes visuais usam somente primitives React Native. Nenhum array de estilo é encaminhado a elemento DOM. O widget vive em `modules/nexus-widget` e só é carregado no Android; o módulo web é um no-op.
