import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { z } from "zod";
import { sheetPrompt, updateDocumentPrompt } from "@/lib/ai/prompts";
import { getArtifactModel } from "@/lib/ai/providers";
import { createDocumentHandler } from "@/lib/artifacts/server";

const sheetSchema = z.object({ csv: z.string().describe("CSV data") });

export const sheetDocumentHandler = createDocumentHandler<"sheet">({
  kind: "sheet",
  onCreateDocument: async ({ title, dataStream }) => {
    const model = getArtifactModel();
    const structuredModel = model.withStructuredOutput(sheetSchema);

    const result = await structuredModel.invoke([
      new SystemMessage(sheetPrompt),
      new HumanMessage(title),
    ]);

    if (result.csv) {
      dataStream.write({
        type: "data-sheetDelta",
        data: result.csv,
        transient: true,
      });
    }

    return result.csv ?? "";
  },
  onUpdateDocument: async ({ document, description, dataStream }) => {
    const model = getArtifactModel();
    const structuredModel = model.withStructuredOutput(sheetSchema);

    const result = await structuredModel.invoke([
      new SystemMessage(updateDocumentPrompt(document.content, "sheet")),
      new HumanMessage(description),
    ]);

    if (result.csv) {
      dataStream.write({
        type: "data-sheetDelta",
        data: result.csv,
        transient: true,
      });
    }

    return result.csv ?? "";
  },
});
