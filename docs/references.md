---
title: 参考资料与更新说明
description: 教程引用的官方资料、GitHub项目与内容更新原则。
---

# 参考资料与更新说明

本教程优先引用官方文档和开源项目原始说明。产品页面证明“厂商提供了某项能力”，不等于证明其在所有仓库中都能稳定提升效率。涉及具体配置、可用地区和套餐时，应重新查看最新文档。

## 官方产品与协议资料

- [GitHub Copilot on GitHub.com and GitHub Mobile](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent)：仓库研究、后台实施、测试、PR、审查与自动化。
- [Cursor 自托管云端智能体](https://cursor.com/cn/blog/self-hosted-cloud-agents)：隔离环境、异步任务、代码测试和企业基础设施。
- [OpenAI DevDay 2026 回顾](https://openai.com/zh-Hant/index/devday-2026-recap)：Codex 云端、代码审查、Agents API 与计算机操作。
- [OpenAI dot](https://openai.com/zh-Hant/index/introducing-dots/)：持续型 Agent、主动研究、应用连接和动作审批。
- [Model Context Protocol 文档](https://modelcontextprotocol.io/)：MCP 规范、客户端、服务器和授权。
- [A2A 与 MCP 的授权安全分析](https://aaif.io/blog/designing-secure-authorization-across-a2a-and-mcp)：协议组合、令牌受众、PKCE、日志与凭证保护。

## GitHub 趋势观察项目

以下项目用于理解工程方向，而不是按 Star 数背书：

| 项目 | 观察重点 |
|---|---|
| [backnotprop/plannotator](https://github.com/backnotprop/plannotator) | 计划、Diff、HTML 标注与人工反馈回写 |
| [google-labs-code/stitch-skills](https://github.com/google-labs-code/stitch-skills) | Skill 结构、脚本、资源、示例和跨 Agent 复用 |
| [GoogleChrome/modern-web-guidance-src](https://github.com/GoogleChrome/modern-web-guidance-src) | 按需检索的现代 Web 上下文与旧模式扫描 |
| [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) | 浏览器操作、网络、控制台、DOM、截图和性能诊断 |
| [alibaba/open-code-review](https://github.com/alibaba/open-code-review) | 确定性流水线与 LLM Agent 的混合代码审查 |
| [n8n-io/nod](https://github.com/n8n-io/nod) | 本机个人 Agent、动作审批、Vault、记忆与使用记录 |
| [ag-ui-protocol/ag-ui](https://github.com/ag-ui-protocol/ag-ui) | Agent 到用户应用的事件流、共享状态和人工中断 |

## 内容更新原则

1. **事实与判断分开**：官方能力、第三方数据、作者建议分别表述。
2. **不追逐版本号**：正文聚焦稳定工作流；安装和套餐以官方文档为准。
3. **不唯 Star**：同时观察提交、Release、测试、Issue、安全公告和许可证。
4. **不夸大自主性**：生产变更、支付、账号和对外沟通默认需要人工审批。
5. **记录核查日期**：本轮资料核查与 GitHub 趋势快照日期为 **2026-11-30**。

如发现链接失效或产品行为变化，请通过仓库 Issue 提交来源与复现方式。
