# Aplicação no Replit e build Android

## Antes de aplicar

O GitHub é a fonte oficial. Crie uma branch/checkpoint da versão 1 e exporte um backup JSON pelo próprio Nexus. Não coloque `OPENROUTER_API_KEY` em `.env` usado pelo app cliente nem em variável `EXPO_PUBLIC_*`.

## Backend

No serviço que publica as rotas Expo/Render/Replit, configure:

- `OPENROUTER_API_KEY`: segredo privado do servidor.
- `EXPO_PUBLIC_API_URL`: apenas durante o build do cliente, apontando para a URL pública do backend, sem `/api` no final.

A rota nova é `/api/nexus`; a rota antiga `/api/generate-plan` continua preservada.

## Verificação

Execute as verificações de TypeScript, lint, testes, scanner de segredos, export web e release check antes de qualquer APK.

## Preview

O perfil `preview` do `eas.json` gera APK interno. No GitHub Actions, adicione `EXPO_TOKEN` em Secrets e execute o workflow `EAS Preview APK`. O workflow também pode ser ativado ao adicionar a label `build-preview` em um pull request.

## Novo código nativo

Como o Widget Studio altera Kotlin e recursos Android, uma atualização OTA não é suficiente. Rode prebuild limpo e gere um novo APK/AAB. Não reutilize um APK da versão 1 esperando que os novos tamanhos e receivers apareçam.

## Rollback

Se a v2 falhar ao abrir dados antigos, use a ação de restauração pré-migração na Central Nexus ou reinstale a v1 e importe o backup exportado. Nunca tente corrigir o JSON manualmente no aparelho.
