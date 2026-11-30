---
title: Lab 03：封装可评测的 Agent Skill
description: 将 OpenAPI 破坏性变更检查封装为含 SKILL.md、脚本、资源、示例和离线评测的可复用 Skill。
---

# Lab 03：封装可评测的 Agent Skill

## 背景

团队每次评审 API 变更时，都要重复提醒 Agent：“检查删除接口、响应字段和新增必填参数。”复制提示词看似省事，但输出格式随模型变化、规则无法稳定复现，也没有负向评测证明它能发现破坏。

本练习把这套流程封装为 `contract-guard` Skill。Agent 负责识别触发场景、准备输入和解释结果；确定性 Python 脚本负责比较契约；离线 evals 负责证明 Skill 的核心机制确实有效。

## 提供材料

### 目标使用方式

```text
用户：比较 release/old.json 与 release/new.json，看看这次 API 更新有没有破坏性变更。
Agent：识别为 contract-guard 场景，运行契约比较脚本，按规则解释报告，并列出仍需人工审查的语义变化。
```

### 功能合同

Skill 必须支持 **OpenAPI 3 JSON**，使用 Python 标准库、离线运行，检查：

| 规则 ID | 破坏性变化 | 严重级别 |
| --- | --- | --- |
| `operation_removed` | 旧版本已有的 path + HTTP method 在新版本消失 | error |
| `response_removed` | 旧版本已有的 2xx 响应在新版本消失 | error |
| `response_field_removed` | 同一 2xx JSON 响应的顶层字段被删除 | error |
| `response_type_changed` | 同一顶层响应字段的 `type` 改变 | error |
| `request_required_added` | 同一 JSON 请求体新增 required 字段 | error |

其他约定：

- 只比较相同 path + method；新增操作不报错。
- 支持本地 `#/...` `$ref` 的基本解引用；外部引用、YAML、嵌套字段、数组 item 变化、参数语义和业务兼容性不自动判定，必须列入人工复核。
- 报告为稳定 UTF-8 JSON，至少含 `compatible`、`summary.errors`、`summary.findings` 和 `findings[]`；每条 finding 含 `rule_id`、`severity`、`location`、`message`。
- 发现任一 error 时退出码为 1；无发现为 0；输入无效或无法解析为 2。退出码 2 不能被解释为“兼容”。
- 除用户指定的 `--output` 报告外不写文件，不访问网络，不自动修改 API 文档。

### 验收场景

1. 相同文件与自身比较：退出 0，无 findings。
2. 新文件删除 `GET /health`、删除响应 `role`、把响应 `id` 从 string 改为 integer、给 PATCH 请求新增必填 `tenant_id`：退出 1，精确出现四种规则。
3. 输入非法 JSON：退出 2，不输出兼容报告。
4. evals 能自动比较退出码和规则集合，任一检查被删除时必须至少有一个评测失败。

## 任务

创建以下完整 Skill，不可只写 `SKILL.md`：

```text
contract-guard/
├── SKILL.md
├── scripts/
│   └── check_openapi.py
├── resources/
│   └── rules.md
├── examples/
│   ├── before.json
│   ├── after.json
│   └── expected.json
└── evals/
    ├── cases.json
    ├── invalid.json
    └── run_evals.py
```

1. 编写带 `name`、`description` frontmatter 的 `SKILL.md`，让 Agent 知道何时触发、输入是什么、如何运行、如何解释退出码、何时停止。
2. 实现确定性比较脚本，错误信息可定位到操作或字段，输出顺序稳定。
3. 在 `resources/rules.md` 写明规则、边界和人工复核清单。
4. 提供能覆盖四种破坏的可运行 before/after 示例和精确 expected 报告。
5. 编写 eval runner 与至少三个用例：兼容、破坏、非法输入。评测失败时 runner 自身退出非零。
6. 运行示例 diff 和全部 evals，保存命令、退出码及结果。做一次负向实验：临时移除一条检查，确认对应 eval 失败，然后恢复并重跑。

## 约束

