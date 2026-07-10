# Publicação completa

Este é o caminho recomendado para alguém trabalhando pelo celular e Replit.

## 0. Colocar a entrega no Replit

1. Baixe `Nexus-AI.zip` no celular.
2. Crie um App Node.js vazio no Replit.
3. No painel de arquivos, envie `Nexus-AI.zip`.
4. No Shell da raiz, execute:

```bash
unzip Nexus-AI.zip -d .
npm install
npm run web
```

5. Se o Replit perguntar se deve substituir `.replit`, confirme.
6. Quando a tela do Nexus abrir, pare o preview e continue a configuração abaixo.

## 1. Criar o GitHub

1. No GitHub, crie um repositório público chamado `nexus-ai`.
2. Não marque README, `.gitignore` ou licença; o projeto já possui os três.
3. No Shell do Replit, conecte o repositório seguindo a URL mostrada pelo GitHub:

```bash
git init
git branch -M main
git add .
git commit -m "feat: launch Nexus AI Personal Mission OS"
git remote add origin URL_DO_SEU_REPOSITORIO
git push -u origin main
```

Se o Git pedir sua identidade antes do commit, configure seu nome e o e-mail `noreply` mostrado em **GitHub → Settings → Emails**:

```bash
git config user.name "Gustavo Araújo"
git config user.email "SEU_EMAIL_NOREPLY_DO_GITHUB"
```

Confira no GitHub se `.env`, chaves, `credentials.json`, `android/` e `ios/` não foram enviados.

## 2. Configurar a OpenRouter no Replit

1. Abra **Tools → Secrets**.
2. Nome: `OPENROUTER_API_KEY`.
3. Valor: sua chave.
4. Nunca use prefixo `EXPO_PUBLIC_`.
5. Reinicie o preview.

O app usa primeiro DeepSeek V4 Flash gratuito, depois o roteador gratuito e finalmente o plano local.

## 3. Publicar a web no Replit

A configuração de deployment já contém:

- Build: `npm ci && npm run export:web`
- Run: `npx expo serve --port 8080`

Crie um Deployment, mantenha o Secret no ambiente de produção e copie a URL HTTPS final. Essa URL servirá web e `/api/*` na mesma origem.

Também é possível usar EAS Hosting:

```bash
npx eas-cli@latest login
npx eas-cli@latest init
npm run export:web
npx eas-cli@latest deploy
```

Adicione `OPENROUTER_API_KEY` como variável sensível do ambiente do host, não do build cliente.

## 4. Criar conta e projeto Expo

1. Crie uma conta gratuita em `expo.dev`.
2. No Shell: `npx eas-cli@latest login`.
3. Execute `npx eas-cli@latest init`.
4. O comando adicionará o `projectId` correto ao `app.json`.
5. Não compartilhe sua senha ou código 2FA.

## 5. Ligar o APK ao backend

O navegador usa `/api` na mesma origem. O APK precisa conhecer a URL pública.

Antes do build, configure no ambiente EAS:

```text
EXPO_PUBLIC_API_URL=https://SEU-DOMINIO-HTTPS
```

Essa variável não é segredo; ela contém apenas o endereço do servidor. Nunca coloque a chave nela.

## 6. Gerar APK pessoal

```bash
npx eas-cli@latest build --platform android --profile preview
```

Instale pelo link do EAS e siga [ANDROID_WIDGET.md](ANDROID_WIDGET.md).

## 7. Publicar no portfólio

Use:

- URL do site público.
- URL do GitHub.
- Três capturas: onboarding, Hoje e widget no A16.
- Uma gravação curta concluindo tarefa e mostrando o widget atualizar.
- Descrição: “Personal Mission OS local-first com React Native, Expo Router, IA estruturada, fallback offline e widget Android nativo”.

## 8. Preparar a Play Store futuramente

Como o autor ainda não tem 18 anos, a conta Play Console precisa pertencer e ser verificada por um responsável adulto. O pacote definitivo já é `com.gustavoaraujo.nexusai`.

1. O responsável cria a Play Console e paga a taxa única do Google.
2. Crie o aplicativo Nexus AI.
3. Hospede a rota pública `/privacy` e informe essa URL.
4. Preencha público-alvo, segurança de dados e classificação indicativa com informações verdadeiras.
5. Gere o AAB:

```bash
npx eas-cli@latest build --platform android --profile production
```

6. Faça o primeiro upload manual na Play Console.
7. Reúna pelo menos 12 testadores no teste fechado durante 14 dias contínuos, conforme a exigência atual para contas pessoais novas.
8. Corrija feedback, solicite acesso à produção e publique gradualmente.

## Atualizações

- Mudanças somente em JavaScript podem usar EAS Update depois que ele for configurado.
- Mudanças em widget, notificações, Manifest ou módulo Kotlin exigem um novo APK/AAB.
