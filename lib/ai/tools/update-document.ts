import { DynamicStructuredTool } from "@langchain/core/tools";
import type { Session } from "next-auth";
import { z } from "zod";
import { documentHandlersByArtifactKind } from "@/lib/artifacts/server";
import { getDocumentById } from "@/lib/db/queries";
import type { DataStreamWriter } from "@/lib/ai/stream";

type UpdateDocumentProps = {
  session: Session;
  dataStream: DataStreamWriter;
};

export const updateDocument = ({ session, dataStream }: UpdateDocumentProps) =>
  new DynamicStructuredTool({
    name: "updateDocument",
    description: "Update a document with the given description.",
    schema: z.object({
      id: z.string().describe("The ID of the document to update"),
      description: z
        .string()
        .describe("The description of changes that need to be made"),
    }),
    func: async ({ id, description }) => {
      const document = await getDocumentById({ id });

      if (!document) {
        return JSON.stringify({ error: "Document not found" });
      }

      dataStream.write({
        type: "data-clear",
        data: null,
        transient: true,
      });

      const documentHandler = documentHandlersByArtifactKind.find(
        (documentHandlerByArtifactKind) =>
          documentHandlerByArtifactKind.kind === document.kind
      );

      if (!documentHandler) {
        throw new Error(`No document handler found for kind: ${document.kind}`);
      }

      await documentHandler.onUpdateDocument({
        document,
        description,
        dataStream,
        session,
      });

      dataStream.write({ type: "data-finish", data: null, transient: true });

      return JSON.stringify({
        id,
        title: document.title,
        kind: document.kind,
        content: "The document has been updated successfully.",
      });
    },
  });
