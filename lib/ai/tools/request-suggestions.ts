import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { Session } from "next-auth";
import { z } from "zod";
import { getDocumentById, saveSuggestions } from "@/lib/db/queries";
import type { Suggestion } from "@/lib/db/schema";
import type { DataStreamWriter } from "@/lib/ai/stream";
import { generateUUID } from "@/lib/utils";

type RequestSuggestionsProps = {
  session: Session;
  dataStream: DataStreamWriter;
};

export const requestSuggestions = ({
  session,
  dataStream,
}: RequestSuggestionsProps) =>
  new DynamicStructuredTool({
    name: "requestSuggestions",
    description:
      "Request writing suggestions for an existing document artifact. Only use this when the user explicitly asks to improve or get suggestions for a document they have already created. Never use for general questions.",
    schema: z.object({
      documentId: z
        .string()
        .describe(
          "The UUID of an existing document artifact that was previously created with createDocument"
        ),
    }),
    func: async ({ documentId }) => {
      const document = await getDocumentById({ id: documentId });

      if (!document || !document.content) {
        return JSON.stringify({ error: "Document not found" });
      }

      const model = new ChatGoogleGenerativeAI({
        model: "gemini-2.0-flash",
        apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY!,
      });

      const suggestionSchema = z.object({
        suggestions: z.array(z.object({
          originalSentence: z.string(),
          suggestedSentence: z.string(),
          description: z.string(),
        })),
      });

      const structuredModel = model.withStructuredOutput(suggestionSchema);

      const result = await structuredModel.invoke([
        new SystemMessage("You are a writing assistant. Given a piece of writing, offer up to 5 suggestions to improve it. Each suggestion should contain full sentences."),
        new HumanMessage(document.content),
      ]);

      const suggestions: Omit<
        Suggestion,
        "userId" | "createdAt" | "documentCreatedAt"
      >[] = [];

      for (const s of result.suggestions) {
        if (!s.originalSentence || !s.suggestedSentence || !s.description) continue;

        const suggestion = {
          originalText: s.originalSentence,
          suggestedText: s.suggestedSentence,
          description: s.description,
          id: generateUUID(),
          documentId,
          isResolved: false,
        };

        dataStream.write({
          type: "data-suggestion",
          data: suggestion as Suggestion,
          transient: true,
        });

        suggestions.push(suggestion);
      }

      if (session.user?.id) {
        const userId = session.user.id;

        await saveSuggestions({
          suggestions: suggestions.map((suggestion) => ({
            ...suggestion,
            userId,
            createdAt: new Date(),
            documentCreatedAt: document.createdAt,
          })),
        });
      }

      return JSON.stringify({
        id: documentId,
        title: document.title,
        kind: document.kind,
        message: "Suggestions have been added to the document",
      });
    },
  });
