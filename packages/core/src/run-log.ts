import { redactSecrets } from "./redact.js";
import type { SkipFailOutcome } from "./types.js";

export type RunLogEvent = {
  v: 1;
  src: "profile-bits";
  kind: "widget" | "call";
  pkg?: "action" | "integrations" | "renderer";
  widget?: string;
  integration?: "github" | "http" | "rss" | "wakatime";
  op?: string;
  outcome?: "ok" | SkipFailOutcome;
  status?: number;
  duration_ms?: number;
  cache?: "hit" | "miss" | "coalesce";
  cost?: number;
  host?: string;
  path?: string;
  reason?: string;
  message?: string;
};

export type RunLogSink = (event: RunLogEvent) => void;

export function publicUrlParts(url: string): { host: string; path: string } {
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    path: parsed.pathname,
  };
}

export function formatLogEvent(event: RunLogEvent): string {
  return JSON.stringify({ ...event, v: 1, src: "profile-bits" });
}

export function redactLogMessage(
  message: string,
  secrets: readonly (string | undefined | null)[] = [],
): string {
  return redactSecrets(message, secrets);
}

// Duplicated from Action workflow-log: core must not import @profile-bits/action.
function escapeWorkflowCommand(message: string): string {
  return message
    .replaceAll("%", "%25")
    .replaceAll("\r", "%0D")
    .replaceAll("\n", "%0A");
}

export function createDefaultRunLogSink(
  options: {
    workflowCommands?: boolean;
    secrets?: readonly (string | undefined)[];
  } = {},
): RunLogSink {
  const workflowCommands =
    options.workflowCommands ?? process.env.GITHUB_ACTIONS === "true";
  return (event) => {
    const sanitized = { ...event };
    const notes = ["host", "path", "reason", "message"] as const;
    for (const field of notes) {
      const value = event[field];
      if (value !== undefined) {
        sanitized[field] = redactLogMessage(value, options.secrets);
      }
    }
    const json = formatLogEvent(sanitized);
    process.stderr.write(`profile-bits ${json}\n`);
    if (!workflowCommands) {
      return;
    }
    let command: "error" | "warning" | undefined;
    if (event.outcome === "fail_run" || event.outcome === "fail_job") {
      command = "error";
    } else if (event.outcome === "fail_widget") {
      command = "warning";
    }
    if (command == null) {
      return;
    }
    process.stdout.write(
      `::${command}::${escapeWorkflowCommand(sanitized.message ?? json)}\n`,
    );
  };
}
