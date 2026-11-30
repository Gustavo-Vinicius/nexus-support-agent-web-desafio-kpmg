import { StorageKey } from "@/enum/storage-key.enum";
import { ApiError } from "@/errors/api-error";
import { MockApiError, mockChat } from "@/lib/mockApi";
import type {
  ChatErrorResponse,
  ChatRequest,
  ChatSuccessResponse,
  ToolCall,
} from "@/lib/types";
import { postChatSend } from "@/services/chat/chat.send.service";
import type { ChatSendResponse } from "@/services/chat/types";

export function getApiBaseUrl(): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");

  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_API_URL não configurada.");
  }

  return baseUrl;
}

export function isMockEnabled() {
  return process.env.NEXT_PUBLIC_USE_MOCK === "true";
}

export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(StorageKey.ACCESS_TOKEN);
  } catch {
    return null;
  }
}

export function getStoredSessionId(): string | null {
  try {
    return sessionStorage.getItem(StorageKey.SESSION_ID);
  } catch {
    return null;
  }
}

export function getStoredUserId(): string | null {
  try {
    return sessionStorage.getItem(StorageKey.USER_ID);
  } catch {
    return null;
  }
}

export class ChatApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly error: string,
    message: string,
    public readonly correlationId?: string,
  ) {
    super(message);
    this.name = "ChatApiError";
  }
}

function mapToolCalls(
  data: ChatSendResponse,
): ToolCall[] {
  return data.toolCalls.map((tool) => ({
    name: tool.name,
    status:
      tool.name === "request_cancellation" && data.awaitingConfirmation
        ? ("pending" as const)
        : ("ok" as const),
  }));
}

function mapChatSendResponse(data: ChatSendResponse): ChatSuccessResponse {
  const pending = data.awaitingConfirmation
    ? {
        type: "confirm_cancellation" as const,
        orderId: data.awaitingConfirmation.orderId,
      }
    : undefined;

  return {
    reply: data.reply,
    threadId: data.threadId,
    correlationId: data.correlationId,
    citations: data.citations.map((citation) => ({
      source: citation.source,
      title: citation.title,
    })),
    toolCalls: mapToolCalls(data),
    pendingAction: pending,
    orders: data.orders,
  };
}

/**
 * Cliente unificado do chat.
 * Identidade via Bearer (cookie → proxy). O userId nunca vai no corpo.
 */
export async function postChat(
  body: ChatRequest,
  _token = getStoredToken(),
): Promise<ChatSuccessResponse> {
  if (isMockEnabled()) {
    try {
      return await mockChat(_token ?? "", body);
    } catch (error) {
      if (error instanceof MockApiError) {
        throw new ChatApiError(
          error.status,
          error.body.error,
          error.body.message,
          error.body.correlationId,
        );
      }
      throw new ChatApiError(
        0,
        "api_unavailable",
        "Não foi possível conectar à API. Confirme se o backend está rodando e tente novamente.",
      );
    }
  }

  const message =
    body.message ??
    (body.confirm === true ? "sim" : body.confirm === false ? "não" : "");

  if (!message.trim()) {
    throw new ChatApiError(
      400,
      "invalid_body",
      "Mensagem obrigatória para o chat.",
    );
  }

  try {
    const data = await postChatSend({
      sessionId: body.sessionId,
      message,
    });

    return mapChatSendResponse(data);
  } catch (error) {
    if (error instanceof ApiError) {
      const details = error.details as ChatErrorResponse | undefined;
      const isApiOffline =
        error.status === 502 ||
        /não foi possível conectar/i.test(error.message);

      throw new ChatApiError(
        error.status,
        details?.error ??
          (isApiOffline
            ? "api_unavailable"
            : error.status === 503
              ? "llm_unavailable"
              : "REQUEST_FAILED"),
        isApiOffline
          ? "Não foi possível conectar à API. Confirme se o backend está rodando e tente novamente."
          : error.message,
        details?.correlationId,
      );
    }

    throw new ChatApiError(
      0,
      "api_unavailable",
      "Não foi possível conectar à API. Confirme se o backend está rodando e tente novamente.",
    );
  }
}
