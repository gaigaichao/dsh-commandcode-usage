import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { z } from "zod";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";

/**
 * dsh-commandcode-usage — host half.
 *
 * Two Typert Remote services exposed to the client:
 *   - "commandcodeUsageV2" — Command Code (GOAT 订阅) usage windows read from
 *     Command Code's official billing API (api.commandcode.ai).
 *   - "opencodeUsage"   — OpenCode Go subscription usage (移植自 dsh-opencode-usage,
 *     供本插件的 provider 感知组件在 opencode-go provider 下复用)。
 *
 * Keys are resolved from DSH's credential store first, then the process
 * environment; Command Code has no local auth.json. Results are cached in
 * memory for 60s and concurrent callers share one in-flight request.
 */
export const name = "commandcode-usage";
export const inject = ["typert", "credentials"];

// ── wire schemas (zod v4) ────────────────────────────────────────────────────

const commandcodeWindowSchema = z.object({
  used: z.number(),
  cap: z.number(),
  exceeded: z.boolean().nullable(),
  resetAt: z.number()
});

const commandcodeCreditsSchema = z.object({
  belowThreshold: z.boolean(),
  creditThreshold: z.number(),
  monthlyCredits: z.number(),
  purchasedCredits: z.number(),
  freeCredits: z.number()
});

const commandcodeWindowsSchema = z.object({
  limited: z.boolean(),
  exceeded: z.nullable(z.unknown()),
  fiveHour: commandcodeWindowSchema,
  weekly: commandcodeWindowSchema
});

const commandcodeUserSchema = z.object({
  name: z.string().optional(),
  userName: z.string().optional()
});

const commandcodeResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    // 统一包在 usage 下（与 opencodeUsage 的 {ok, usage} 结构一致，client 取 raw.value.usage）
    usage: z.object({
      credits: commandcodeCreditsSchema,
      windows: commandcodeWindowsSchema,
      // whoami 账号信息（获取失败时缺省，不阻断用量展示）
      user: commandcodeUserSchema.optional()
    }),
    // 当前用量 key 的来源："credentials" | "env"
    keySource: z.string().optional(),
    // 当前用量 key 的脱敏显示（仅尾号，如 "cc-…1234"）
    keyMask: z.string().optional()
  }),
  z.object({
    ok: z.literal(false),
    code: z.string(),
    message: z.string(),
    keySource: z.string().optional(),
    keyMask: z.string().optional()
  })
]);

const opencodeWindowSchema = z.object({
  status: z.string(),
  percent: z.number(),
  resetsAt: z.string()
});

const opencodeUsageSchema = z.object({
  usage: z.object({
    rolling: opencodeWindowSchema,
    weekly: opencodeWindowSchema,
    monthly: opencodeWindowSchema
  })
});

const opencodeResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    usage: opencodeUsageSchema.shape.usage,
    keySource: z.string().optional(),
    keyMask: z.string().optional()
  }),
  z.object({
    ok: z.literal(false),
    code: z.string(),
    message: z.string(),
    keySource: z.string().optional(),
    keyMask: z.string().optional()
  })
]);

/** Typed wire descriptors registered with the API gateway. */
const MANIFEST = {
  package: "dsh-commandcode-usage",
  face: "host",
  schemas: [],
  invocations: [
    {
      id: "dsh-commandcode-usage#commandcodeUsageV2/getUsage",
      service: "commandcodeUsageV2",
      namespace: "commandcodeUsageV2",
      method: "getUsage",
      invocation: { kind: "direct" },
      parameters: [],
      result: { mode: "strict", typeSymbol: "dsh-commandcode-usage#UsageResult", schema: commandcodeResultSchema }
    },
    {
      id: "dsh-commandcode-usage#opencodeUsage/getUsage",
      service: "opencodeUsage",
      namespace: "opencodeUsage",
      method: "getUsage",
      invocation: { kind: "direct" },
      parameters: [],
      result: { mode: "strict", typeSymbol: "dsh-commandcode-usage#OpenCodeUsageResult", schema: opencodeResultSchema }
    }
  ],
  model: { services: [], events: [], objects: [] }
};

const BILLING_URL = "https://api.commandcode.ai/alpha/billing/credits";
const WHOAMI_URL = "https://api.commandcode.ai/alpha/whoami";
const OPENCODE_USAGE_URL = "https://opencode.ai/zen/go/v1/usage";
const CACHE_MS = 60_000;

