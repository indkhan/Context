import { z } from "zod";
import type { ArtifactKind } from "@/components/artifact";
import type { Suggestion } from "./db/schema";

export type DataPart = { type: `data-${string}`; data: any; transient?: boolean };

export const messageMetadataSchema = z.object({
  createdAt: z.string(),
});
export type MessageMetadata = z.infer<typeof messageMetadataSchema>;

export type TextPart = { type: "text"; text: string };
export type ReasoningPart = { type: "reasoning"; text: string; state?: string };
export type FilePart = { type: "file"; mimeType?: string; data?: string; url?: string; name?: string; mediaType?: string; [key: string]: any };
export type ToolInvocationPart = {
  type: "tool-invocation";
  toolCallId: string;
  toolName: string;
  args: Record<string, any>;
  state: "call" | "result" | "partial-call" | "approval-requested" | "approval-responded" | "output-denied" | "input-streaming" | "input-available" | "output-available" | "output-error";
  result?: any;
  input?: any;
  output?: any;
  errorText?: string;
  approval?: { approved: boolean };
};

export type TextDeltaPart = { type: "data-textDelta"; data: string };
export type CodeDeltaPart = { type: "data-codeDelta"; data: string };
export type SheetDeltaPart = { type: "data-sheetDelta"; data: string };
export type SuggestionPart = { type: "data-suggestion"; data: Suggestion };
export type IdPart = { type: "data-id"; data: string };
export type TitlePart = { type: "data-title"; data: string };
export type KindPart = { type: "data-kind"; data: ArtifactKind };
export type ClearPart = { type: "data-clear"; data: null };
export type FinishPart = { type: "data-finish"; data: null };
export type ChatTitlePart = { type: "data-chat-title"; data: string };
export type AppendMessagePart = { type: "data-appendMessage"; data: string };
export type ImageDeltaPart = { type: "data-imageDelta"; data: string };

// Tool result parts for specific tools (for backward compat with message.tsx checks)
export type ToolResultPart = { type: `tool-${string}`; [key: string]: any };

export type MessagePart =
  | TextPart
  | ReasoningPart
  | FilePart
  | ToolInvocationPart
  | TextDeltaPart
  | CodeDeltaPart
  | SheetDeltaPart
  | SuggestionPart
  | IdPart
  | TitlePart
  | KindPart
  | ClearPart
  | FinishPart
  | ChatTitlePart
  | AppendMessagePart
  | ImageDeltaPart
  | ToolResultPart;

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  parts: MessagePart[];
  metadata?: MessageMetadata;
};

export type ChatStatus = "idle" | "submitted" | "streaming" | "error";

export type UseChatReturn = {
  messages: ChatMessage[];
  setMessages: (msgs: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => void;
  sendMessage: (msg: { role: "user"; parts: MessagePart[]; id?: string }) => void;
  status: ChatStatus;
  stop: () => void;
  regenerate: () => void;
  resumeStream: () => void;
  addToolApprovalResponse: (opts: { toolCallId?: string; id?: string; approved: boolean; reason?: string }) => void;
  input?: string;
};

export type Attachment = {
  name: string;
  url: string;
  contentType: string;
};

export type CustomUIDataTypes = {
  textDelta: string;
  imageDelta: string;
  sheetDelta: string;
  codeDelta: string;
  suggestion: Suggestion;
  appendMessage: string;
  id: string;
  title: string;
  kind: ArtifactKind;
  clear: null;
  finish: null;
  "chat-title": string;
};
