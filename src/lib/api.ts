import { StorageKey } from "@/enum/storage-key.enum";
import { ApiError } from "@/errors/api-error";
import { MockApiError, mockChat } from "@/lib/mockApi";
import type {
  ChatErrorResponse,
  ChatRequest,
  ChatSuccessResponse,
  Citation,
  Order,
  OrderStatus,
  ToolCall,
} from "@/lib/types";
import { postChatSend } from "@/services/chat/chat.send.service";
import type {
  ChatApiCitation,
  ChatApiOrder,
  ChatApiToolCall,
  ChatSendResponse,
} from "@/services/chat/types";
import { getOrderById } from "@/services/orders/order.get.service";
import type { ApiOrder } from "@/services/orders/types";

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

function mapApiOrder(order: ApiOrder | ChatApiOrder): Order {
  return {
    id: order.id,
    status: order.status as OrderStatus,
    estimatedDelivery: order.estimatedDelivery,
    total: order.total,
    canCancel: order.canCancel,
    customerId: order.customerId,
  };
}

function mapApiCitations(citations: ChatApiCitation[] | undefined): Citation[] {
  if (!Array.isArray(citations)) {
    return [];
  }

  return citations.map((citation) => ({
    source: citation.source,
    title: citation.title,
    section: citation.section,
  }));
}

function mapApiToolCalls(toolCalls: ChatApiToolCall[] | undefined): ToolCall[] {
  if (!Array.isArray(toolCalls)) {
    return [];
  }

  return toolCalls.map((tool) => ({
    name: tool.name,
    latencyMs: tool.latencyMs,
    status: tool.status ?? "ok",
  }));
}

/**
 * TODO: remover quando a API sempre devolver `orders` estruturados.
 * Fallback temporário: só ids de exatamente 5 dígitos (formato dos pedidos).
 */
function extractOrderIds(text: string): string[] {
  const matches = text.matchAll(/\b(\d{5})\b/g);
  return [...new Set([...matches].map((match) => match[1]))];
}

async function maybeLoadOrders(orderIds: string[]) {
  if (orderIds.length === 0) {
    return [] as Order[];
  }

  const results = await Promise.all(
    orderIds.map(async (orderId) => {
      try {
        return mapApiOrder(await getOrderById(orderId));
      } catch {
        return null;
      }
    }),
  );

  return results.filter((order): order is Order => order != null);
}

async function resolveOrders(data: ChatSendResponse): Promise<Order[]> {
  if (Array.isArray(data.orders)) {
    return data.orders.map(mapApiOrder);
  }

  // TODO: remover fallback extractOrderIds quando a API sempre devolver orders.
  const orderIds = [
    ...(data.awaitingConfirmation?.orderId
      ? [data.awaitingConfirmation.orderId]
      : []),
    ...extractOrderIds(data.reply),
  ];

  return maybeLoadOrders([...new Set(orderIds)]);
}

function mapChatSendResponse(
  data: ChatSendResponse,
  orders: Order[],
): ChatSuccessResponse {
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
    citations: mapApiCitations(data.citations),
    toolCalls: mapApiToolCalls(data.toolCalls),
    pendingAction: pending,
    orders,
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
        "NETWORK_ERROR",
        "Falha de rede ao contatar o serviço.",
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

    const orders = await resolveOrders(data);
    return mapChatSendResponse(data, orders);
  } catch (error) {
    if (error instanceof ApiError) {
      const details = error.details as ChatErrorResponse | undefined;
      throw new ChatApiError(
        error.status,
        details?.error ??
          (error.status === 503 ? "llm_unavailable" : "REQUEST_FAILED"),
        error.message,
        details?.correlationId,
      );
    }

    throw new ChatApiError(
      0,
      "NETWORK_ERROR",
      "Falha de rede ao contatar o serviço.",
    );
  }
}
