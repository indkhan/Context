import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { z } from "zod";
import { codePrompt, updateDocumentPrompt } from "@/lib/ai/prompts";
import { getArtifactModel } from "@/lib/ai/providers";
import { createDocumentHandler } from "@/lib/artifacts/server";

const codeSchema = z.object({ code: z.string() });

export const codeDocumentHandler = createDocumentHandler<"code">({
  kind: "code",
  onCreateDocument: async ({ title, dataStream }) => {
    const model = getArtifactModel();
    const structuredModel = model.withStructuredOutput(codeSchema);

    const result = await structuredModel.invoke([
      new SystemMessage(codePrompt),
      new HumanMessage(title),
    ]);

    if (result.code) {
      dataStream.write({
        type: "data-codeDelta",
        data: result.code,
        transient: true,
      });
    }

    return result.code ?? "";
  },
  onUpdateDocument: async ({ document, description, dataStream }) => {
    const model = getArtifactModel();
    const structuredModel = model.withStructuredOutput(codeSchema);

    const result = await structuredModel.invoke([
      new SystemMessage(updateDocumentPrompt(document.content, "code")),
      new HumanMessage(description),
    ]);

    if (result.code) {
      dataStream.write({
        type: "data-codeDelta",
        data: result.code,
        transient: true,
      });
    }

    return result.code ?? "";
  },
});
