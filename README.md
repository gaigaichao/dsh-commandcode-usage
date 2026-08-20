# dsh-commandcode-usage

Command Code（GOAT 订阅）/ OpenCode Go 订阅用量可视化 DSH Web 插件。

在 DSH Web 输入框工具行（发送键左侧）显示用量圆环，**跟随当前选择的 provider 自动切换**：

| 当前 provider | 显示 |
|---|---|
| `commandcode` | Command Code（GOAT）用量环 |
| `opencode-go` | OpenCode Go 用量环（内置移植） |
| 其他（如 `deepseek`） | 隐藏 |

圆环显示 5 小时窗口剩余 %（≥60% 绿 / 30-60% 黄 / <30% 红），点击弹出 5小时/周/月额度明细面板（含账号名、key 来源、脱敏尾号）。数据每 60s 轮询刷新。

## 安装

```bash
dsh plugin --profile web add link:/path/to/dsh-commandcode-usage
# 重启 dsh web
```

> 注意：本插件内置了 OpenCode Go 用量组件（方式 A 聚合），安装后请移除原
> `dsh-opencode-usage` 插件，避免 host 端 `opencodeUsage` service 重复注册
> 与输入框双环并存：
> ```bash
> dsh plugin --profile web remove dsh-opencode-usage
> ```

发布到 GitHub 后：

```bash
dsh plugin --profile web add github:gaigaichao/dsh-commandcode-usage
```

## 配置

| 项 | 说明 |
|---|---|
| `COMMANDCODE_API_KEY` | Command Code API key。解析顺序：DSH 凭据库（`~/.dsh/.credentials.yaml`）→ 进程环境变量 |
| `OPENCODE_GO_API_KEY` | OpenCode Go API key（`opencode-go` provider 下使用）。解析顺序：DSH 凭据库 → 环境变量 → `~/.local/share/opencode/auth.json` |
| 月度 cap | Command Code GOAT 月度总额 = $70（接口只返回剩余值 `monthlyCredits`，cap 写死在 client 端常量，可按订阅调整） |

## 数据源

| 接口 | 用途 |
|---|---|
| `GET https://api.commandcode.ai/alpha/billing/credits` | 5小时/周窗口 used+cap+resetAt、月度剩余 |
| `GET https://api.commandcode.ai/alpha/whoami` | 账号名（尽力而为，失败不阻断用量） |
| `GET https://opencode.ai/zen/go/v1/usage` | OpenCode Go 三窗口百分比 |

错误分支：无效 key → `unauthorized`；无订阅 → `no-subscription`；未配置 key → `no-key`。面板显示错误信息，圆环置灰。

## 架构

```
dsh-commandcode-usage/
├── package.json          # name: dsh-commandcode-usage, exports ./client, dsh.client/bundle 声明
├── cordis.patch.yml      # - insert: { id: commandcode-usage, name: dsh-commandcode-usage }
├── README.md
└── lib/
    ├── index.js          # host 端：commandcodeUsage + opencodeUsage 两个 Typert Remote service（60s 缓存 + in-flight 合并）
    └── client.js         # client 端：ProviderAwareUsageRing（modelDirectories 订阅 → 按 provider 切换）
```

- **provider 感知**：client 插件注入 `modelDirectories` 服务（`@deepseek-ai/dsh-client-ui-model-selection` 注册），
  `directoryFor(sessionId).store.subscribe()` 订阅当前会话的 provider/model 选择，切换立即重渲染。
- **slot**：`conversation.input.right`（list, session 级，owner `InputZone`），组件从 `props.session.sessionId` 取会话。
- **CORS**：client 不直接 fetch 外部 API，全部走 host 端 Typert Remote service（host 无 CORS 限制）。

## License

MIT
