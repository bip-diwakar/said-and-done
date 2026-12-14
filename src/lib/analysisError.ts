const INFRASTRUCTURE =
  /ENOENT|EACCES|EPERM|ENOTDIR|sdk-agent-store|\/home\/sbx_|no such file or directory|CURSOR_API_KEY|CURSOR_MODEL|agent store|SQLITE_|request context/i;

const SERVICE_DOWN = "The AI service could not start. Try again in a minute; if it keeps failing, tell the team.";

/** Failures of the machine or the model runtime, not of a client's uploaded material. */
export function isInfrastructureFailure(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return INFRASTRUCTURE.test(message);
}

/** Text safe to show on a client page. Server paths and setup details stay in the server log. */
export function clientFacingAnalysisError(message: string | null | undefined): string | null {
  if (!message) return null;
  if (isInfrastructureFailure(message)) return SERVICE_DOWN;
  if (/[/\\](?:home|Users|tmp|var)[/\\]/.test(message)) return SERVICE_DOWN;
  return message.slice(0, 500);
}
