# 诸天 · 苍玄界

## 炼丹房

在右侧栏或对话输入栏点击「炼丹」，也可以从储物栏进入「炼丹房」。备好丹方后，每个存档保留一炉待炼药材。下次发送行动时附上物品变更，回复成功后和该楼层一起写入存档。中止、请求失败或撤下丹方都不扣库存。重掷沿用原楼层丹方，回退恢复该楼层的物品快照。

丹方清单在 [src/card/recipes.json](src/card/recipes.json)，现有两条是示例。每条的「药材」以物品名为键、正整数份数为值，每炉合计 2 至 9 份。投放顺序不限，每个配比只对应一种丹药。「丹药」填写名称、数量、品阶和作用。药名须与角色卡「用户面板 → 持有物品」的键一致。采集时物品类型使用「草药」或「灵药」，旧存档中丹方明确列出的「材料」也可使用。

## Discord 登录

使用 Node.js 24 和 `npm ci` 安装依赖。前往 [Discord Developer Portal](https://discord.com/developers/applications) 创建或选择应用，在 OAuth2 中登记回调地址。开发时使用 `http://127.0.0.1:5173/api/auth/discord/callback`，通过 `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` 启动，浏览器也使用同一域名和端口。

将 `.env.example` 复制为 `.env.local`，填写应用的 `DISCORD_CLIENT_ID`、`DISCORD_CLIENT_SECRET` 和已登记的 `DISCORD_REDIRECT_URI`，重启服务。密钥只在服务器上配置，禁止使用 `VITE_` 前缀或提交到仓库。勿将密钥填入游戏里的模型设置。

授权使用 [Discord OAuth2](https://docs.discord.com/developers/topics/oauth2) 的 `identify` 和 `guilds` 权限。每次授权时，服务端读取[当前账号的服务器列表](https://docs.discord.com/developers/resources/user#get-current-user-guilds)，匹配 `1380075940285124724` 或 `1134557553011998840` 中的任意一个即可进入。服务端在内存会话中保留登录名、管理员标记和有效期，世界书版本记录保存操作人的登录名，凭据与服务器列表不会写入存档。会话最长 8 小时，退出登录或服务重启后需再次授权。期间退出类脑服务器会在下一次授权时重新判定。登录仅控制游戏入口，存档仍属于当前浏览器和站点，同一浏览器内不同 Discord 账号共用本地存档。

正式部署执行 `npm run build` 和 `npm start`。Node 服务默认监听 `127.0.0.1:3000`，可通过 `HOST`、`PORT` 调整。将站点所有请求通过 HTTPS 反向代理至该服务，保留原始 Host，禁止共享缓存受保护资源。回调改为正式站点的 `https://你的域名/api/auth/discord/callback`，并同步更新 Discord 后台。使用单实例或粘性会话。单独发布 `dist`、使用 GitHub Pages 或公开 Vite 开发服务器无法提供此访问控制。

运行 `npm run test:auth` 可用本地模拟响应测试授权、两服准入、异常和退出，测试无需真实凭据。

## 默认角色卡

项目默认使用《诸天_重置_3.8》内嵌的 320 条世界书数据和《我即浪潮-1228-sexuelle》预设。输入名号并选择一卷即可阅读开篇，续写时需要玩家自己的接口。角色卡的 `first_mes` 用作选卷页说明，19 条 `alternate_greetings` 各自携带开场白和初始变量。原始变量字典保存在 `variables.cardData`，角色总览和图录从同一份数据生成。

如需重新生成内置数据，执行 `node scripts/build-card.mjs "诸天_重置_3.8.json" "我即浪潮-1228-sexuelle.json"`。构建脚本提取该卡的 YAML 初始值、内嵌世界书和预设。内置预设保留采样参数、完整提示词和顺序，忽略酒馆插件的 extensions。运行时按需加载世界书，只使用兼容的静态文本和所选难度，不执行酒馆助手脚本、EJS 模板或 MVU 更新协议。内置书随应用发布，备份记录其启用状态。

## 图床立绘

在 `src/linkedPortraits.ts` 按图鉴姓名维护链接。同名 PNG 直接加到 `namedFiles`，特殊文件名单独映射。换图时请换文件名或改用新的提交版本，避免同一地址仍命中旧图。姓名别名在 `src/codex.ts` 中维护。

在场人物优先使用玩家自定义图，其次使用世界书已发布的立绘，再使用图床。打开图鉴会预取已经解锁的立绘。预取每批最多同时加载两张，在浏览器报告省流量或 2G 网络时跳过。支持跨域读取的这批图床图片按完整链接在浏览器缓存 90 天，到期更新失败时沿用上次的有效图片。月姬的原图床只支持浏览器原生图片缓存。玩家上传和受保护的世界书图片不写入这份缓存。

## 作者后台

在服务端的 `.env.local` 中设置 `DISCORD_ADMIN_IDS`，填写一个或多个 Discord 数字用户 ID，用逗号分隔。留空时不开放管理权限。重启应用后重新登录，管理员仍须满足类脑服务器的成员条件。登录后从「世界书管理」进入。普通玩家仍可在「天机预设」管理本地世界书。

1. 从目录选择条目，或点「新增」。在「所属文件夹」输入名称即归类。按文件夹筛选后可重命名、合并或移除该分类。复制的条目默认禁用，避免重复触发。
2. 在「触发规则」配置常驻、主副关键词、概率、位置与扫描深度。内置书保留难度匹配和脚本过滤。修改条目不会同步修改开场白、初始变量或炼丹配方。
3. 在「角色立绘」上传 PNG、JPG 或 WebP，核对与在场角色完全一致的姓名。每个姓名只能绑定一次。玩家本地立绘优先，恢复默认后可看到发布版。已发布的立绘保留在服务器，历史版本仍能使用。
4. 「测试预览」以当前编辑内容、指定开局和内置预设在本机组装提示词，不发起模型请求。玩家的对话历史、自定义预设、概率等可能使实际命中不同。
5. 「保存草稿」写入服务端共享草稿。两位作者同时编辑时，过期的保存会被拒绝，请先导出未保存内容再刷新。「发布」会直接发布当前编辑器中的全部内容，并保留历史版本。勾选内置书的玩家下次生成时自动读取，不改变历史楼层或存档快照。
6. 「版本记录」仅保留最近 5 个版本，含当前发布版。初始 V0 也占一个名额，共享草稿单独保存。打开数据库和发布时会自动清理超出的旧版本。载入旧版后点「发布」即可回滚并生成新版本。需长期保留的版本请提前导出，JSON 只包含条目与图片引用，不含图片文件。

### 部署及备份

**Cloudflare Workers 与 D1**

用 Node.js 24 执行 `npm ci` 和 `npm run build`。运行 `npx wrangler login`，核对 `wrangler.jsonc` 中的 D1 绑定 `DB` 对应自己的数据库。首次从本地 SQLite 迁入空库时，执行 `node scripts/prepare-d1.mjs`，再执行 `npx wrangler d1 execute zhutian-world --remote --file .world-data/initial-d1.sql`。迁移文件包含私人数据，不要提交或放进 dist。

执行 `npx wrangler deploy`。用 Workers Secrets 配置 `DISCORD_CLIENT_ID`、`DISCORD_CLIENT_SECRET`、`DISCORD_ADMIN_IDS`，在 Discord OAuth2 的 Redirects 添加正式 HTTPS 域名下的 `/api/auth/discord/callback`。登录后在正式站点编辑世界书，发布时保留最近五版。后续只需重新构建并部署，勿重跑导入。可运行 `npx wrangler d1 export zhutian-world --remote --output .world-data/cloud-backup.sql` 导出备份。

**Vercel 部署**

使用 Vite 默认构建和 Node.js 24。函数入口为 `api/gate.ts`，由 `vercel.json` 转发登录和世界书接口。生产环境设置 `DISCORD_CLIENT_ID`、`DISCORD_CLIENT_SECRET`、`DISCORD_ADMIN_IDS`，在 Discord 登记正式域名的 `/api/auth/discord/callback`。默认使用 Vercel 的正式域名，也可通过 `DISCORD_REDIRECT_URI` 指定完整 HTTPS 回调地址。请勿将密钥放入 VITE_ 变量或仓库。

在 Production 环境连接私有 Vercel Blob，确认存在 `BLOB_READ_WRITE_TOKEN`。首次初始化前可将停服备份的 SQLite 数据库用 gzip 压缩，作为私有文件上传至 `world/world.sqlite.gz`。迁移只需一次，后续部署请勿覆盖线上数据库。未连接存储时只能使用内置书。Vercel 对单次请求和响应有 [4.5 MB 限制](https://vercel.com/docs/functions/limitations)，请控制世界书 JSON 和单张立绘大小。

线上各实例通过签名 Cookie 验证登录身份，退出时清除浏览器 Cookie。已签发的凭据最长有效 8 小时，修改管理员名单后会按新配置校验权限。浏览器存档按网站域名隔离。

**自建 Node 服务**

在项目根目录运行 Node 服务。首次进入后台时从 `src/card/world.json` 创建 V0，请保留该文件。首次发布前玩家使用随应用构建的内置书，发布后使用服务器版本。生产环境需另外设置管理员环境变量，使用单实例并把 `.world-data/` 挂载到持久化存储。不要将其作为静态目录发布。反向代理需允许 12 MB 请求体。停服后备份整个目录，可恢复发布历史、共享草稿和立绘。浏览器的存档备份不包含这些服务端数据。开发环境与生产环境的数据库彼此独立。运行 `npm run test:world` 在内存中测试权限和版本流程。

## 世界书与提示词

在「天机预设」导入 SillyTavern 世界书和预设 JSON，可同时选择多个文件。选定叙事预设、勾选世界书并应用配置。单项导出使用原版 JSON 结构，导入文件和启用选择都随四表备份保存。

「叙事预设」里的「文风」读取当前预设的浪潮文风条目。选择一项会关闭其他文风，也可选「不指定文风」。选择「自定笔调」后可填写多行文字，切换文风会保留这段内容。点击「保存并应用」后从下一轮生效，同一浏览器里使用该预设的存档共享选择。没有浪潮文风条目的预设不显示此项。

「预览提示词」按当前会话及输入框草稿组装消息。游戏中每次行动或重掷会重新扫描，概率条目的结果可能与预览不同。打开「本层天机推演」可查看当时的预设、触发数和历史预算。

- `src/sillytavern/importer.ts` 提供 `importLorebook`、`exportLorebook`、`importPreset`、`exportPreset`。导入接受 JSON 字符串或对象，导出返回对象。禁用条目和未执行的扩展字段会保留。
- `scanLorebooks(books, input, options)` 默认扫描三轮，含直接匹配。副关键词只在主关键词命中后检查。跨书递归每轮只处理上一轮结束时已有的内容，同一条目每次扫描最多进行一次概率判定。关键词按字面量匹配。
- `assemblePrompt(options)` 支持平铺和按角色分组的 `prompt_order`。可传 `characterId`，未指定时优先选全局组 100001。宏支持 `{{user}}`、`{{char}}`、`{{points}}`、`{{用户面板.灵力}}` 等。变量和格式要求排在最后。预设按启用顺序处理 `setvar`、`getvar`、`random` 和注释宏，临时变量仅对本次组装有效。
- 历史消息按宏展开后的长度从近到远保留，预算为上下文窗口的 80%。内置世界书按剩余预算装入，优先保留所选难度和关键词命中的条目，预留回复空间。未指定分词器时用 UTF-8 字节数加每条 4 的开销保守估算。可提供 `countTokens(message)` 接入目标模型的分词器。

字段和语义参考 [World Info](https://docs.sillytavern.app/usage/core-concepts/worldinfo/) 和 [Prompt Manager](https://docs.sillytavern.app/usage/prompts/prompt-manager/)。

## 在线叙事与流式解析

在「天机预设 → 接口设置」勾选「使用 OpenAI 兼容接口」，填写 Base URL（含服务所需的版本路径）、模型名和 API Key，点击「保存并应用」。连接信息以明文存入当前浏览器同源的 localStorage，不进入预设、存档或四表备份。取消勾选并保存即可清除。浏览器直接向配置的服务发送提示词、命中的世界书内容、对话历史和变量，请使用可信且允许浏览器跨域访问的服务。

- `useSillytavern` 负责组装提示词、请求和最终提交。`useStreamParser` 逐步显示正文及完整选项，收到闭合的变量补丁后更新本轮预览，只有成功完成的回复才提交为新楼层。
- `src/sillytavern/api-router.ts` 的 `createApiRouter(settings).generate(messages, signal, onProgress)` 向基础地址下的 `/chat/completions` 发起请求。支持 SSE 和普通 JSON。流式响应需要收到 `[DONE]` 或正常的 `finish_reason: stop`。等待响应及流式传输默认连续 10 分钟无数据才超时，收到响应头或新数据即重新计时，可手动停止。
- 可选用次接口一次生成总结和变量。次接口失败或返回无效格式时，主接口重试一次总结与变量。停止生成、主请求失败或回退请求失败时，丢弃本轮预览，不提交楼层或分支。
- `src/sillytavern/stream-parser.ts` 的 `StreamTagParser.feed(chunk)` 返回累积正文和已完成的选项行。`finish()` 收尾未闭合的标签。正文为空时使用剔除思考区的原文。模型返回的思考内容在对话中默认折叠，不拼入后续正文历史。浪潮预设的 `<wave_plan>` 采用相同的隔离规则，`<content>` 作为正文，天时与天气可在正文上方展开。
- `<vars>` 接受 JSON 对象，例如 `{"spirit":42,"剧情标记":{"线索":{"旧灯":true}}}`。嵌套对象递归合并，数组和标量整体替换。无效补丁会触发提醒，保留本轮剧情。

## 存档与楼层

在游戏的「存档分支」里选择楼层，可截断重来或另开会话。两种操作都保留选中层。手动存档保存在三个独立槽位，读取槽位会生成新会话。每次选开局进入游戏也会创建会话，之前的进度可在「其他会话与分支」切回。

首次创建 IndexedDB 数据库 `SillyTavernWebDB` 时，自动复制旧版浏览器存档和预设。原 localStorage 键保留，旧分支按各条路径还原。旧数据未记录证道状态时，按未证道处理。

- `src/sillytavern/database.ts` 的 `exportBackupJSON()` 返回 JSON 字符串，`exportAllData()` 返回对象。两者均包含 lorebooks、presets、settings、chats 四表。用 `importAllData(json)` 恢复字符串或对象，事务会完整替换四表。浏览器单独保存的头像、音效偏好和登录状态不在四表内。
- `src/sillytavern/chat.ts` 的 `appendAssistantReply` 接收结算后的数值，将正文、选项、总结、行动与骰点保存在 `parsed`，把该层结算后的完整游戏状态保存在 `variablesAfter`。层间兑换等操作只改变当前变量。
- `truncateChatAt(chat, index)` 与 `branchChat(chat, index, name?)` 使用从零开始的数组下标，返回独立的会话。用 `await saveChat(result)` 持久化。分支可用 `await saveChat(result, source)` 同时保存原会话。界面显示的第 3 层对应下标 2。

启动 Vite 后，在本地页面的浏览器控制台执行以下回归测试。测试使用独立的临时数据库。

```js
await (await import('/tests/floors.browser.ts')).testFloors()
await (await import('/tests/prompts.browser.ts')).testPrompts()
await (await import('/tests/stream.browser.ts')).testStream()
;(await import('/tests/card.browser.ts')).testCard()
;(await import('/tests/wave.browser.ts')).testWave()
```

## React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