/** Normalized failure payload sent to the client. */
function fail(code, message) {
  return { ok: false, code, message };
}

/**
 * Mask an API key for safe display: keep only a small tail, hide the rest.
 *   sk-abcdef...xyz1234  →  "sk-*****1234"  (星号遮罩 + 尾 4 位)
 * Short keys are fully masked to "***".
 */
function maskKey(key) {
  if (typeof key !== "string" || key.length === 0) return "***";
  // 保留前缀符号（如 "sk-"），这不算敏感；剩余部分用星号 + 尾 4 位
  const m = /^([a-z0-9]+[-_])?/.exec(key);
  const prefix = m ? m[1] || "" : "";
  const rest = key.slice(prefix.length);
  if (rest.length <= 4) return prefix + "*****";
  return prefix + "*****" + rest.slice(-4);
}

// ── Command Code 用量 service ───────────────────────────────────────────────

/**
 * The Command Code remote service. Constructing it registers the
 * "commandcodeUsageV2" cordis service; the manifest above lets the API gateway
 * dispatch endpoints.
 */
class CommandCodeUsageGateway extends TypertRemoteService {
  constructor(ctx) {
    super(ctx, "commandcodeUsageV2");
    this.cache = undefined;
    this.inFlight = undefined;
  }

  /**
   * Resolve the Command Code API key and its origin, in order of trust:
   *   1. DSH credential store (`COMMANDCODE_API_KEY` in ~/.dsh/.credentials.yaml)
   *   2. inherited process environment
   * (Command Code 没有本地 auth.json)
   * Returns `{ key, source }` where source is "credentials" | "env",
   * or `{ key: undefined, source: "none" }` when no key is available.
   */
  async resolveKey() {
    try {
      const credentials = this.ctx.get("credentials");
      const resolved = credentials === undefined ? undefined : await credentials.resolve("COMMANDCODE_API_KEY");
      if (resolved !== undefined && typeof resolved.value === "string" && resolved.value.length > 0) {
        return { key: resolved.value, source: "credentials" };
      }
    } catch {
      // fall through to the next source
    }
    const envKey = process.env.COMMANDCODE_API_KEY;
    if (typeof envKey === "string" && envKey.length > 0) return { key: envKey, source: "env" };
    return { key: undefined, source: "none" };
  }

  /** Fetch the account profile (whoami). Failure is non-fatal. */
  async fetchWhoami(key) {
    try {
      const response = await fetch(WHOAMI_URL, {
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json" }
      });
      if (!response.ok) return undefined;
      const json = await response.json();
      if (json !== null && typeof json === "object" && json.user !== null && typeof json.user === "object") {
        const u = json.user;
        return {
          name: typeof u.name === "string" ? u.name : undefined,
          userName: typeof u.userName === "string" ? u.userName : undefined
        };
      }
    } catch {
      // whoami is best-effort; usage must not be blocked by it
    }
    return undefined;
  }

  /** Fetch a fresh reading from the Command Code billing API with the given key. */
  async fetchUsage(key) {
    let response;
    try {
      response = await fetch(BILLING_URL, {
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json" }
      });
    } catch {
      return fail("network", "无法连接 Command Code 用量服务");
    }
    if (response.status === 401) return fail("unauthorized", "Command Code key 无效或已过期");
    if (response.status === 403) return fail("no-subscription", "当前 key 无 GOAT/订阅套餐");
    if (!response.ok) return fail("network", `用量服务返回 HTTP ${response.status}`);
    let json;
    try {
      json = await response.json();
    } catch {
      return fail("network", "用量服务响应解析失败");
    }
    const parsed = commandcodeResultSchema.safeParse({ ok: true, usage: { credits: json.credits, windows: json.windowLimits } });
    if (!parsed.success) return fail("network", "用量服务响应结构异常");
    return { ok: true, usage: { credits: parsed.data.usage.credits, windows: parsed.data.usage.windows } };
  }

