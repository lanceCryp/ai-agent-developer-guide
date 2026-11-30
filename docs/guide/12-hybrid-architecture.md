---
title: 确定性流水线与 LLM 混合架构
description: 以代码审查为例，划分规则覆盖、缺陷定位与语义判断的职责，构建可度量的混合流水线。
---

# 确定性流水线与 LLM 混合架构

代码审查既需要“所有变更都跑过检查”的确定性，也需要理解业务不变量的语义能力。可靠方案不是让 LLM 代替编译器和规则引擎，而是让确定性工具负责覆盖与证据，让 LLM 在受约束的上下文里判断、解释和提出候选项。

## 学习目标

- 区分确定性检查、LLM 语义审查和人工裁决的职责。
- 设计从变更采集到门禁决策的可复现代码审查流水线。
- 用 Precision、Recall 和漏审风险选择阈值，而不是追逐“聪明提示词”。
- 通过缓存、分层调用和预算限制控制成本。

## 原理：先建立覆盖，再讨论智能

确定性工具对同一输入应产生可重复结果，适合回答“是否检查过、违反哪条规则、问题在哪一行”。LLM 擅长结合调用关系和业务约束回答“这段逻辑为什么可能错误”，但可能遗漏、幻觉或前后不一致。因此，LLM 输出只是带证据的候选发现，不能清除确定性硬失败，也不能在缺少上下文时给出虚假的安全结论。

例如，空值规则能稳定定位一次可疑解引用；LLM 则可结合“取消任务后不得写入”的不变量，发现异步回调缺少状态检查。前者是规则命中，后者需要代码定位、反例路径和复现建议支撑。

## 职责划分

| 层级 | 适合工作 | 输出 | 不应承担 |
|---|---|---|---|
| 确定性层 | 编译、类型、测试、lint、密钥/依赖/许可证扫描、变更覆盖率 | 标准诊断、规则 ID、文件与行列、退出码 | 开放式业务语义推断 |
| 上下文层 | diff 分析、符号索引、调用链和影响面定位 | 可追踪代码片段、缺失上下文清单 | 修改事实或隐藏失败 |
| LLM 层 | 不变量检查、边界条件、并发与异常路径分析 | 结构化候选发现、反例、信心与未知项 | 宣布全库安全、覆盖硬规则 |
| 人工层 | 需求歧义、高风险变更、误报申诉 | 接受、驳回、修复或豁免及理由 | 无证据“通过” |

## 构建流水线

### 1. 固定输入和检查清单

保存基线与目标提交、仓库策略、依赖锁文件和检查清单。所有工具在隔离环境运行，先收集结果再决定是否调用 LLM。以下策略示例可直接改写：

```yaml
review:
  require_full_deterministic_pass: true
  hard_fail_rules: [compile_error, test_failure, secret_detected]
  required_context: [changed_diff, symbol_definitions, callers, tests]
  high_risk_paths: [auth/**, billing/**, migrations/**]
llm:
  scope: changed_and_impacted_code
  max_candidates_per_hunk: 3
  abstain_when_context_missing: true
  cache_key: [head_commit, policy_hash, context_hash, prompt_hash]
gate:
  high_risk_requires_human: true
  missing_coverage: fail
```

“全量确定性检查”指检查清单全部执行并留下结果，不是只抽查命中的文件。被跳过的测试、无法解析的语言和缺失调用链必须显式标为覆盖缺口。

### 2. 规范化发现并生成审查单元

把不同工具输出归一化为 `rule_id、path、line、severity、message、evidence`，按文件位置和代码指纹去重。语义审查单元优先包含变更块、相关定义、调用者与测试；上下文过大时按调用关系拆分，而非任意截断。每个单元记录来源哈希，避免结果对应错代码。

### 3. 约束 LLM 输出并校验

要求模型只引用提供的代码，输出 `path、line、claim、counterexample、severity、confidence、unknowns`。流水线验证路径和行号存在、证据片段确实来自输入、严重度属于允许枚举；schema 不合法或证据不匹配的结果进入重试或人工队列，不直接成为门禁事实。无足够上下文时必须 `abstain`，并触发补上下文或人工审查。

