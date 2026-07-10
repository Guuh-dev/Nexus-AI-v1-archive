<div align="center">
  <img src="assets/banner.svg" alt="Nexus AI — Personal Mission OS" width="100%" />

  <p><strong>Uma central pessoal de execução que transforma metas de longo prazo na missão certa para hoje.</strong></p>

  <p>
    <img alt="Expo 57" src="https://img.shields.io/badge/Expo-57-000020?style=flat-square&logo=expo" />
    <img alt="React Native" src="https://img.shields.io/badge/React_Native-0.86-20232A?style=flat-square&logo=react" />
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript" />
    <img alt="Android + Web" src="https://img.shields.io/badge/Android_+_Web-ready-8B5CF6?style=flat-square" />
    <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-4ADE80?style=flat-square" />
  </p>
</div>

## Por que existe

Listas de tarefas registram o que você já decidiu. O Nexus ajuda a decidir o que realmente merece o dia: cruza meta, motivo, rotina, energia, prioridades, tempo disponível e progresso anterior para criar uma missão diária executável.

## O que já funciona

- Onboarding adaptativo em quatro etapas, totalmente em português brasileiro.
- Planejamento via OpenRouter com streaming, JSON Schema, Zod e reparação automática.
- DeepSeek V4 Flash gratuito, fallback dinâmico `openrouter/free` e plano local determinístico.
- Funcionamento offline sem login.
- Dashboard Hoje com missão principal, tarefas, XP e ações rápidas.
- XP idempotente: marcar concede uma vez; desmarcar remove uma vez.
- Streak por missão principal ou pelo menos 70% das tarefas.
- Rollover diário sem duplicar plano, hábitos ou pendências.
- Modo foco com relógio real, pausa, retomada e conclusão opcional da tarefa.
- Progresso semanal, níveis, categorias, conquistas e missões recentes.
- Quatro temas, cor personalizada, acessibilidade e movimento reduzido.
- Backup JSON, recuperação seletiva de dados corrompidos e migrações versionadas.
- Lembretes Android opcionais sem quebrar o web.
- Widget Android 4×2 real com missão, três tarefas, progresso, streak e deep link.
- Error Boundary global e por rota, sem apagar perfil ou histórico.

## Segurança

`OPENROUTER_API_KEY` existe apenas no servidor. O cliente nunca instancia a OpenRouter, nunca recebe a chave e nunca a grava em AsyncStorage, localStorage ou no bundle. A rota aplica validação estrita, limite de payload, timeout, idempotência, limitação por instalação/IP, teto diário, mensagens seguras e respostas `no-store`.

## Começar localmente

```bash
npm install
cp .env.example .env
# adicione OPENROUTER_API_KEY no .env ou nos Secrets do Replit
npm run web
```

Sem chave, o app abre normalmente e cria planos locais.

## Verificação

```bash
npm run typecheck
npm run lint
npm test
npm run security:secrets
npm run export:web
```

## Estrutura

```text
app/          rotas Expo, tabs e endpoints server-side
components/   UI, limites de erro, mascote e cards
features/     regras puras de tarefas, planejamento e progresso
modules/      bridge e AppWidgetProvider Android
providers/    estado local-first e operações atômicas
schemas/      contratos Zod para IA, perfil e armazenamento
services/     OpenRouter, storage, widget, backup e notificações
tests/        regressões de domínio, API, timeout e web styles
docs/         arquitetura, widget, deploy e publicação
```

## Documentação

- [Arquitetura](docs/ARCHITECTURE.md)
- [Widget Android](docs/ANDROID_WIDGET.md)
- [Deploy completo](docs/DEPLOYMENT.md)
- [Testes](docs/TESTING.md)
- [Segurança](SECURITY.md)
- [Privacidade](PRIVACY.md)

## Autor

Criado por **Gustavo Araújo** como aplicativo pessoal, projeto de portfólio e base para um produto público.

Licenciado sob a [MIT License](LICENSE).