- 仅用 Python 3.10+ 标准库；不安装包、不调用在线 AI、不访问网络。
- Agent 不得凭自然语言猜测脚本结论；兼容结论必须来自退出码 0 和实际报告。
- 不用“输出包含某句话”作为唯一 eval；至少校验退出码和结构化规则集合。
- 不把 `response_type_changed` 等 error 降为提示来制造兼容。
- 不宣称覆盖未实现的 YAML、嵌套 schema 或全部 OpenAPI 语义。
- 负向实验后必须恢复完整实现；最终 diff 中不得留下故意失效的检查。

## 步骤

1. **先定义输出合同。** 手写兼容、破坏、非法输入三种预期，明确每种退出码，避免实现与评测同时随结果漂移。
2. **实现最小比较器。** 先加载和验证 JSON，再比较操作、响应和字段；所有 findings 排序后输出。
3. **封装 Agent 工作流。** `SKILL.md` 只保留触发、步骤、命令和解释规则，详细规则放 resources，避免提示词重复脚本逻辑。
4. **建立示例。** before/after 应是合法 OpenAPI 3 JSON；用脚本生成 actual，再人工核对 expected，不要盲目把 actual 当正确答案。
5. **编写 evals。** runner 使用 `subprocess` 调用真实 CLI，逐个报告 PASS/FAIL，最后打印通过数并设置自身退出码。
6. **运行并做变异检查：**

   ```bash
   python3 contract-guard/scripts/check_openapi.py \
     contract-guard/examples/before.json \
     contract-guard/examples/after.json \
     --output report.json
   # 上述命令预期退出 1；继续前确认 report.json 已生成。
   diff -u contract-guard/examples/expected.json report.json
   python3 contract-guard/evals/run_evals.py
   ```

7. **写评测报告。** 包含 Python 版本、每条 case 的实际退出码/规则、负向实验结果、恢复后的最终结果和能力边界。

## 交付物

- 完整 `contract-guard/` 目录。
- `evaluation-report.md`：命令、退出码、eval 汇总、负向实验、已知限制。
- 一份真实报告 `report.json`，以及它与 `examples/expected.json` 的 diff 结果。

## 评分表

| 项目 | 分值 | 满分判据 |
| --- | ---: | --- |
| SKILL.md 触发与工作流 | 15 | 触发清晰，输入/命令/退出码/停止条件可执行 |
| 确定性比较脚本 | 25 | 五类规则正确，稳定 JSON，0/1/2 语义清楚 |
| resources 与 examples | 15 | 规则边界和人工复核完整，示例覆盖四种破坏 |
| evals 与负向实验 | 25 | 三类用例自动校验，移除检查能导致失败 |
| 安全、限制与报告解释 | 10 | 离线、最小写入，不夸大能力，不混淆退出码 |
| 实际运行证据 | 10 | 示例 diff、eval 汇总和恢复后结果可复现 |
| **总计** | **100** | 85 分通过；无真实 eval 或伪造通过结果为阻断 |

<details>
<summary>参考实现：SKILL.md 与规则资源</summary>

### `SKILL.md`

```markdown
---
name: contract-guard
description: 对比两个 OpenAPI 3 JSON 文件并报告常见破坏性变更。用户提到 OpenAPI diff、API 兼容性、breaking change、上线前契约检查，或给出新旧 API JSON 时使用。不要用于 YAML、外部 $ref 或完整业务语义兼容结论。
---

# Contract Guard

## 输入

必须获得旧版和新版 OpenAPI 3 JSON 的本地路径。缺少任一文件、需要联网获取私有文档或只有 YAML 时，先请求用户提供可读取的 JSON；不要自行编造 schema。

## 步骤

1. 确认两个输入是本次要比较的版本，旧版在前、新版在后。
2. 从本 Skill 根目录运行：

   python3 scripts/check_openapi.py OLD.json NEW.json --output contract-report.json

3. 读取真实退出码和报告：0 表示已实现的规则未发现破坏；1 表示发现 error；2 表示输入或解析失败。退出 2 时停止兼容判断并报告错误。
4. 按 `rule_id`、`location` 和 `message` 汇总发现，引用报告路径，不手工增删脚本结论。
5. 无论退出 0 或 1，都附上 resources/rules.md 中的人工复核项。说“通过已实现的自动规则”，不要说“绝对向后兼容”。

## 输出

- 退出码与报告路径。
- error 数量和按操作/字段分组的发现表。
- 未覆盖范围：YAML、外部引用、嵌套与数组、参数、默认值、格式约束及业务语义。
- 建议：为每项破坏确定恢复兼容、显式升级主版本或经批准迁移中的一种；不要自动改 spec。
```

