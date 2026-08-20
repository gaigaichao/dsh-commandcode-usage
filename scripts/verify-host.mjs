// Host 端独立验证：用真实 cordis Context
import { Context } from "../node_modules/.pnpm/@deepseek-ai+cordis@4.0.1/node_modules/@deepseek-ai/cordis/lib/index.js";
import { readFile } from "node:fs/promises";

// 用 pnpm 项目解析依赖
import { createRequire } from "node:module";
const require = createRequire("/home/ubuntu/chaowq/dsh-commandcode-usage/package.json");
const { CommandCodeUsageGateway, OpenCodeUsageGateway } = await import("/home/ubuntu/chaowq/dsh-commandcode-usage/lib/index.js");

const ctx = new Context();

// 注入 credentials 服务
ctx.provide("credentials", {
  async resolve(ref) {
    if (ref !== "COMMANDCODE_API_KEY") return undefined;
    const raw = await readFile(process.env.HOME + "/.dsh/.credentials.yaml", "utf8");
    const m = raw.match(/^COMMANDCODE_API_KEY:\s*(.+)$/m);
    if (!m) return undefined;
    return { value: m[1].trim(), source: "file" };
  }
});

const cc = new CommandCodeUsageGateway(ctx);

// 1. resolveKey 走 credentials
const { key, source } = await cc.resolveKey();
console.log("resolveKey source =", source, "key present =", key !== undefined);

// 2. fetchUsage 真实验证（200 分支）
if (key) {
  const usage = await cc.fetchUsage(key);
  console.log("fetchUsage ok =", usage.ok);
  if (usage.ok) {
    console.log("  credits.monthlyCredits =", usage.usage.credits.monthlyCredits);
    console.log("  fiveHour =", JSON.stringify(usage.usage.windows.fiveHour));
    console.log("  weekly   =", JSON.stringify(usage.usage.windows.weekly));
  } else {
    console.log("  error =", JSON.stringify(usage));
  }
}

// 3. 无效 key → 401 分支
const bad = await cc.fetchUsage("invalid-key-for-test");
console.log("fetchUsage(invalid) =", JSON.stringify(bad));

// 4. whoami
if (key) {
  const user = await cc.fetchWhoami(key);
  console.log("fetchWhoami =", JSON.stringify(user));
}

// 5. getUsage 缓存 + in-flight + 结果
if (key) {
  const r1 = await cc.getUsage();
  const r2 = await cc.getUsage();
  console.log("getUsage ok =", r1.ok, "cached same object =", r1 === r2);
  console.log("  keySource =", r1.keySource, "keyMask =", r1.keyMask, "user =", JSON.stringify(r1.user));
}

// 6. opencodeUsage（无 key → no-key）
const oc = new OpenCodeUsageGateway(ctx);
const or = await oc.getUsage();
console.log("opencode getUsage =", JSON.stringify(or));

// 7. schema 校验：zod 严格模式拒绝畸形响应
import { z } from "zod";
