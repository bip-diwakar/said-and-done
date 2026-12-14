export async function readChat(response: Response, notify: (text: string, guided: boolean) => void) {
  if (!response.ok || !response.body) throw new Error("Chat unavailable.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "", answer = "";
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const part = JSON.parse(line);
      answer = part.replace ?? answer + (part.delta ?? "");
      notify(answer, !!part.guided);
    }
  }
  return answer;
}