  /**
   * Remote method: current Command Code usage windows. Results are cached for
   * 60s and concurrent callers share one in-flight request.
   */
  async getUsage() {
    if (this.cache !== undefined && Date.now() - this.cache.at < CACHE_MS) return this.cache.value;
    if (this.inFlight !== undefined) return this.inFlight;
    this.inFlight = (async () => {
      const { key, source } = await this.resolveKey();
      if (key === undefined) return { ...fail("no-key", "未配置 Command Code 密钥"), keySource: source, keyMask: undefined };
      const value = await this.fetchUsage(key);
      if (value.ok) {
        value.keySource = source;
        value.keyMask = maskKey(key);
        // whoami 是尽力而为的补充信息，失败不阻断
        const user = await this.fetchWhoami(key);
        if (user !== undefined) value.usage.user = user;
        this.cache = { at: Date.now(), value };
      }
      return value;
    })().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }
}

// ── OpenCode Go 用量 service（移植自 dsh-opencode-usage）─────────────────────

/**
 * The OpenCode Go remote service (port of dsh-opencode-usage). Constructing it
 * registers the "opencodeUsage" cordis service. Key resolution order:
 * DSH credentials → env → local auth.json.
 */
class OpenCodeUsageGateway extends TypertRemoteService {
  constructor(ctx) {
    super(ctx, "opencodeUsage");
    this.cache = undefined;
    this.inFlight = undefined;
  }

  async resolveKey() {
    try {
      const credentials = this.ctx.get("credentials");
      const resolved = credentials === undefined ? undefined : await credentials.resolve("OPENCODE_GO_API_KEY");
      if (resolved !== undefined && typeof resolved.value === "string" && resolved.value.length > 0) {
        return { key: resolved.value, source: "credentials" };
      }
    } catch {
      // fall through to the next source
    }
    const envKey = process.env.OPENCODE_GO_API_KEY;
    if (typeof envKey === "string" && envKey.length > 0) return { key: envKey, source: "env" };
    try {
      const dataDir = process.env.OPENCODE_DATA_DIR?.trim()
        ? process.env.OPENCODE_DATA_DIR
        : process.env.XDG_DATA_HOME?.trim()
          ? join(process.env.XDG_DATA_HOME, "opencode")
          : join(homedir(), ".local", "share", "opencode");
      const raw = await readFile(join(dataDir, "auth.json"), "utf8");
      const auth = JSON.parse(raw);
      const go = auth["opencode-go"];
      if (go !== undefined && typeof go.key === "string" && go.key.length > 0) return { key: go.key, source: "auth" };
    } catch {
      // no local auth.json: no key available
    }
    return { key: undefined, source: "none" };
  }

  /** Fetch a fresh reading from the usage API with the given key. */
  async fetchUsage(key) {
    let response;
    try {
      response = await fetch(OPENCODE_USAGE_URL, {
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json" }
      });
    } catch {
      return fail("network", "无法连接 OpenCode 用量服务");
    }
    if (response.status === 401) return fail("unauthorized", "OpenCode Go key 无效");
    if (response.status === 403) return fail("no-subscription", "当前 key 无 OpenCode Go 订阅");
    if (!response.ok) return fail("network", `用量服务返回 HTTP ${response.status}`);
    let json;
    try {
      json = await response.json();
    } catch {
      return fail("network", "用量服务响应解析失败");
    }
    const parsed = opencodeUsageSchema.safeParse(json);
    if (!parsed.success) return fail("network", "用量服务响应结构异常");
    return { ok: true, usage: parsed.data.usage };
  }

  /**
   * Remote method: current Go usage windows. Results are cached for 60s and
   * concurrent callers share one in-flight request.
   */
  async getUsage() {
    if (this.cache !== undefined && Date.now() - this.cache.at < CACHE_MS) return this.cache.value;
    if (this.inFlight !== undefined) return this.inFlight;
    this.inFlight = (async () => {
      const { key, source } = await this.resolveKey();
      if (key === undefined) return { ...fail("no-key", "未配置 OpenCode Go 密钥"), keySource: source, keyMask: undefined };
      const value = await this.fetchUsage(key);
      if (value.ok) {
        value.keySource = source;
        value.keyMask = maskKey(key);
        this.cache = { at: Date.now(), value };
      }
      return value;
    })().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }
}

export { CommandCodeUsageGateway, OpenCodeUsageGateway };

export function apply(ctx) {
  new CommandCodeUsageGateway(ctx);
  new OpenCodeUsageGateway(ctx);
  ctx.effect(() => ctx.typert.register(MANIFEST), "commandcode-usage: typert manifest");
}