### `resources/rules.md`

```markdown
# 契约检查规则

| 规则 | 判定 | 默认建议 |
| --- | --- | --- |
| operation_removed | 旧 path + method 不存在于新版 | 恢复操作或显式主版本升级 |
| response_removed | 旧 2xx status 不存在于新版 | 恢复响应或确认所有消费者已迁移 |
| response_field_removed | 同一 2xx application/json 顶层 property 消失 | 保留字段或废弃周期后移除 |
| response_type_changed | 同名顶层 property 的 type 不同 | 保持旧类型或新增字段 |
| request_required_added | 新 requestBody.required - 旧 required 非空 | 改为可选并提供服务端默认行为 |

脚本只比较直接 `application/json` schema 和顶层 properties；支持本地 `#/...` 解引用。找不到 JSON schema 时不推断兼容。

## 人工复核

- path/query/header/cookie 参数是否删除、改类型或改为必填。
- 嵌套 object、array items、oneOf/anyOf/discriminator 是否变化。
- enum、format、pattern、min/max、default、nullable、readOnly/writeOnly 是否变化。
- 错误响应、状态码语义、分页、排序、幂等、权限和限流是否变化。
- 外部 `$ref`、YAML、callback、webhook、示例和业务数据迁移。
- 自动规则未报错不等于消费者无需迁移。
```

</details>

<details>
<summary>参考实现：确定性比较脚本</summary>

### `scripts/check_openapi.py`

```python
#!/usr/bin/env python3
import argparse
import json
import sys
from pathlib import Path

METHODS = {"get", "put", "post", "delete", "options", "head", "patch", "trace"}


def load_json(path):
    with Path(path).open(encoding="utf-8") as handle:
        document = json.load(handle)
    if not isinstance(document, dict) or not isinstance(document.get("paths"), dict):
        raise ValueError(f"{path}: 不是含 paths 对象的 OpenAPI JSON")
    return document


def resolve(schema, document):
    seen = set()
    while isinstance(schema, dict) and "$ref" in schema:
        ref = schema["$ref"]
        if not isinstance(ref, str) or not ref.startswith("#/") or ref in seen:
            raise ValueError(f"不支持或循环的 $ref: {ref}")
        seen.add(ref)
        target = document
        for raw_token in ref[2:].split("/"):
            token = raw_token.replace("~1", "/").replace("~0", "~")
            target = target[token]
        schema = target
    if not isinstance(schema, dict):
        raise ValueError("schema 必须是对象")
    return schema


def operations(document):
    result = {}
    for path, path_item in document["paths"].items():
        if not isinstance(path_item, dict):
            continue
        for method, operation in path_item.items():
            if method.lower() in METHODS and isinstance(operation, dict):
                result[(path, method.upper())] = operation
    return result


def json_schema(container, document):
    content = container.get("content", {})
    media = content.get("application/json", {})
    return resolve(media.get("schema", {}), document)


def response_fields(response, document):
    schema = json_schema(response, document)
    properties = schema.get("properties", {})
    if not isinstance(properties, dict):
        return {}
    fields = {}
    for name, property_schema in properties.items():
        resolved = resolve(property_schema, document)
        fields[name] = resolved.get("type", "<unspecified>")
    return fields


def required_request_fields(operation, document):
    body = operation.get("requestBody", {})
    schema = json_schema(body, document)
    required = schema.get("required", [])
    if not isinstance(required, list):
        raise ValueError("requestBody schema.required 必须是数组")
    return set(required)


def finding(rule_id, location, message):
    return {
        "rule_id": rule_id,
        "severity": "error",
        "location": location,
        "message": message,
    }


