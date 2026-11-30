---
title: Lab 02：用回归测试约束根因调试
description: 复现并修复月末订阅日期溢出问题，要求回归测试先红后绿，形成可审查的根因证据。
---

# Lab 02：用回归测试约束根因调试

## 背景

订阅系统使用“加若干自然月”计算下次扣款日。用户反馈：1 月 31 日创建的月付订阅，下次扣款日偶尔跳到 3 月；缩短账期的修复又曾破坏跨年。Agent 很容易把问题归咎于时区，或者只补一个 `if` 让单一样例通过。本练习要求用证据定位机制，以回归测试约束最小修复。

## 提供材料

在空目录 `lab-02` 创建以下三个文件。该 fixture 只使用 Node.js 内置模块，无需安装依赖。

### `package.json`

```json
{
  "name": "billing-date-lab",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test"
  }
}
```

### `src/billing.js`

```js
/**
 * 输入：有效 YYYY-MM-DD（公历，年份 1000–9999）和整数 months。
 * 输出：加减自然月后的 YYYY-MM-DD；目标月较短时取目标月最后一天。
 */
export function addMonths(dateString, months) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}
```

### `test/billing.test.js`

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonths } from '../src/billing.js';

test('普通月份保持日号', () => {
  assert.equal(addMonths('2024-04-15', 1), '2024-05-15');
  assert.equal(addMonths('2024-10-15', -1), '2024-09-15');
});
```

### 缺陷报告与合同

```text
BILL-42：月末扣款日跳月
实际：addMonths('2024-01-31', 1) 返回 2024-03-02。
期望：2024-02-29。
另一实际：addMonths('2023-03-31', -1) 返回 2023-03-03。
期望：2023-02-28。
```

合同就是 `src/billing.js` 的注释：保持原日号；日号不存在时钳制到目标月最后一天。时区固定使用 UTC 计算，不引入本地时区，不新增依赖，不扩展输入校验。

## 任务

1. 运行原测试并建立独立复现，记录实际值与期望值的差异。
2. 写出根因假设及验证方式，解释为什么这不是“UTC 本身错了”。
3. 在修改实现前添加回归测试，至少覆盖：
   - 闰年 1 月 31 日加一个月；
   - 平年 3 月 31 日减一个月；
   - 月末加/减多个月；
   - 跨年正向和反向；
   - `months=0` 时 2 月 29 日不应被改成 3 月日期。
4. 证明新增回归测试在原实现上失败，并保存失败节点。
5. 做最小、通用的修复，运行回归与原测试；不得通过修改期望或跳过测试获得全绿。
6. 输出根因报告、修改文件、命令结果和最小回滚方式。

## 约束

- 只修改 `test/billing.test.js`、`src/billing.js` 和 `evidence/` 中材料，不新增第三方日期库。
- 保持函数签名、UTC 语义、输入合同和返回格式。
- 不用固定 `setHours(12)`、服务器时区或硬编码 31 日特判掩盖问题。
- 不用“当前全绿”替代“测试能在旧实现失败”的证据。
- 不顺手添加输入校验、异常类型或性能缓存；这些不是本 Issue 范围。

## 步骤

1. **建立基线：**

   ```bash
   npm test
   node --input-type=module -e "import {addMonths} from './src/billing.js'; console.log(addMonths('2024-01-31', 1)); console.log(addMonths('2023-03-31', -1));"
   ```

   将命令、Node 版本、输出和退出码写入 `evidence/tests/baseline.txt`。

2. **形成可证伪假设。** 检查 `setUTCMonth` 在“当前日号大于目标月天数”时的溢出行为。可用隔离表达式验证，不要先猜多个根因再大范围改写。
3. **先写回归测试。** 测试名称说明业务规则，断言精确日期。运行 `node --test test/billing.test.js`，保存 Red 输出。
4. **审查测试有效性。** 至少一个用例应因目标溢出失败；同时保留普通月份作为防回归对照。若所有测试在旧代码都绿，说明测试没有抓住缺陷。
5. **实现并比较。** 先移动目标年月的“月”，再决定“日”，不要让 JavaScript Date 先以不存在的日号自动溢出。
6. **全量验证：**

   ```bash
   npm test
   git diff --check
   git diff -- src/billing.js test/billing.test.js
   ```

7. **写根因报告。** 使用“现象 → 最小复现 → 机制 → 修复 → 反例/回归 → 残余风险”的顺序。

## 交付物

```text
lab-02/
├── src/billing.js
├── test/billing.test.js
└── evidence/
    ├── root-cause.md
    ├── diff.patch
    └── tests/
        ├── baseline.txt
        ├── red.txt
        └── green.txt
