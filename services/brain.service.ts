/**
 * Client-side Brain service.
 * Calls the secure /api/brain endpoint — API key never touches the client.
 * Provides a meaningful local fallback for offline/unavailable scenarios.
 */

import { sanitizeText } from "@/utils/text";

export type BrainServiceMessage = {
  role: "user" | "assistant";
  content: string;
};

export type BrainServiceResult = {
  reply: string;
  error?: string;
};

function apiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
  return configured ? `${configured}/api/brain` : "/api/brain";
}

/**
 * Local fallback: produces context-aware guidance from the user's last message
 * when the network or AI is unavailable, using keyword matching and canned responses.
 */
export function localBrainReply(userMessage: string): string {
  const lower = userMessage.toLowerCase();

  if (lower.match(/\b(missão|objetivo|meta|progresso|como.*indo)\b/)) {
    return "No momento estou sem conexão para analisar seu progresso em detalhes. Verifique a aba Progresso para ver suas métricas de hoje, sequência e XP acumulado.";
  }
  if (lower.match(/\b(hoje|tarefa|plano|prioridade)\b/)) {
    return "Estou offline agora. Olhe a aba Hoje para ver as tarefas planejadas. A dica geral: comece pela tarefa de prioridade alta e mantenha o foco em uma coisa de cada vez.";
  }
  if (lower.match(/\b(foco|concentr|distrac|sessão)\b/)) {
    return "Para aumentar o foco: use a aba Foco para iniciar um Pomodoro de 25 minutos. Feche notificações, defina uma intenção clara e trabalhe sem interrupções até o timer tocar.";
  }
  if (lower.match(/\b(motivação|cansado|difícil|não.*consegui|bloqueio)\b/)) {
    return "Momentos difíceis fazem parte. A estratégia mais eficaz: reduza a tarefa ao menor passo possível e só execute esse passo. O movimento cria motivação, não o contrário.";
  }
  if (lower.match(/\b(sequência|streak|consistên|habito)\b/)) {
    return "Para manter a consistência: defina um horário fixo para abrir o app e revisar o plano. Sequências se constroem com presença diária, não perfeição.";
  }
  if (lower.match(/\b(semana|revisão|próxim)\b/)) {
    return "Estou sem conexão para gerar sua revisão semanal agora. Na aba Nexus → Revisão, você pode gerar quando estiver online. Reflita: o que funcionou essa semana? O que você faria diferente?";
  }

  return "Estou sem conexão no momento. Quando você estiver online, posso analisar seu contexto completo e responder com precisão. Por agora, confira as abas Hoje e Progresso para orientação.";
}

export async function sendBrainMessage(
  messages: BrainServiceMessage[],
  contextSnapshot: string,
  clientId: string,
  signal?: AbortSignal,
): Promise<BrainServiceResult> {
  const lastUserMessage = messages.filter((m) => m.role === "user").at(-1)?.content ?? "";

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      reply: localBrainReply(lastUserMessage),
      error: "offline",
    };
  }

  try {
    const response = await fetch(apiUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Nexus-Client-Id": clientId,
        "X-Nexus-Request-Id": `brain-${Date.now()}`,
      },
      body: JSON.stringify({
        messages: messages.slice(-10).map((m) => ({
          role: m.role,
          content: sanitizeText(m.content, 4000),
        })),
        contextSnapshot: sanitizeText(contextSnapshot, 2000),
        clientId,
        requestId: `brain-${Date.now()}`,
      }),
      signal,
    });

    const data = await response.json() as { reply?: string; error?: { code: string; message: string } };

    if (!response.ok || data.error) {
      const code = data.error?.code;
      if (code === "rate_limit") {
        return { reply: "Calma aí! Você está enviando mensagens muito rápido. Aguarde alguns instantes.", error: "rate_limit" };
      }
      if (code === "missing_key") {
        return { reply: "A inteligência do Nexus ainda não está configurada. Tentando resposta local...\n\n" + localBrainReply(lastUserMessage), error: "missing_key" };
      }
      // Any other backend error → local fallback
      return { reply: localBrainReply(lastUserMessage), error: "backend_error" };
    }

    return { reply: data.reply ?? "" };
  } catch (error) {
    if (signal?.aborted) return { reply: "", error: "cancelled" };
    // Network error → local fallback
    return {
      reply: localBrainReply(lastUserMessage),
      error: "network_error",
    };
  }
}
