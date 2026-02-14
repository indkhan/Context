const MAX_TITLE_LENGTH = 80;

export function generateChatTitleFromMessage(text: string): string {
  const cleaned = text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\r\n]+/g, " ");

  if (!cleaned) {
    return "New Chat";
  }

  if (cleaned.length <= MAX_TITLE_LENGTH) {
    return cleaned;
  }

  return `${cleaned.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…`;
}