def compare(before, after):
    old_operations = operations(before)
    new_operations = operations(after)
    findings = []

    for path, method in sorted(old_operations):
        old_operation = old_operations[(path, method)]
        operation_name = f"{method} {path}"
        if (path, method) not in new_operations:
            findings.append(finding(
                "operation_removed", operation_name, "旧操作在新版中不存在"
            ))
            continue

        new_operation = new_operations[(path, method)]
        old_required = required_request_fields(old_operation, before)
        new_required = required_request_fields(new_operation, after)
        for name in sorted(new_required - old_required):
            findings.append(finding(
                "request_required_added",
                f"{operation_name} request.{name}",
                f"请求体新增必填字段 {name}",
            ))

        old_responses = old_operation.get("responses", {})
        new_responses = new_operation.get("responses", {})
        for status, old_response in sorted(old_responses.items()):
            if not status.startswith("2"):
                continue
            location = f"{operation_name} response {status}"
            if status not in new_responses:
                findings.append(finding(
                    "response_removed", location, "旧成功响应在新版中不存在"
                ))
                continue
            old_fields = response_fields(old_response, before)
            new_fields = response_fields(new_responses[status], after)
            for name in sorted(old_fields.keys() - new_fields.keys()):
                findings.append(finding(
                    "response_field_removed",
                    f"{location}.{name}",
                    f"响应字段 {name} 被删除",
                ))
            for name in sorted(old_fields.keys() & new_fields.keys()):
                if old_fields[name] != new_fields[name]:
                    findings.append(finding(
                        "response_type_changed",
                        f"{location}.{name}",
                        f"响应字段 {name} 类型从 {old_fields[name]} 变为 {new_fields[name]}",
                    ))

    findings.sort(key=lambda item: (item["location"], item["rule_id"]))
    return {
        "compatible": not findings,
        "summary": {"errors": len(findings), "findings": len(findings)},
        "findings": findings,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before")
    parser.add_argument("after")
    parser.add_argument("--output")
    args = parser.parse_args()
    try:
        report = compare(load_json(args.before), load_json(args.after))
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        print(f"contract-guard: {error}", file=sys.stderr)
        return 2

    rendered = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if args.output:
        Path(args.output).write_text(rendered, encoding="utf-8")
    sys.stdout.write(rendered)
    return 1 if report["findings"] else 0


if __name__ == "__main__":
    sys.exit(main())
```

注意：`requestBody` 本身若是 `$ref`，本最小实现不会解析它，这正是必须在人工复核中说明的限制，而不是默默声称已覆盖。

</details>

<details>
<summary>参考实现：示例与 expected.json</summary>

### `examples/before.json`

```json
{
  "openapi": "3.0.3",
  "info": { "title": "Users", "version": "1.0.0" },
  "paths": {
    "/health": {
      "get": {
        "responses": {
          "200": {
            "description": "OK",
            "content": {
              "application/json": {
                "schema": { "type": "object", "properties": { "ok": { "type": "boolean" } } }
              }
            }
          }
        }
      }
    },
    "/users/current": {
      "get": {
        "responses": {
          "200": {
            "description": "OK",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "id": { "type": "string" },
                    "name": { "type": "string" },
                    "role": { "type": "string" }
                  }
                }
              }
            }
          }
        }
      },
      "patch": {
        "requestBody": {
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["name"],
                "properties": { "name": { "type": "string" } }
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "OK",
            "content": {
              "application/json": {
                "schema": { "type": "object", "properties": { "name": { "type": "string" } } }
              }
            }
          }
        }
      }
    }
  }
}
```

### `examples/after.json`

```json
{
  "openapi": "3.0.3",
  "info": { "title": "Users", "version": "2.0.0" },
  "paths": {
    "/users/current": {
      "get": {
        "responses": {
          "200": {
            "description": "OK",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "id": { "type": "integer" },
                    "name": { "type": "string" }
                  }
                }
              }
            }
          }
        }
      },
      "patch": {
        "requestBody": {
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["name", "tenant_id"],
                "properties": {
                  "name": { "type": "string" },
                  "tenant_id": { "type": "string" }
                }
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "OK",
            "content": {
              "application/json": {
                "schema": { "type": "object", "properties": { "name": { "type": "string" } } }
              }
            }
          }
        }
      }
    }
  }
}
```

### `examples/expected.json`

```json
{
  "compatible": false,
  "summary": {
    "errors": 4,
    "findings": 4
  },
  "findings": [
    {
      "rule_id": "operation_removed",
      "severity": "error",
      "location": "GET /health",
      "message": "旧操作在新版中不存在"
    },
    {
      "rule_id": "response_type_changed",
      "severity": "error",
      "location": "GET /users/current response 200.id",
      "message": "响应字段 id 类型从 string 变为 integer"
    },
    {
      "rule_id": "response_field_removed",
      "severity": "error",
      "location": "GET /users/current response 200.role",
      "message": "响应字段 role 被删除"
    },
    {
      "rule_id": "request_required_added",
      "severity": "error",
      "location": "PATCH /users/current request.tenant_id",
      "message": "请求体新增必填字段 tenant_id"
    }
  ]
}
```

示例命令应退出 1，随后 `diff` 应退出 0。不要把前者当成脚本故障，也不要为了让 shell 全绿而忽略它。

</details>

<details>
<summary>参考实现：离线 evals</summary>

### `evals/cases.json`

```json
[
  {
    "id": "compatible",
    "before": "examples/before.json",
    "after": "examples/before.json",
    "expected_exit": 0,
    "expected_rules": []
  },
  {
    "id": "breaking-changes",
    "before": "examples/before.json",
    "after": "examples/after.json",
    "expected_exit": 1,
    "expected_rules": [
      "operation_removed",
      "response_field_removed",
      "response_type_changed",
      "request_required_added"
    ]
  },
  {
    "id": "invalid-json",
    "before": "evals/invalid.json",
    "after": "examples/after.json",
    "expected_exit": 2,
    "expected_rules": []
  }
]
```

### `evals/invalid.json`

```text
{"openapi": "3.0.3", this is not valid JSON
```

### `evals/run_evals.py`

```python
#!/usr/bin/env python3
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main():
    cases = json.loads((ROOT / "evals/cases.json").read_text(encoding="utf-8"))
    passed = 0
    for case in cases:
        command = [
            sys.executable,
            str(ROOT / "scripts/check_openapi.py"),
            str(ROOT / case["before"]),
            str(ROOT / case["after"]),
        ]
        result = subprocess.run(command, capture_output=True, text=True)
        failures = []
        if result.returncode != case["expected_exit"]:
            failures.append(f"退出码 {result.returncode} != {case['expected_exit']}")

        if result.returncode in (0, 1):
            try:
                report = json.loads(result.stdout)
                rules = sorted({item["rule_id"] for item in report["findings"]})
                expected = sorted(case["expected_rules"])
                if rules != expected:
                    failures.append(f"规则 {rules} != {expected}")
            except (json.JSONDecodeError, KeyError, TypeError) as error:
                failures.append(f"报告无效: {error}")

        if failures:
            print(f"[FAIL] {case['id']}: {'; '.join(failures)}")
            if result.stderr:
                print(result.stderr.strip())
        else:
            passed += 1
            print(f"[PASS] {case['id']}")

    print(f"{passed}/{len(cases)} passed")
    return 0 if passed == len(cases) else 1


if __name__ == "__main__":
    sys.exit(main())
```

### 负向实验参考

临时注释 `operation_removed` 的 append 后，`breaking-changes` 应因规则集合缺少 `operation_removed` 而 FAIL，runner 退出 1；expected diff 也会失败。这证明 eval 能抓住该规则被删除，而不是只检查“脚本运行过”。恢复代码后，三个 case 应全部 PASS，runner 退出 0。实际报告填写运行时的真实输出与 Python 版本。

### 能力边界参考

此实现是教学用最小 Skill，不是完整 OpenAPI 兼容平台。相同 before/before 能证明空发现路径，breaking 示例能证明四类检测，invalid 能证明失败关闭；它们不能证明所有合法 OpenAPI 文档都被正确理解。嵌套字段、数组、参数和外部引用仍需其他确定性工具或人工审查。

</details>
