# AI Agent 高效开发实战

面向有开发经验的程序员，一套从 Coding Agent 到可验证、可审查、可回滚交付的完整中文教程。

- 在线阅读：<https://lancecryp.github.io/ai-agent-developer-guide/>
- 14 章完整正文
- 4 个带参考答案的分步练习
- 1 个 Issue-to-PR 综合实战
- Spec、Agent 任务书、审查清单和交付证据模板
- 无额外依赖的可运行示例与测试

## 本地运行

要求 Node.js 22+、pnpm 12+。

```bash
pnpm install
pnpm dev
```

## 构建与测试

```bash
pnpm test
pnpm build
pnpm preview
```

站点构建产物位于 `dist/`，推送到 `main` 后由 GitHub Actions 发布到 GitHub Pages。

## 内容原则

规格先行、计划审查、小步变更、证据验收、最小权限、人工负责。教程工具中立，具体产品配置以官方文档为准。

## 许可

- `docs/` 与教程文字：CC BY 4.0。
- `examples/` 与配置示例：MIT。
