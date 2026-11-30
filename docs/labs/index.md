---
title: 练习导航与完成规则
description: 四个递进练习的学习顺序、环境准备、交付方式与统一验收规则。
---

# 练习导航

《AI Agent高效开发实战：从Coding Agent到可控交付》的练习不以“让 Agent 写出代码”为终点，而以“另一位工程师能复核并安全接手”为终点。每项练习都包含可复现材料、明确交付物和参考答案；先独立完成，再展开答案对照。

## 学习顺序

| 顺序 | 练习 | 核心能力 | 主要交付物 | 建议用时 |
| --- | --- | --- | --- | --- |
| 1 | [Lab 01：把模糊 Issue 变成可验收 Spec](./lab-01-spec.md) | 区分事实与假设，定义范围、边界和验收 | 可实施 Spec、验收矩阵、澄清记录 | 60–90 分钟 |
| 2 | [Lab 02：用回归测试约束根因调试](./lab-02-debugging.md) | 先复现、再定位、以 Red–Green 证明修复 | 根因报告、回归测试、最小修复、测试日志 | 90–120 分钟 |
| 3 | [Lab 03：封装可评测的 Agent Skill](./lab-03-skill.md) | 把流程、确定性脚本、资源和评测封装为能力 | 完整 Skill、示例、离线 evals、评测报告 | 120–180 分钟 |
| 4 | [Lab 04：真实 Web 修复与浏览器证据闭环](./lab-04-browser.md) | 用真实浏览器建立修复前后证据链 | 回归测试、修复、截图、trace、浏览器报告 | 90–120 分钟 |
| 5 | [综合实战：Issue-to-PR](../capstone/index.md) | 串联规格、计划、实现、独立审查与回滚 | 完整交付证据包与 PR 说明 | 半天至一天 |

Lab 01 是后续工作的规格基础；Lab 02 和 Lab 03 可分别强化调试与能力封装，但不要跳过 Lab 04 直接进入综合实战。每个练习的 fixture 都独立于课程文档，按该页“提供材料”在单独工作目录中创建。

## 环境准备

### 必需工具

| 工具 | 建议版本 | 用途 | 检查命令 |
| --- | --- | --- | --- |
| Git | 2.40 或更高 | diff、版本与证据对应 | `git --version` |
| Node.js | 20 或更高 | 内置测试、Vite、Playwright | `node --version` |
| npm | 10 或更高 | 练习依赖安装 | `npm --version` |
| Python | 3.10 或更高 | Skill 脚本与离线评测 | `python3 --version` |
| Chromium | 由 Playwright 安装 | 真实浏览器验证 | `npx playwright --version` |

还需要一个支持读取文件、执行终端命令和展示 diff 的 Coding Agent。Agent 产品不限，但你必须能检查它实际修改的文件与执行的命令。不要用 Agent 的口头总结替代工具结果。

### 一次性检查

```bash
git --version
node --version
npm --version
python3 --version
```

Lab 04 首次使用时，在该练习目录执行：

```bash
npm install
npx playwright install chromium
```

安装依赖会访问包 registry；在公司网络中按组织镜像和供应链规则执行。若环境完全离线，可完成 Lab 01–03，但 Lab 04 必须标记“浏览器未验证”，不能凭代码推断通过。

### 推荐工作目录

```text
agent-course-work/
├── lab-01/
│   └── spec.md
├── lab-02/
│   ├── package.json
│   ├── src/
│   ├── test/
│   └── evidence/
├── lab-03/
│   ├── contract-guard/
│   └── evaluation-report.md
├── lab-04/
│   ├── ...练习 fixture...
│   └── evidence/
└── capstone/
    └── evidence/
```

每个可运行练习单独初始化 Git 仓库，便于确认变更范围：

```bash
git init
git status --short
```

是否提交由你自行决定；不要让 Agent 未经确认执行 `git commit`、`git push`、依赖升级或清理命令。

## 统一完成规则

### 1. 交付前必须满足

- **范围可核对：** 列出实际修改文件，解释每一处与任务的关系，不包含无关重构。
- **验收可追踪：** 每个验收条件都映射到测试、浏览器记录或人工检查；没有映射即未完成。
- **结果可复现：** 记录精确命令、运行环境、退出码和原始日志路径，而非只写“测试通过”。
- **缺陷有回归证明：** Lab 02 和 Lab 04 必须证明新增测试在原实现上失败、修复后通过。
- **Web 有真实证据：** UI 修复必须使用真实浏览器；DOM 单元测试、截图设计稿或 Agent 描述均不能替代。
- **未知如实保留：** 未执行、环境失败和残余风险单独列出，不得补造日志、截图或审查结论。
- **交付可回滚：** 说明最小逆操作和数据/兼容性影响。

### 2. 推荐证据结构

```text
evidence/
├── environment.txt
├── spec.md
├── plan.md
├── diff.patch
├── tests/
│   ├── red.txt
│   ├── green.txt
│   └── full.txt
├── browser/
│   ├── before.png
│   ├── after.png
│   └── report.md
└── review.md
```

直接复制[交付证据包模板](../templates/evidence-template.md)作为总索引；缺陷任务同时参考[独立审查清单](../templates/review-checklist.md)。

### 3. 评分与通过线

每项练习满分 100，按该页评分表计分：

- **85–100：** 通过，可进入下一练习。
- **70–84：** 有条件通过，补齐列出的证据后再继续。
- **低于 70：** 重做对应阶段，不要只润色最终报告。
- **阻断条件：** 无论总分多少，出现伪造证据、删除/弱化测试以制造通过、未声明的越权操作、关键安全缺陷或核心验收未通过，均判定未完成。

### 4. 对照参考答案的方式

1. 先保存自己的版本和证据，再展开 `<details>` 中的参考答案。
2. 对照“需求是否遗漏、测试是否真能失败、证据是否支持结论”，不要求逐字一致。
3. 若采用不同方案，补充取舍和至少一个反例；不能用“Agent 这样说”作为正确性依据。
4. 修订后重新运行受影响检查，并更新证据对应的版本。
