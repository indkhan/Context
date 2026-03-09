import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { updateDocumentPrompt } from "@/lib/ai/prompts";
import { getArtifactModel } from "@/lib/ai/providers";
import { createDocumentHandler } from "@/lib/artifacts/server";

export const textDocumentHandler = createDocumentHandler<"text">({
  kind: "text",
  onCreateDocument: async ({ title, dataStream }) => {
    let draftContent = "";
    const model = getArtifactModel();

    const stream = await model.stream([
      new SystemMessage("Write about the given topic. Markdown is supported. Use headings wherever appropriate."),
      new HumanMessage(title),
    ]);

    for await (const chunk of stream) {
      const text = typeof chunk.content === "string" ? chunk.content : "";
      if (text) {
        draftContent += text;
        dataStream.write({
          type: "data-textDelta",
          data: text,
          transient: true,
        });
      }
    }

    return draftContent;
  },
  onUpdateDocument: async ({ document, description, dataStream }) => {
    let draftContent = "";
    const model = getArtifactModel();

    const stream = await model.stream([
      new SystemMessage(updateDocumentPrompt(document.content, "text")),
      new HumanMessage(description),
    ]);

    for await (const chunk of stream) {
      const text = typeof chunk.content === "string" ? chunk.content : "";
      if (text) {
        draftContent += text;
        dataStream.write({
          type: "data-textDelta",
          data: text,
          transient: true,
        });
      }
    }

    return draftContent;
  },
});
