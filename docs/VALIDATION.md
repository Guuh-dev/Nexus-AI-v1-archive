# Validação realizada neste pacote

## Passou

- Parser sintático de todos os arquivos TypeScript/TSX do overlay.
- Parse de todos os recursos XML Android adicionados.
- `scripts/release-check.mjs` com presença dos arquivos críticos e scanner de padrões de segredo.
- Teste isolado de captura rápida: categoria, duração e data.
- Teste isolado de replanejamento: preservação de tarefa concluída, pendência sem decisão e XP.
- Teste isolado de ação idempotente: repetir o mesmo token não duplica XP.

## Precisa ser executado no repositório completo

- `npm ci` usando o `package-lock.json` oficial atualizado.
- TypeScript completo com tipos reais de Expo, React Native e Zod.
- ESLint completo.
- Todos os testes Vitest da base e os novos testes.
- `expo export --platform web`.
- `expo prebuild --platform android --clean`.
- Compilação Kotlin/Gradle e teste do widget em launcher Android real.
- Build EAS Preview e instalação do APK em aparelho de teste.

## Limites deliberados

- Captura por voz não foi implementada, conforme decisão do produto. A permissão de microfone continua bloqueada.
- Os presets de sons ambientes e suas configurações estão preparados no Focus OS, mas arquivos de áudio e reprodução nativa não foram incluídos para evitar dependência pesada sem teste em aparelho.
- Este pacote não contém a chave OpenRouter.
