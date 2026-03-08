import type {
  User as UserType,
  Chat as ChatType,
  Message as MessageType,
  Vote as VoteType,
  Document as DocumentType,
  Suggestion as SuggestionType,
  Stream as StreamType,
} from "@prisma/client";

export type User = UserType;
export type Chat = ChatType;
export type DBMessage = MessageType;
export type Vote = VoteType;
export type Document = DocumentType;
export type Suggestion = SuggestionType;
export type Stream = StreamType;

// Deprecated types mapping (approximated or mapped to new types if structure matches)
// If deprecated types were different, we might need to define them or alias them.
// Looking at original schema, MessageDeprecated was "Message" table (v1).
// We only mapped "Message_v2" to "Message" in Prisma.
// If code uses MessageDeprecated, it might break.
// Let's assume we can alias it to DBMessage or similar for now, or define a compatible interface if used.
// Original MessageDeprecated: { id, chatId, role, content: json, createdAt }
// DBMessage: { id, chatId, role, parts: json, attachments: json, createdAt }
// They are different (content vs parts).
// I'll check usage of MessageDeprecated.
// queries.ts used messageDeprecated table? No, it used `message` (v2) and `vote` (v2).
// `messageDeprecated` was defined in schema but maybe not used in queries.ts?
// Let's check queries.ts content again.
// queries.ts imports: `message, vote` (v2). It does NOT import `messageDeprecated` or `voteDeprecated`.
// So I don't need to export them for queries.ts.
// But other files might use the types?
// grep "MessageDeprecated"
