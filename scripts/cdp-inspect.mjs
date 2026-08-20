// 通过 CDP 检查 dsh web GUI：加载页面、收集 console 错误、检查圆环 DOM
import { spawn } from "node:child_process";

const WS = process.argv[2];
if (!WS) { console.error("usage: node cdp-inspect.mjs <ws-url>"); process.exit(1); }

const ws = new WebSocket(WS);
let id = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const msgId = ++id;
  pending.set(msgId, { resolve, reject });
  ws.send(JSON.stringify({ id: msgId, method, params }));
});

const logs = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id !== undefined && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
    return;
  }
  if (msg.method === "Runtime.consoleAPICalled") {
    const type = msg.params.type;
    const text = msg.params.args.map(a => a.value ?? a.description ?? "").join(" ");
    if (type === "error" || type === "warning") logs.push(`[console.${type}] ${text}`);
  }
  if (msg.method === "Runtime.exceptionThrown") {
    const d = msg.params.exceptionDetails;
    logs.push(`[exception] ${d.exception?.description ?? d.text}`);
  }
  if (msg.method === "Log.entryAdded") {
    const e = msg.params.entry;
    if (e.level === "error" || e.level === "warning") logs.push(`[log.${e.level}] ${e.text}`);
  }
};

await new Promise((r) => ws.onopen = r);
await send("Runtime.enable");
await send("Log.enable");
await send("Page.enable");

// 导航到 GUI
await send("Page.navigate", { url: "http://127.0.0.1:3080/" });
await new Promise(r => setTimeout(r, 12000));

// 检查页面状态
const evalJs = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  return r.result?.value;
};

const title = await evalJs("document.title");
console.log("title =", title);

// 是否存在我们的圆环按钮
const ringBtn = await evalJs(`(() => {
  const btns = [...document.querySelectorAll('button')];
  const ring = btns.find(b => b.getAttribute('aria-label') && b.getAttribute('aria-label').includes('额度'));
  return ring ? { label: ring.getAttribute('aria-label'), html: ring.outerHTML.slice(0, 300) } : null;
})()`);
console.log("ring button =", JSON.stringify(ringBtn, null, 2));

// 当前 provider（尝试从 DOM 的模型选择器读取）
const modelSeat = await evalJs(`(() => {
  const el = document.querySelector('[data-slot="conversation.input.model"], .model-select-trigger, [class*="ModelSelect"]');
  return el ? el.textContent : null;
})()`);
console.log("model seat text =", JSON.stringify(modelSeat));

// 所有 slot 中注册的组件（通过 window 内部对象检查）
const slotsInfo = await evalJs(`(() => {
  const w = window;
  const keys = Object.keys(w).filter(k => /slot/i.test(k)).slice(0, 20);
  return { keys };
})()`);
console.log("window slot keys =", JSON.stringify(slotsInfo));

// 检查是否有我们的 CSS 注入
const cssInjected = await evalJs(`!!document.querySelector('style[data-plugin-css="dsh-commandcode-usage/UsageRing.module.css"]')`);
console.log("our css injected =", cssInjected);

// 检查 cordis 状态（插件是否激活）
const pluginState = await evalJs(`(() => {
  const w = window;
  // 尝试找到 cordis runner 状态
  return { hasModuleLoader: !!w.__ModuleLoader__, boot: !!w.__DSH_BOOT__ };
})()`);
console.log("window state =", JSON.stringify(pluginState));

console.log("\n=== console logs ===");
for (const l of logs.slice(0, 40)) console.log(l);
if (logs.length === 0) console.log("(no console errors/warnings)");

ws.close();
process.exit(0);
