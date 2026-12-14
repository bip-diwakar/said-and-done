type Turn = {
  role: "user" | "assistant";
  text: string;
  followUpQuestions?: string[];
  proposedEdits?: { summary: string }[];
  appliedMessage?: string | null;
};

export function recentTurns(messages: Turn[]) {
  return messages.slice(-16).map(m => {
    const details = [
      ...(m.followUpQuestions ?? []).map((q,i) => `Question ${i+1}: ${q}`),
      ...(m.proposedEdits ?? []).map(e => `Proposed: ${e.summary}`),
      m.appliedMessage,
    ].filter(Boolean).join("\n");
    return { role: m.role, text: [m.text.slice(0, 2400), details.slice(0,1500)].filter(Boolean).join("\n") };
  });
}
