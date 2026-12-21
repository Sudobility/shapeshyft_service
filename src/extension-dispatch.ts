import type {
  LLMRequest,
  LLMResponse,
  LLMUsage,
} from "@sudobility/shapeshyft_engine";
import type { LlmProvider } from "@sudobility/shapeshyft_engine/types";

export type ExtensionTarget =
  | { kind: "cloud"; provider: LlmProvider; model: string }
  | { kind: "cli"; provider: "claude_code" | "codex"; model?: string };

export type ExecutionPlan = Pick<
  LLMRequest,
  | "prompt"
  | "systemPrompt"
  | "outputSchema"
  | "temperature"
  | "maxTokens"
  | "media"
  | "expectsMediaOutput"
  | "webSearch"
  | "voice"
  | "lyrics"
  | "extractionModel"
>;

export type ExecutionResult = Pick<
  LLMResponse,
  "content" | "finishReason" | "generatedMedia"
> & {
  usage?: Pick<
    LLMUsage,
    "promptTokens" | "completionTokens" | "cachedInputTokens"
  >;
};

export interface ExtensionSession {
  readonly target: ExtensionTarget;
  execute(
    plan: ExecutionPlan,
    options: { signal: AbortSignal; timeoutMs: number }
  ): Promise<ExecutionResult>;
}

export interface ExtensionDispatcher {
  resolve(token: string): ExtensionSession | undefined;
}
