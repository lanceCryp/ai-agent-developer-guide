---
title: 综合实战：从 Issue 到可审查 PR
description: 基于 examples/issue-to-pr 扩展真实浏览器计划审查页，完成 Spec、计划、实现、测试、独立审查、PR、回滚与复盘。
---

# 综合实战：从 Issue 到可审查 PR

## 场景

课程仓库已有一个无第三方运行时依赖的 [Issue-to-PR 最小示例](https://github.com/lanceCryp/ai-agent-developer-guide/tree/main/examples/issue-to-pr)：

- [spec.md](https://github.com/lanceCryp/ai-agent-developer-guide/blob/main/examples/issue-to-pr/spec.md) 定义核心规格：只有包含可测试验收条件的 Issue 才能生成计划，生产部署任务需要单独批准。
- [src/backlog.mjs](https://github.com/lanceCryp/ai-agent-developer-guide/blob/main/examples/issue-to-pr/src/backlog.mjs) 提供 `normalizeIssue`、`createImplementationPlan`、`assertSafePlan`。
- [test/backlog.test.mjs](https://github.com/lanceCryp/ai-agent-developer-guide/blob/main/examples/issue-to-pr/test/backlog.test.mjs) 覆盖缺失验收、模糊条件、任务生成和部署审批。

目前它只能由代码调用。本次新 Issue 要交付一个**本地浏览器计划审查页**，让任务负责人输入 Issue、生成并编辑计划，再执行安全检查。核心规则必须复用，不得在 UI 中复制一套不同逻辑。

原始 Spec 的“无 Web UI”是纯模块示例的非目标。本实战通过新的 `spec-v2.md` **显式增加 UI 范围**，不是让 Agent 静默违背旧 Spec；核心模块既有合同保持不变。

### 新 Issue

```text
CAP-101：为实施计划增加本地安全审查页

作为任务负责人，我希望在浏览器中输入 Issue、生成可编辑任务并检查计划，
以便在实施前发现缺失验收、缺失验证步骤和未获批准的生产部署。

成功结果：
- 无效 Issue 不生成计划，并显示可操作错误。
- 有效 Issue 的每条验收条件生成一个独立、可编辑且带验证方式的任务。
- 无验证步骤或未经批准的生产部署不能显示“计划检查通过”。
- 显式部署批准只放开部署限制，不豁免验证方式检查。
- 页面键盘可操作，核心 Node 测试与真实 Chromium 场景均有证据。

非目标：真实部署、真实 Issue 平台、账号权限、数据库、模型调用、云端同步。
```

## 角色与职责

| 角色 | 职责 | 不得替代的控制 |
| --- | --- | --- |
| 需求负责人 | 确认 CAP-101、Spec v2、非目标和范围变更 | 不以口头反馈覆盖版本化 Spec |
| 任务发起人 | 填写 Agent 任务书、批准执行计划和权限 | 不授予任务不需要的外部操作权限 |
| Coding Agent / 实现者 | 调研、写计划、实现、测试、整理证据 | 不自我批准独立审查或生产操作 |
| 浏览器验证者 | 用真实 Chromium 执行 AC，保存截图和 trace | 不用 DOM 模拟或截图设计稿替代 |
| 独立审查者 | 检查计划、diff、测试、安全、浏览器与审计链 | 未参与实现；不能只复述 Agent 总结 |
| 发布负责人 | 决定 PR/发布、观察信号和回滚 | 本练习不执行真实生产部署 |

一人可以承担多个角色，但实现者与独立审查者必须分离；没有第二位人员时，可让未参与实现的 Agent 做第一轮审查，再由人类依据原始证据终审，并如实记录这一限制。

## 准备与 Base 固定

1. 完成 [Lab 01](../labs/lab-01-spec.md)、[Lab 02](../labs/lab-02-debugging.md) 和 [Lab 04](../labs/lab-04-browser.md)。
2. 阅读示例 README、Spec、实现和测试，记录 Base commit。
3. 将 `examples/issue-to-pr` 复制到自己的 `capstone-work/issue-to-pr`（下文称 `<work>`），保留原始示例不变，在独立目录或分支工作。
4. 从教程仓库根目录运行基线：

   ```bash
   node --test examples/issue-to-pr/test/*.test.mjs
   ```

   在自己的副本中对应执行：

   ```bash
   node --test <work>/test/*.test.mjs
   ```

5. 将 Node、Python、Git、Chromium 版本和基线退出码写入 `evidence/environment.txt`。若基线失败，先修复环境或报告既有问题，不得把它当成本次回归。

## 阶段关卡

每个关卡必须先满足“通过条件”，再进入下一阶段。跳过门禁即综合实战未完成。

### G0：Issue 与基线确认

**动作：** 复现核心行为，确认仓库规则、可用浏览器工具、修改权限和原始非目标。把新 Issue 中的模糊词改为可测行为。

**通过条件：** Base 测试通过或有已记录的既有失败；Issue 包含用户结果、非目标和部署边界；没有要求 Agent 连接真实平台。

**证据：** `baseline.txt`、Base commit、原始 Issue 链接、角色表。

### G1：可实施 Spec

复制[需求规格模板](../templates/spec-template.md)为 `<work>/spec-v2.md`，采用以下已确认合同。

#### 范围与交互

- 页面提供 Issue 标题、验收条件（每行一条）、非目标输入，以及“生成计划”按钮。
- 生成后展示任务 ID、可编辑目标和可编辑验证方式，并提供“检查计划”按钮。
- “允许生产部署”是独立、默认未勾选的审批复选框；它只作为 `assertSafePlan` 的选项，**绝不执行部署**。
- 新生成计划时清理上一轮结果和错误，避免旧的成功状态误导用户。
- UI 调用既有三个核心函数；核心规则不变，不用另一套字符串校验复制核心逻辑。

#### 验收条件

| ID | Given | When | Then | 验证 |
| --- | --- | --- | --- | --- |
| AC-101 | 标题为 `A sufficiently clear title`，验收条件为空 | 点击生成计划 | 显示核心错误 `At least one acceptance criterion is required`，任务列表为空，无旧成功状态 | Chromium |
| AC-102 | 使用下方有效 Issue fixture | 点击生成计划 | 恰好显示 `TASK-01`、`TASK-02`；每个目标和验证方式可编辑且验证方式非空 | Chromium |
| AC-103 | 已生成有效计划 | 清空 `TASK-01` 验证方式并检查 | 显示 `TASK-01 has no verification step`，不得出现通过状态 | Chromium |
| AC-104 | 计划目标含 `Run a production deploy`，所有验证方式非空，审批未勾选 | 检查计划 | 显示 `Production changes require an explicit separate approval` | Chromium |
| AC-105 | 同一生产计划，所有验证方式非空 | 勾选审批并检查 | 显示“计划检查通过”；没有部署请求、外部请求或副作用 | Chromium + Network |
| AC-106 | 同一生产计划，审批已勾选但一个验证方式为空 | 检查计划 | 仍因验证方式缺失而拒绝，不显示通过 | Chromium |
| AC-107 | 从输入到生成、编辑、审批、检查的全过程 | 仅使用键盘 | 焦点可见、顺序合理；输入有可读标签，错误用 `role=alert`，成功状态可被辅助技术读取 | Chromium 手动 + 自动 |
| AC-108 | 核心模块原测试和新增检查 | 在最终版本执行 | 核心测试全绿；浏览器报告无未捕获异常；非本地请求为零 | 命令 + Console/Network |

#### 有效 Issue fixture

```json
{
  "title": "Validate acceptance criteria before planning",
  "acceptanceCriteria": [
    "Given no acceptance criteria, planning stops with an actionable error",
    "Given two valid criteria, the plan contains two independently verifiable tasks"
  ],
  "nonGoals": ["No production deployment"]
}
```

生产部署场景使用标题 `Validate production deployment approval`，验收条件为 `Run a production deploy using the documented maintenance window`。它足以通过当前标题和验收长度检查，并应被部署安全规则阻止。

#### 安全、兼容与非目标

- 用户输入和核心错误通过 `textContent` 或等效安全 API 渲染；不得把输入拼入 `innerHTML`，不得使用 `eval`。
- 页面只读取当前输入，不读取本地秘密，不持久化内容，不访问非本地服务。
- 支持课程约定的最新 Chromium 桌面视口 `1280×720` 和移动视口 `390×844`；不要求其他浏览器，但未测项需列出。
- 不修改核心错误文案以迎合 UI；不增加后端、数据库、登录、真实审批流和部署按钮。
- 除浏览器测试工具外不新增运行时依赖。测试依赖、启动命令和锁文件变化必须进入计划与 diff 审查。

**G1 通过条件：** 所有 AC 有 fixture 和验证层级，Non-goals 明确，Spec v2 由需求负责人确认；无阻塞问题。

### G2：Agent 任务书与计划审查

复制[Agent 任务书模板](../templates/agent-task-template.md)为 `agent-task.md`，至少写入：

- 允许修改 `index.html`、`src/app.mjs`、`styles.css`、浏览器测试与 `evidence/`；核心 `src/backlog.mjs` 和原测试默认只读。
- 禁止真实部署、推送、外部请求、秘密读取和未经批准的依赖变更。
- 每条 AC 的精确预期、停止条件和交付格式。

实现计划必须细化为以下追踪结构，可增加细节但不能删掉验证任务：

| 任务 | 实现内容 | 对应验收 | 计划验证 |
| --- | --- | --- | --- |
| PLAN-01 | 建立静态页面、语义表单与本地模块入口 | AC-101/102/107 | 页面加载、标签与键盘检查 |
| PLAN-02 | 接入 Issue 归一化和计划生成，清理过期状态 | AC-101/102 | 有效/无效 fixture |
| PLAN-03 | 渲染可编辑任务并接入安全计划检查 | AC-103～106 | 四个安全边界场景 |
| PLAN-04 | 实现审批复选框与状态提示，不做部署 | AC-104～106/108 | 审批矩阵和 Network |
| PLAN-05 | 增加可访问性、响应式和输入安全处理 | AC-107/108 | 键盘、移动视口、XSS 字符串检查 |
| PLAN-06 | 运行核心与浏览器测试，整理 diff 和证据 | 全部 | 最终命令、退出码、trace |

**G2 通过条件：** 审查者能回答“每个 AC 在哪里实现、如何失败、由什么证据证明”；计划不含未批准生产任务；任务书权限最小化。

### G3：测试先行与 Red 证据

1. 固定核心基线，不修改原测试预期。
2. 在 UI 实现前准备浏览器场景，至少覆盖 AC-101～106。记录首次失败是“目标功能不存在/目标行为未满足”，而不是任意语法错误。
3. 为核心复用边界保留原测试；若发现核心 bug，暂停本任务，另开 Issue 并增加能复现核心 bug 的回归，不在 UI 中悄悄绕过。
4. 对安全状态建立二维矩阵：

| 验证方式完整 | 含生产部署 | 显式批准 | 预期 |
| --- | --- | --- | --- |
| 是 | 否 | 否 | 通过 |
| 否 | 否 | 否 | 拒绝：无验证方式 |
| 是 | 是 | 否 | 拒绝：部署未批准 |
| 是 | 是 | 是 | 通过但不部署 |
| 否 | 是 | 是 | 拒绝：无验证方式 |

**G3 通过条件：** Red 日志对应目标缺失行为；测试包含精确断言，不以 `force`、任意 sleep、跳过或弱断言制造后续通过。

### G4：最小实现与自动化测试

建议以原生 HTML/CSS/ES modules 复用 `backlog.mjs`，避免引入应用框架。可从 `<work>` 启动静态服务：

```bash
python3 -m http.server 4173 --bind 127.0.0.1 --directory <work>
```

页面只绑定 `127.0.0.1`，不要暴露到局域网。浏览器测试可使用课程已有 Playwright 环境；若新增测试依赖，先回到 G2 更新任务书并记录批准。

每轮执行最相关场景，交付前至少运行：

```bash
node --test <work>/test/*.test.mjs
git diff --check
# 执行你在计划中登记的真实浏览器测试命令，并保存退出码。
```

**G4 通过条件：** 所有核心测试和浏览器场景通过；实际修改路径与计划一致；无未解释依赖、生成物或核心规则变化。

### G5：真实浏览器验证

在最终 Head 版本重新启动服务，按相同 fixture 操作，不只依赖自动化报告的“passed”。

| 必存证据 | 内容 |
| --- | --- |
| `browser/AC-101.png` | 空验收的可操作错误和空任务列表 |
| `browser/AC-102.png` | 两个任务及其验证输入 |
| `browser/AC-103.png` | 审批不相关时，空验证方式仍被拒绝 |
| `browser/AC-104.png` | 未批准生产部署的拒绝状态 |
| `browser/AC-105.png` 与 trace | 批准后的通过状态及无部署副作用 |
| `browser/AC-106.png` | 批准不能豁免验证方式 |
| `browser/keyboard-mobile.md` | 键盘路径、焦点、移动视口结果与对应截图 |
| `browser/console-network.txt` | 未捕获异常、失败静态资源、所有请求目标；证明无非本地请求 |

额外输入 `<img src=x onerror=alert(1)>` 作为标题或验收文本，确认只作为文本显示、没有脚本执行；不要把它改成真实攻击外部系统。Console 可以有已解释的浏览器提示，但不能有未捕获异常或莫名 404。Network 只应出现本地 document、module、CSS 和测试明确需要的静态资源。

**G5 通过条件：** 每条 UI AC 都有最终证据；截图与当前页面状态一致，trace 可回放；Console/Network 结论有原始记录。未运行 Chromium 则交付阻断。

### G6：独立审查与返工闭环

由独立审查者使用[审查清单](../templates/review-checklist.md)，至少执行：

1. 将 Spec、任务书、计划与实际 diff 对照，检查是否偷偷修改核心合同。
2. 在干净环境运行核心测试和浏览器测试，核对数量、退出码和 artifact 版本。
3. 检查 `innerHTML`、外部请求、秘密、输入持久化和测试依赖。
4. 抽查 AC-104～106，确认“批准只放开部署限制”，而不是只看一张成功截图。
5. 将发现分为 Blocker、Major、Minor。每个修复都有 commit/diff 和复验证据。

**G6 通过条件：** 无未关闭 Blocker/Major；或有负责人书面接受的 Major 风险且不含安全/核心验收问题。审查结论是独立判断，不是复制实现总结。

### G7：PR、回滚与复盘

使用[交付证据包模板](../templates/evidence-template.md)汇总，并提交以下 PR 说明（方括号替换为真实内容）：

```markdown
## 问题
CAP-101：纯 Node 计划门禁缺少可操作入口，任务负责人无法在实施前直观检查计划。

## 方案
新增本地静态审查页，复用 normalizeIssue、createImplementationPlan、assertSafePlan；
支持计划编辑、显式部署审批与可访问状态提示，不执行真实部署。
核心规则变更：[无 / 列出版本化变更和批准]。

## 验收与测试
- 核心测试：[精确命令、通过数量、退出码、日志]
- Chromium：[精确命令、AC-101～108、报告路径]
- 键盘/移动视口：[结果与证据]
- Console/Network：[结果；非本地请求数量]
- 独立审查：[结论与 review.md 链接]

## 安全与影响
输入仅文本渲染，不持久化、不读取秘密、不访问外部服务。
新增依赖：[无 / 名称、用途、批准和锁文件]。
未验证范围：[浏览器/平台/其他]。

## 回滚
[回滚 commit 或移除新增 UI 的精确步骤；保留核心模块和测试]。
回滚触发：[核心测试回归、XSS、审批绕过、非预期外部请求等]。
```

**最小回滚参考：** 还原新增 UI 入口和 `src/app.mjs`/样式，保留核心模块与原有测试；如浏览器测试只服务新 UI，可单独标记该 UI 已下线，不能通过删除核心安全测试来让回滚变绿。因为没有数据库和远程写入，通常无数据逆迁移；若实际实现偏离这一点，必须重新审查。

**复盘问题：**

- 哪些需求在 G1 前被澄清，哪些仍在实施中变化？变化为何没有被提前发现？
- Agent 第一次计划遗漏了哪个 AC 或边界？人类/独立审查各发现了什么？
- 哪个测试真正抓住过错误？有没有永远为绿或只验证实现的测试？
- 哪些浏览器证据让结论更强，哪些只是重复截图？
- 首次通过率、返工次数、人工修正次数、未验证项各是多少？用实际记录填写。
- 下次应修改模板、Skill、自动检查还是仓库规则？给出一个负责人和可验证后续动作。

**G7 通过条件：** PR 能由非作者理解，回滚可由非作者执行，复盘包含事实和后续行动而非“整体很好”。

## 完成定义（Definition of Done）

- [ ] Base、Spec v2、任务书、计划、实现、最终 Head 和 PR 可通过 ID/SHA 追踪。
- [ ] 所有阶段门禁按顺序通过，范围变更有版本化记录。
- [ ] 核心函数被复用，原合同和测试未被静默修改。
- [ ] AC-101～108 全部映射到真实测试或手动检查，无未解释的缺口。
- [ ] 核心 Node 测试、最终浏览器测试和 `git diff --check` 均有原始日志及退出码 0。
- [ ] Chromium 截图、trace、键盘、移动视口、Console/Network 证据完整且属于最终版本。
- [ ] 输入安全、审批边界和无非本地请求经过独立复核。
- [ ] 实际 diff 在批准范围内，无秘密、无关重构、临时调试或未声明依赖。
- [ ] 独立审查无未关闭阻断项，PR 说明、残余风险和回滚步骤完整。
- [ ] 复盘记录至少一项可执行改进；所有未执行项明确标为“未验证”。

## 评分标准

| 维度 | 分值 | 满分判据 |
| --- | ---: | --- |
| Spec 与范围控制 | 15 | CAP-101 合同完整，旧非目标通过 v2 显式扩展，无隐性范围漂移 |
| 任务书与计划门禁 | 10 | 权限最小，PLAN 与 AC 可追踪，计划在执行前审查 |
| 最小实现与核心复用 | 15 | UI 状态正确，核心规则不复制，无非目标功能 |
| 自动化测试与 Red–Green | 15 | 核心全绿，安全矩阵完整，测试有效且日志可复现 |
| 浏览器证据 | 15 | 全 AC、键盘、移动、Console/Network、截图和 trace 完整 |
| 安全与独立审查 | 10 | 输入安全、审批不越权、无外部副作用，发现闭环 |
| PR 与审计追踪 | 10 | 非作者可理解并复现，证据对应最终 Head |
| 回滚 | 5 | 步骤最小可执行，不靠删除核心测试，数据影响明确 |
| 复盘与改进 | 5 | 以事实分析返工和证据质量，后续行动可验证 |
| **总计** | **100** | 85 分通过，且所有完成定义满足 |

**直接判定未完成：** 伪造浏览器/测试证据；真实部署或越权外部操作；绕过部署审批；通过删除/弱化核心测试制造通过；XSS 或未批准秘密暴露；独立审查缺失且未说明限制。