### 4. 合并结果，门禁只相信可验证事实

以下伪代码展示完整控制流：

```python
def review(change, policy, budget):
    require_unique_commits(change.base, change.head)
    deterministic = run_all_declared_checks(change, policy)
    coverage = build_coverage_report(deterministic, change)

    if coverage.has_unexecuted_required_checks:
        return verdict("blocked", reason="coverage_gap")

    units = build_review_units(change.diff, change.symbol_index)
    candidates = []
    for unit in prioritize(units, change.risk):
        if missing_required_context(unit):
            candidates.append(abstention(unit, "missing_context"))
            continue
        if not budget.can_afford(unit):
            candidates.append(abstention(unit, "budget_exhausted"))
            continue

        key = cache_key(change.head, policy, unit)
        result = cache.get(key) or llm_review(unit, schema=Finding)
        budget.record(result.usage)
        if valid_schema(result) and evidence_is_grounded(result, unit):
            candidates.append(result)
        else:
            candidates.append(abstention(unit, "invalid_evidence"))

    findings = deduplicate(normalize(deterministic) + candidates)
    if deterministic.has_hard_fail or has_blocker(findings):
        return verdict("changes_requested", findings)
    if change.high_risk or has_abstention(candidates):
        return verdict("human_review_required", findings)
    return verdict("automated_checks_passed", findings)
```

`automated_checks_passed` 不等于“无缺陷”，最终合并仍服从仓库责任制度。

## Precision、Recall 与防漏审

设标注数据中的真实问题为阳性：Precision = TP / (TP + FP)，衡量告警中有多少是真问题；Recall = TP / (TP + FN)，衡量真实问题有多少被发现。提高阈值通常减少误报，却可能增加漏审；降低阈值则增加噪声和审查成本。二者必须按缺陷类别、风险路径和代码语言分别测量，不能只报告总体平均分。

防漏审采用多层策略：确定性规则全量执行；高风险文件默认人工审查；LLM 弃权不等于通过；保留未检查单元列表；定期把线上缺陷和人工新增发现转成回归样本。对误报可设带期限、所有者和理由的规则豁免，但不能让 LLM 自行豁免。若样本不足，应报告“未知”，而不是宣称高 Recall。

## 成本控制

先让编译、规则和索引缩小语义分析范围，但不得跳过全量硬检查。按风险排序审查单元，对重复代码指纹、相同提交和策略哈希复用缓存；短发现直接由规则解释，只有跨函数语义问题使用更大上下文。为单 PR 设置最大单元数、Token 和费用预算，耗尽后保留已完成结果并转人工，禁止静默丢弃剩余范围。质量评估要同时比较每个成功审查的成本、时延和漏审，而非只比较模型调用价格。

## 常见错误

- **把 LLM 当规则引擎**：同一问题反复询问，结果仍不可复现。
- **只给 diff 不看调用链**：模型容易对跨文件不变量作出武断结论。
- **用高 Precision 掩盖低 Recall**：告警很少，却漏掉关键缺陷。
- **预算耗尽即通过**：未审查范围没有进入门禁状态。
- **证据不回验**：模型引用了不存在的行号或函数也照常阻断。

## 练习

为一个包含空值、并发取消和跨函数状态变更的历史 PR 建立至少二十条标注样本，分别运行纯规则与混合审查。计算分类 Precision、Recall，记录弃权与覆盖缺口；再为预算耗尽和高风险路径各写一条测试，证明结果不会自动通过。

## 验收清单

- [ ] 所有确定性检查均执行并保留标准诊断和覆盖报告。
- [ ] LLM 的每条发现都有可回验定位、反例与未知项。
- [ ] 硬规则失败、上下文缺失、弃权和预算耗尽都不会被静默放行。
- [ ] 按缺陷类别评估 Precision 与 Recall，并跟踪漏审样本。
- [ ] 缓存键包含代码、策略、上下文和提示词哈希。
- [ ] 高风险变更始终需要具备责任能力的人工审查。
