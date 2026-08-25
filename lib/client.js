window.__ModuleLoader__.load({
	id: "dsh-commandcode-usage",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		// Bundle contract: this file is served by the host at
		// /plugins/dsh-commandcode-usage/client.js and must only require
		// the shell seed words (react, jsx-runtime, primitives).
		let react = require("react");

		// ── styles ──────────────────────────────────────────────────────────────
		// 复刻同款"上下文已用"圆环的样式（ContextMeter）：28px 圆环触发器 + 底部弹出面板。
		const css = ".our_root{display:inline-flex;position:relative}.our_trigger{width:28px;height:28px;color:var(--dsw-alias-label-secondary);cursor:pointer;background:0 0;border:none;border-radius:999px;flex:none;place-items:center;display:grid}.our_trigger:hover{background:var(--dsw-alias-interactive-bg-hover)}.our_track{fill:none;stroke:var(--dsw-alias-border-l3);stroke-width:2px}.our_fill{fill:none;stroke-width:2px;stroke-linecap:round;transition:stroke-dasharray .3s ease}.our_tip{box-sizing:border-box;pointer-events:none;position:absolute;bottom:calc(100% + 8px);left:50%;translate:-50% 0;max-width:220px;white-space:nowrap;border:1px solid var(--dsw-alias-border-inverted);background:var(--dsw-specific-menu);box-shadow:var(--dsw-shadow-lv2);color:var(--dsw-alias-label-primary);border-radius:8px;padding:4px 9px;font-size:12px;line-height:18px;font-variant-numeric:tabular-nums;opacity:0;visibility:hidden;transition:opacity .12s ease,visibility .12s ease;z-index:110}.our_tip[data-show=true]{opacity:1;visibility:visible}.our_panel{z-index:100;box-sizing:border-box;border:1px solid var(--dsw-alias-border-inverted);background:var(--dsw-specific-menu);width:240px;box-shadow:var(--dsw-shadow-lv3);color:var(--dsw-alias-label-secondary);cursor:default;border-radius:12px;padding:12px;font-size:12px;line-height:20px;position:absolute;bottom:calc(100% + 8px);right:0}.our_panelTitle{color:var(--dsw-alias-label-primary);font-weight:600;font-size:12px;line-height:18px;margin:0 0 8px}.our_keySource{box-sizing:border-box;display:flex;align-items:center;gap:6px;margin:0 0 8px;padding:4px 8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);border-radius:8px;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px}.our_keySourceLabel{color:var(--dsw-alias-label-tertiary)}.our_keySourceValue{color:var(--dsw-alias-label-secondary);font-weight:500}.our_cards{display:flex;flex-direction:column;gap:8px}.our_card{box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);border-radius:10px;padding:8px 10px}.our_cardHead{display:flex;align-items:baseline;justify-content:space-between;gap:8px}.our_cardName{color:var(--dsw-alias-label-secondary);font-weight:500;font-size:12px;line-height:18px}.our_cardRemain{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);font-weight:500;line-height:18px}.our_cardBar{box-sizing:border-box;width:100%;height:5px;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover);margin:6px 0 3px;overflow:hidden}.our_cardBarFill{display:block;height:100%;border-radius:999px;transition:width .3s ease}.our_cardReset{color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px}.our_msg{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:20px}.our_msg[data-error=true]{color:var(--dsw-alias-state-error-primary)}";
		const tagId = "dsh-commandcode-usage/UsageRing.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-commandcode-usage";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}

		// 类名映射（CSS 是内联手写字符串，无法走 CSS Modules）
		const c = {
			root: "our_root",
			trigger: "our_trigger",
			track: "our_track",
			fill: "our_fill",
			tip: "our_tip",
			panel: "our_panel",
			panelTitle: "our_panelTitle",
			keySource: "our_keySource",
			keySourceLabel: "our_keySourceLabel",
			keySourceValue: "our_keySourceValue",
			cards: "our_cards",
			card: "our_card",
			cardHead: "our_cardHead",
			cardName: "our_cardName",
			cardRemain: "our_cardRemain",
			cardBar: "our_cardBar",
			cardBarFill: "our_cardBarFill",
			cardReset: "our_cardReset",
			msg: "our_msg"
		};

		// ── helpers ─────────────────────────────────────────────────────────────
		const POLL_MS = 60_000;
		/** 同款圆环几何：14px viewBox，半径 5.5，2px 描边。 */
		const RADIUS = 5.5;
		const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

		/** 剩余额度颜色：剩余越多越绿，越少越红。 */
		function remainingColor(remaining) {
			if (remaining < 30) return "var(--dsw-alias-state-error-primary)";
			if (remaining < 60) return "var(--dsw-alias-state-warn-primary)";
			return "var(--dsw-alias-state-success-primary)";
		}

		/** 重置时钟：HH:mm（本地时区）。 */
		function formatClock(ms) {
			const d = new Date(ms);
			return d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");
		}

		/** 重置日期：M/D。 */
		function formatMonthDay(ms) {
			const d = new Date(ms);
			return (d.getMonth() + 1) + "/" + d.getDate();
		}

		/** key 来源 → 可读文案。 */
		const KEY_SOURCE_LABEL = {
			credentials: "DSH 凭据库",
			env: "环境变量",
			auth: "本地 auth.json"
		};
		function keySourceLabel(source) {
			if (source === undefined) return "";
			return KEY_SOURCE_LABEL[source] || source;
		}

		// ── remote contribution ───────────────────────────────────────────────
		// 手写 codec：客户端边界只要求 parse()，服务端 manifest 负责严格校验。
		const identity = (value) => value;
		const codec = (symbol) => ({ mode: "strict", typeSymbol: symbol, schema: { parse: identity } });

		const CONTRIBUTION = {
			package: "dsh-commandcode-usage",
			descriptors: [
				{
					id: "dsh-commandcode-usage#commandcodeUsageV2/getUsage",
					service: "commandcodeUsageV2",
					namespace: "commandcodeUsageV2",
					method: "getUsage",
					invocation: { kind: "direct" },
					parameters: [],
					result: codec("dsh-commandcode-usage#UsageResult")
				},
				{
					id: "dsh-commandcode-usage#opencodeUsage/getUsage",
					service: "opencodeUsage",
					namespace: "opencodeUsage",
					method: "getUsage",
					invocation: { kind: "direct" },
					parameters: [],
					result: codec("dsh-commandcode-usage#OpenCodeUsageResult")
				}
			]
		};

		// ── UsageRing 通用外壳 ──────────────────────────────────────────────────
		/**
		 * 用量圆环的通用外壳：圆环显示主窗口（5小时）剩余 % 并按档位变色；点击
		 * 弹出明细面板卡片。数据获取通过注入的 getUsage() 完成，每 60s 轮询。
		 * 子组件定制：
		 *   - primaryPercent(usage): 主窗口剩余百分比（0-100）
		 *   - renderPanel(props): 面板内容
		 */
		function UsageRingShell({ getUsage, label, tipPrefix, primaryPercent, renderPanel }) {
			const [state, setState] = react.useState({ status: "loading" });
			const [open, setOpen] = react.useState(false);
			const [tip, setTip] = react.useState(false);
			const rootRef = react.useRef(null);

			react.useEffect(() => {
				let alive = true;
				const load = async () => {
					try {
						// 网关层返回 { ok, value }：value 是 Host 的 { ok, code|usage, ... }
						const raw = await getUsage();
						if (!alive) return;
						if (raw.ok && raw.value !== undefined && raw.value.ok) {
							setState({ status: "ok", usage: raw.value.usage, keySource: raw.value.keySource, keyMask: raw.value.keyMask });
						} else if (raw.ok && raw.value !== undefined) {
							setState({ status: "error", message: raw.value.message || "用量获取失败", keySource: raw.value.keySource, keyMask: raw.value.keyMask });
						} else {
							setState({ status: "error", message: "用量获取失败" });
						}
					} catch {
						if (!alive) return;
						setState({ status: "error", message: "用量获取失败" });
					}
				};
				load();
				const poll = setInterval(load, POLL_MS);
				return () => {
					alive = false;
					clearInterval(poll);
				};
			}, [getUsage]);

			// 面板开合时关闭：点击面板外 / Esc。
			react.useEffect(() => {
				if (!open) return;
				const onPointerDown = (e) => {
					if (e.target instanceof Node && rootRef.current?.contains(e.target) === true) return;
					setOpen(false);
				};
				const onKeyDown = (e) => {
					if (e.key === "Escape") setOpen(false);
				};
				document.addEventListener("pointerdown", onPointerDown);
				document.addEventListener("keydown", onKeyDown);
				return () => {
					document.removeEventListener("pointerdown", onPointerDown);
					document.removeEventListener("keydown", onKeyDown);
				};
			}, [open]);

			// 主窗口剩余 %（圆环读数），由子组件提供
			const remaining = state.status === "ok" ? Math.max(0, Math.min(100, Math.round(primaryPercent(state.usage)))) : 0;
			const shown = state.status === "ok" ? remaining + "%" : "?";
			const color = state.status === "ok" ? remainingColor(remaining) : "var(--dsw-alias-label-tertiary)";
			// 悬浮提示文本
			const tipText = state.status === "ok"
				? tipPrefix + " " + remaining + "%"
				: state.status === "error"
					? "用量获取失败"
					: "用量加载中…";

			const panelProps = {
				state,
				keySourceLabel,
				formatClock,
				formatMonthDay,
				remainingColor,
				label
			};

			return react.createElement("span", { className: c.root, ref: rootRef },
				react.createElement("button", {
					type: "button",
					className: c.trigger,
					"aria-label": label + " 额度 剩余 " + shown,
					"aria-haspopup": "dialog",
					"aria-expanded": open,
					onClick: () => setOpen(!open),
					onMouseEnter: () => setTip(true),
					onMouseLeave: () => setTip(false)
				},
					react.createElement("svg", { viewBox: "0 0 14 14", width: "14", height: "14", "aria-hidden": true },
						react.createElement("circle", { className: c.track, cx: "7", cy: "7", r: RADIUS }),
						react.createElement("circle", {
							className: c.fill,
							style: { stroke: color },
							cx: "7",
							cy: "7",
							r: RADIUS,
							strokeDasharray: (CIRCUMFERENCE * remaining / 100) + " " + CIRCUMFERENCE,
							transform: "rotate(-90 7 7)"
						})
					)
				),
				react.createElement("div", {
					className: c.tip,
					role: "tooltip",
					"data-show": tip && !open,
					"aria-hidden": open
				}, tipText),
				open && react.createElement("div", { className: c.panel, role: "dialog", "aria-label": label + " 额度" },
					react.createElement("div", { className: c.panelTitle }, label + " 额度"),
					state.keySource !== undefined && state.keySource !== "none" && react.createElement("div", { className: c.keySource },
						react.createElement("span", { className: c.keySourceLabel }, "Key 来源"),
						react.createElement("span", { className: c.keySourceValue },
							keySourceLabel(state.keySource) + (state.keyMask ? " · " + state.keyMask : "")
						)
					),
					renderPanel(panelProps)
				)
			);
		}

		// ── Command Code 环 ─────────────────────────────────────────────────────
		/**
		 * Command Code（GOAT 订阅）用量环。数据来自 Host 的 commandcodeUsageV2
		 * service：credits（月度剩余） + windows（5小时/周窗口 used/cap）。
		 * 圆环读数 = 5 小时窗口剩余 %。
		 */
		function CommandCodeRing({ getUsage }) {
			const primaryPercent = (usage) => {
				const fiveHour = usage.windows?.fiveHour;
				if (fiveHour === undefined || fiveHour.cap <= 0) return 0;
				return 100 - Math.round(fiveHour.used / fiveHour.cap * 100);
			};
			return react.createElement(UsageRingShell, {
				getUsage,
				label: "Command Code",
				tipPrefix: "剩余 5 小时用量",
				primaryPercent,
				renderPanel: (p) => {
					if (p.state.status === "error") {
						return react.createElement("p", { className: c.msg, "data-error": "true" }, p.state.message);
					}
					if (p.state.status !== "ok") {
						return react.createElement("p", { className: c.msg }, "用量加载中…");
					}
					const { credits, windows, user } = p.state.usage;
					const cards = [];
					// 5小时窗口卡片
					const fiveHour = windows.fiveHour;
					if (fiveHour !== undefined) {
						const remaining = fiveHour.cap > 0 ? Math.max(0, 100 - Math.round(fiveHour.used / fiveHour.cap * 100)) : 0;
						const rc = p.remainingColor(remaining);
						cards.push(react.createElement("div", { className: c.card, key: "fiveHour" },
							react.createElement("div", { className: c.cardHead },
								react.createElement("span", { className: c.cardName }, "5小时额度"),
								react.createElement("span", { className: c.cardRemain, style: { color: rc } }, "剩余 " + remaining + "%")
							),
							react.createElement("div", { className: c.cardBar },
								react.createElement("span", { className: c.cardBarFill, style: { width: remaining + "%", background: rc } })
							),
							react.createElement("div", { className: c.cardReset },
								"已用 $" + fiveHour.used.toFixed(2) + " / $" + fiveHour.cap.toFixed(2) + " · 重置 " + p.formatClock(fiveHour.resetAt)
							)
						));
					}
					// 周窗口卡片
					const weekly = windows.weekly;
					if (weekly !== undefined) {
						const remaining = weekly.cap > 0 ? Math.max(0, 100 - Math.round(weekly.used / weekly.cap * 100)) : 0;
						const rc = p.remainingColor(remaining);
						cards.push(react.createElement("div", { className: c.card, key: "weekly" },
							react.createElement("div", { className: c.cardHead },
								react.createElement("span", { className: c.cardName }, "周额度"),
								react.createElement("span", { className: c.cardRemain, style: { color: rc } }, "剩余 " + remaining + "%")
							),
							react.createElement("div", { className: c.cardBar },
								react.createElement("span", { className: c.cardBarFill, style: { width: remaining + "%", background: rc } })
							),
							react.createElement("div", { className: c.cardReset },
								"已用 $" + weekly.used.toFixed(2) + " / $" + weekly.cap.toFixed(2) + " · 重置 " + p.formatMonthDay(weekly.resetAt) + " " + p.formatClock(weekly.resetAt)
							)
						));
					}
					// 月度卡片：monthlyCredits 是剩余值；cap 写死 GOAT=70（可后续做成配置）
					const monthlyCap = 70;
					const monthlyRemaining = credits !== undefined ? credits.monthlyCredits : 0;
					const monthlyBar = monthlyCap > 0 ? Math.max(0, Math.min(100, Math.round(monthlyRemaining / monthlyCap * 100))) : 0;
					const mrc = p.remainingColor(monthlyRemaining);
					cards.push(react.createElement("div", { className: c.card, key: "monthly" },
						react.createElement("div", { className: c.cardHead },
							react.createElement("span", { className: c.cardName }, "月额度"),
							react.createElement("span", { className: c.cardRemain, style: { color: mrc } }, "剩余 $" + monthlyRemaining.toFixed(2) + " / $" + monthlyCap)
						),
						react.createElement("div", { className: c.cardBar },
							react.createElement("span", { className: c.cardBarFill, style: { width: monthlyBar + "%", background: mrc } })
						),
						react.createElement("div", { className: c.cardReset }, "已用 " + (100 - monthlyBar) + "% · 下月账单日重置")
					));
					// 账号名（whoami）
					const userName = user !== undefined && (user.userName !== undefined || user.name !== undefined)
						? (user.userName || user.name)
						: undefined;
					if (userName !== undefined) {
						cards.push(react.createElement("div", { className: c.keySource, key: "user" },
							react.createElement("span", { className: c.keySourceLabel }, "账号"),
							react.createElement("span", { className: c.keySourceValue }, userName)
						));
					}
					return react.createElement("div", { className: c.cards }, cards);
				}
			});
		}

		// ── OpenCode Go 环（移植自 dsh-opencode-usage）──────────────────────────
		/**
		 * OpenCode Go 用量环。数据来自 Host 的 opencodeUsage service（本插件
		 * 内置移植）：usage.rolling / weekly / monthly 三个窗口的 percent。
		 * 圆环读数 = rolling 窗口剩余 %。
		 */
		function OpenCodeGoRing({ getUsage }) {
			const primaryPercent = (usage) => {
				const rolling = usage.rolling;
				if (rolling === undefined) return 0;
				return 100 - Math.round(rolling.percent);
			};
			const WINDOWS = [
				{ key: "rolling", name: "5小时额度", date: false },
				{ key: "weekly", name: "周额度", date: true },
				{ key: "monthly", name: "月额度", date: true }
			];
			return react.createElement(UsageRingShell, {
				getUsage,
				label: "OpenCode Go",
				tipPrefix: "剩余 5 小时用量",
				primaryPercent,
				renderPanel: (p) => {
					if (p.state.status === "error") {
						return react.createElement("p", { className: c.msg, "data-error": "true" }, p.state.message);
					}
					if (p.state.status !== "ok") {
						return react.createElement("p", { className: c.msg }, "用量加载中…");
					}
					const cards = WINDOWS.map(({ key, name, date }) => {
						const w = p.state.usage[key];
						const remaining = Math.max(0, 100 - Math.round(w.percent));
						const rc = p.remainingColor(remaining);
						const resetText = date
							? p.formatMonthDay(w.resetsAt) + " " + p.formatClock(w.resetsAt)
							: p.formatClock(w.resetsAt);
						return react.createElement("div", { className: c.card, key },
							react.createElement("div", { className: c.cardHead },
								react.createElement("span", { className: c.cardName }, name),
								react.createElement("span", { className: c.cardRemain, style: { color: rc } }, "剩余 " + remaining + "%")
							),
							react.createElement("div", { className: c.cardBar },
								react.createElement("span", { className: c.cardBarFill, style: { width: remaining + "%", background: rc } })
							),
							react.createElement("div", { className: c.cardReset }, "重置 " + resetText)
						);
					});
					return react.createElement("div", { className: c.cards }, cards);
				}
			});
		}

		// ── Provider 感知外壳（核心差异化）──────────────────────────────────────
		/**
		 * 输入框内、发送键左侧（conversation.input.right）的用量圆环——同款
		 * "上下文已用"样式。通过 modelDirectories 服务订阅当前会话选择的
		 * provider/model：
		 *   - provider === "commandcode" → 显示 Command Code 用量环
		 *   - provider === "opencode-go" → 显示 OpenCode Go 用量环
		 *   - 其他 provider → 隐藏（返回 null）
		 * 切换 provider 时 store 订阅立即触发重渲染，无需等轮询。
		 */
		function ProviderAwareUsageRing({ session, modelDirectories, commandcodeGetUsage, opencodeGetUsage }) {
			const sessionId = session?.sessionId;
			const directory = react.useMemo(() => {
				if (sessionId === undefined || modelDirectories === undefined) return undefined;
				try {
					return modelDirectories.directoryFor(sessionId);
				} catch {
					return undefined;
				}
			}, [sessionId, modelDirectories]);

			const [current, setCurrent] = react.useState(() => directory?.store.getSnapshot().current ?? null);
			react.useEffect(() => {
				if (directory === undefined) return;
				// store 是 uSES-safe snapshot store：直接订阅，切换立即生效
				const update = () => setCurrent(directory.store.getSnapshot().current);
				update();
				return directory.store.subscribe(update);
			}, [directory]);

			const provider = current?.provider;

			if (provider === "commandcode" && commandcodeGetUsage !== undefined) {
				return react.createElement(CommandCodeRing, { getUsage: commandcodeGetUsage });
			}
			if (provider === "opencode-go" && opencodeGetUsage !== undefined) {
				return react.createElement(OpenCodeGoRing, { getUsage: opencodeGetUsage });
			}
			return null;
		}

		// ── cordis 插件体 ─────────────────────────────────────────────────────
		const inject = ["slots", "remote", "modelDirectories"];

		function apply(ctx) {
			const mount = ctx.remote.$mount(CONTRIBUTION);
			const commandcodeGetUsage = async () => {
				await mount;
				const remote = ctx.get("remote.commandcodeUsageV2");
				if (remote === undefined) throw new Error("commandcodeUsageV2 remote unavailable");
				return remote.getUsage();
			};
			const opencodeGetUsage = async () => {
				await mount;
				const remote = ctx.get("remote.opencodeUsage");
				if (remote === undefined) throw new Error("opencodeUsage remote unavailable");
				return remote.getUsage();
			};
			// 发送键左侧（工具行右侧）的用量圆环（conversation.input.right）。
			ctx.slots.inject("conversation.input.right", () => ctx.slots.register({
				name: "conversation.input.right",
				id: "commandcode-usage",
				order: 0
			}, (props) => {
				const modelDirectories = ctx.get("modelDirectories");
				return react.createElement(ProviderAwareUsageRing, {
					session: props.session,
					modelDirectories,
					commandcodeGetUsage,
					opencodeGetUsage
				});
			}));
		}

		exports.inject = inject;
		exports.apply = apply;
		return module.exports;
	}
});
