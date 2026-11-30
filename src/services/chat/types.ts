export type ChatSendRequest = {
  sessionId: string;
  message: string;
};

export type ChatAwaitingConfirmation = {
  orderId: string;
  prompt: string;
};

export type ChatApiCitation = {
  source: string;
  title?: string;
  section?: string;
};

export type ChatApiToolCall = {
  name: string;
  args?: Record<string, unknown>;
  latencyMs?: number;
  status?: "ok" | "error" | "pending";
};

export type ChatApiOrder = {
  id: string;
  customerId?: string;
  status: string;
  estimatedDelivery: string;
  total: number;
  canCancel: boolean;
};

/** Resposta real de POST /chat (Nexus Support Agent API). */
export type ChatSendResponse = {
  reply: string;
  threadId: string;
  correlationId?: string;
  orders?: ChatApiOrder[];
  citations?: ChatApiCitation[];
  toolCalls?: ChatApiToolCall[];
  awaitingConfirmation?: ChatAwaitingConfirmation;
};

export type ChatApiErrorBody = {
  error: string;
  message?: string;
  correlationId?: string;
  details?: unknown;
};