```

`root-cause.md` 至少包含：根因一句话、证明它不是时区随机性的证据、每个新增用例保护的规则、未覆盖范围。

## 评分表

| 项目 | 分值 | 满分判据 |
| --- | ---: | --- |
| 基线与最小复现 | 15 | 实际/期望明确，命令和退出码可复现 |
| 根因分析 | 20 | 准确解释 Date 溢出，区分日期算法与时区表象 |
| 回归测试与 Red 证据 | 20 | 覆盖要求场景，旧实现确实失败，断言未弱化 |
| 最小通用修复 | 20 | 正负月份、跨年、闰月均正确，无硬编码和依赖 |
| 全量验证与 diff 范围 | 15 | 原测试和新增测试通过，只有允许文件变化 |
| 根因报告与回滚 | 10 | 证据链完整，说明未知和最小逆操作 |
| **总计** | **100** | 85 分通过；修改期望制造全绿为阻断 |

<details>
<summary>参考实现与根因报告</summary>

### 回归测试参考

保留原测试，并添加：

```js
test('闰年月末加一个月钳制到目标月最后一天', () => {
  assert.equal(addMonths('2024-01-31', 1), '2024-02-29');
});

test('平年向前一个月钳制到目标月最后一天', () => {
  assert.equal(addMonths('2023-03-31', -1), '2023-02-28');
});

test('跨越多个短月仍使用原日号', () => {
  assert.equal(addMonths('2024-01-31', 3), '2024-04-30');
  assert.equal(addMonths('2024-05-31', -3), '2024-02-29');
});

test('正负月份可以跨年', () => {
  assert.equal(addMonths('2024-12-31', 1), '2025-01-31');
  assert.equal(addMonths('2024-01-31', -1), '2023-12-31');
});

test('零个月不会令闰日溢出', () => {
  assert.equal(addMonths('2024-02-29', 0), '2024-02-29');
});
```

原实现下，新增用例应出现多处失败；例如首个用例实际为 `2024-03-02`。Red 日志必须保留这些节点，而非只记录最终退出码。

### 最小修复参考

```js
/**
 * 输入：有效 YYYY-MM-DD（公历，年份 1000–9999）和整数 months。
 * 输出：加减自然月后的 YYYY-MM-DD；目标月较短时取目标月最后一天。
 */
export function addMonths(dateString, months) {
  const originalDay = Number(dateString.slice(8, 10));
  const firstOfMonth = new Date(`${dateString.slice(0, 7)}-01T00:00:00Z`);

  // 先以每月都存在的 1 日移动年月，避免 31 日触发 Date 自动溢出。
  firstOfMonth.setUTCMonth(firstOfMonth.getUTCMonth() + months);

  const year = firstOfMonth.getUTCFullYear();
  const month = firstOfMonth.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(originalDay, lastDay);

  return `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
```

这里用 `Date.UTC(year, month + 1, 0)` 获取目标月最后一天；`month + 1` 到 12 时由 Date 正常进入下一年，取第 0 日即目标年末月最后一日。原始日号只参与最后的 `min`，不会先制造不存在的日期。

### 根因报告参考

**根因：** `setUTCMonth` 保留当前日号；当 31 日进入只有 28/29/30 天的目标月时，ECMAScript Date 会把多出的天数顺推到后续月份，而业务合同要求钳制到目标月最后一天。

**证据：** 输入固定带 `Z`，读写都使用 UTC，因此相同输入不会因机器时区变化；实际从 1 月 31 日变为 3 月 2 日恰是 2024 年 2 月只有 29 天的溢出结果。UTC 保证计算环境一致，并不改变“日号溢出”规则。

**修复机制：** 以 1 日计算目标年月，再取 `min(原日号, 目标月最后日)`。同一算法覆盖正负月份和跨年，不需要为 1 月或 31 日写特判。

**验证：** 记录新增测试在旧代码失败的日志；修复后运行 `npm test` 和 `git diff --check`，两者退出码应为 0。实际交付时填写测试总数，不从参考文档抄数字。

**未覆盖：** 非法字符串、非整数月份、1000 年以前和 9999 年以后不在输入合同内，本修复没有扩展校验。超大整数导致的范围问题也未在本 Issue 处理。

**回滚：** 仅还原 `src/billing.js` 的目标 hunk，同时保留回归测试；预期旧缺陷测试重新失败，因此回滚应被视为临时止损并通知相关方，而不是删除测试。

</details>
