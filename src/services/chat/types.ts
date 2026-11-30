import type { Order } from "@/lib/types";

export type ChatSendRequest = {
  sessionId: string;
  message: string;
};

export type ChatAwaitingConfirmation = {
  orderId: string;
  prompt: string;
};

/** Resposta real de POST /chat (Nexus Support Agent API). */
export type ChatSendResponse = {
  reply: string;
  threadId: string;
  orders: Order[];
  citations: { source: string; title?: string }[];
  toolCalls: { name: string; args?: Record<string, unknown> }[];
  awaitingConfirmation?: ChatAwaitingConfirmation;
  correlationId?: string;
};

export type ChatApiErrorBody = {
  error: string;
  message?: string;
  correlationId?: string;
  details?: unknown;
};
