import { AppIcon } from "@/components/AppIcon";
import { Button } from "@/components/Button";
import { AssistantMarkdown } from "@/components/chat/AssistantMarkdown";
import { Chip } from "@/components/chat/Chip";
import { ConfirmationCard } from "@/components/chat/ConfirmationCard";
import { OrderCards } from "@/components/chat/OrderCard";
import type { ChatMessage, ToolCall } from "@/lib/types";
import { cn } from "@/lib/utils";

type AssistantMessageProps = {
  message: ChatMessage;
  isError?: boolean;
  onConfirm?: (value: boolean) => void;
  onRetry?: () => void;
  confirming?: boolean;
};

function ToolCallChip({ tool }: { tool: ToolCall }) {
  if (tool.status === "pending") {
    return <Chip variant="warning">aguardando confirmação</Chip>;
  }

  if (tool.status === "error") {
    return <Chip variant="danger">{tool.name} · erro</Chip>;
  }

  return <Chip variant="tool">{tool.name}</Chip>;
}

function resolveErrorPresentation(message: ChatMessage) {
  const code = message.errorCode?.toLowerCase() ?? "";
  const isApiOffline =
    code === "api_unavailable" ||
    code === "network_error" ||
    /não foi possível conectar|api offline|backend/i.test(message.content);

  if (isApiOffline) {
    return {
      title: "API indisponível",
      description:
        "Não foi possível conectar ao servidor. Verifique se a API está rodando e tente novamente.",
      chip: "API offline",
    };
  }

  if (code === "llm_unavailable") {
    return {
      title: "Modelo indisponível",
      description:
        message.content ||
        "O modelo de linguagem está temporariamente fora do ar. Tente novamente em instantes.",
      chip: "Modelo offline",
    };
  }

  return {
    title: "Não foi possível concluir",
    description: message.content,
    chip: message.errorCode ?? null,
  };
}

export function AssistantMessage({
  message,
  isError,
  onConfirm,
  onRetry,
  confirming,
}: AssistantMessageProps) {
  const orders = message.orders ?? [];
  const errorPresentation = isError
    ? resolveErrorPresentation(message)
    : null;

  return (
    <div className="flex items-start gap-3">
      <AppIcon size={32} variant="primary" />
      <div className="min-w-0 max-w-[620px] flex-1 space-y-2">
        <div
          className={cn(
            "rounded-lg rounded-tl-sm border px-4 py-3.5 text-sm leading-[150%] text-text",
            isError
              ? "border-danger bg-danger-soft"
              : "border-border bg-surface",
          )}
        >
          {isError && errorPresentation ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <p className="font-semibold text-danger">
                  {errorPresentation.title}
                </p>
                <p className="whitespace-pre-wrap text-sm leading-[150%] text-text">
                  {errorPresentation.description}
                </p>
              </div>

              {onRetry ? (
                <Button
                  variant="secondary"
                  className="w-auto"
                  onClick={onRetry}
                >
                  Tentar novamente
                </Button>
              ) : null}
            </div>
          ) : (
            <AssistantMarkdown content={message.content} />
          )}

          {!isError ? <OrderCards orders={orders} /> : null}

          {!isError && message.pendingAction ? (
            <ConfirmationCard
              action={message.pendingAction}
              resolved={message.confirmationResolved}
              disabled={confirming}
              onConfirm={() => onConfirm?.(true)}
              onKeep={() => onConfirm?.(false)}
            />
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {isError && errorPresentation?.chip ? (
            <Chip variant="danger">{errorPresentation.chip}</Chip>
          ) : null}
          {isError && message.correlationId ? (
            <Chip variant="tool">{message.correlationId}</Chip>
          ) : null}
          {message.citations?.map((citation) => (
            <Chip
              key={`${citation.source}-${citation.title ?? "source"}`}
              variant="citation"
            >
              {citation.title
                ? `${citation.source} § ${citation.title}`
                : citation.source}
            </Chip>
          ))}
          {message.toolCalls?.map((tool) => (
            <ToolCallChip
              key={`${tool.name}-${tool.status}`}
              tool={tool}
            />
          ))}
          {message.toolCalls?.some(
            (tool) =>
              tool.name === "confirm_cancellation" && tool.status === "ok",
          ) ? (
            <Chip variant="success">Cancelamento confirmado</Chip>
          ) : null}
        </div>
      </div>
    </div>
  );
}
