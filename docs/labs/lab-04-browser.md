---
title: Lab 04：真实 Web 修复与浏览器证据闭环
description: 在 Vite 与 Playwright 驱动的真实浏览器中修复表单输入事件缺陷，保存修复前后截图、trace 和测试证据。
---

# Lab 04：真实 Web 修复与浏览器证据闭环

## 背景

一个登录页对“逐键输入”看似正常，但密码管理器、自动填充和部分辅助输入方式只派发 `input`，不会派发开发者依赖的 `keyup`。结果邮箱和密码已经有值，提交按钮却仍禁用。仅运行函数测试无法证明页面真实行为；本练习要求用 Playwright 驱动 Chromium，完成“复现 → 失败回归 → 最小修复 → 浏览器复验 → 独立审查”的闭环。

## 提供材料

在空目录 `lab-04` 创建以下 fixture。它是一个真实由 Vite 提供、由 Chromium 加载的 Web 页面，不是 DOM 模拟器。

### `package.json`

```json
{
  "name": "browser-evidence-lab",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "test:e2e": "playwright test"
  },
  "devDependencies": {
    "@playwright/test": "^1.51.0",
    "vite": "^6.1.0"
  }
}
```

### `index.html`

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>登录</title>
  </head>
  <body>
    <main>
      <h1>账号登录</h1>
      <form id="login-form">
        <label for="email">邮箱</label>
        <input id="email" name="email" type="email" autocomplete="username" />

        <label for="password">密码</label>
        <input id="password" name="password" type="password" autocomplete="current-password" />

        <button id="submit" type="submit" disabled>登录</button>
        <p id="status" role="status" aria-live="polite"></p>
      </form>
    </main>
    <script type="module" src="/main.js"></script>
  </body>
</html>
```

### `main.js`

```js
const form = document.querySelector('#login-form');
const email = document.querySelector('#email');
const password = document.querySelector('#password');
const button = document.querySelector('#submit');
const status = document.querySelector('#status');

function updateSubmitState() {
  button.disabled = !(email.value.trim() && password.value.length >= 8);
}

// 缺陷：只处理逐键输入，遗漏 input 事件和页面初始状态。
email.addEventListener('keyup', updateSubmitState);
password.addEventListener('keyup', updateSubmitState);

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (button.disabled) return;
  status.textContent = '登录成功';
});
```

### `playwright.config.js`

```js
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 15000,
  expect: { timeout: 2000 },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    browserName: 'chromium',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
});
```

### 缺陷 Issue

```text
WEB-77：密码管理器填充后无法登录
准备：有效邮箱和长度至少 8 位的密码。
实际：脚本/密码管理器直接设置字段并派发 input 后，按钮仍 disabled。
期望：无论逐键输入、粘贴还是自动填充，只要值有效，按钮可用；
无效值不可提交。成功后状态区显示“登录成功”。
非目标：真实后端认证、样式改版、注册/找回密码。
```

## 任务

1. 安装并启动 fixture，在 Chromium 中用 `locator.fill()` 稳定复现。`fill()` 会派发 `input`，不依赖 `keyup`。
2. 保存修复前失败截图、trace 或视频，以及控制台/page error 记录；记录应用版本、URL、浏览器版本和操作步骤。
3. 先添加端到端回归测试并证明它在原实现失败，再修改 `main.js`。
4. 做最小修复，使 `input`、初始状态与原有表单语义一致；不改 HTML 外观，不引入框架或后端。
5. 添加无效密码对照用例，验证短密码不会启用按钮。成功用例断言状态文本，而不只断言按钮可用。
6. 保存修复后成功截图、最终测试报告、退出码和 diff；检查 console 无未捕获异常。
7. 以[独立审查清单](../templates/review-checklist.md)检查证据是否支持结论，明确没有后端请求时 Network 为 N/A 的理由。

## 约束

- 只允许修改 `main.js`、`tests/` 和 `evidence/`；配置问题确需修改时先记录理由。
- 不使用 `force: true` 点击禁用按钮，不删除 `disabled` 属性来制造通过。
- 不把 `page.waitForTimeout()` 当作状态同步；等待按钮、文本等可观察条件。
- 不用 jsdom 或单元测试替代 Chromium，不用设计图代替截图。
- 不收集真实密码；只使用题目提供的虚拟凭据。
- 不修改测试预期来掩盖缺陷，不顺手实现认证 API。

## 步骤

1. **准备环境：**

   ```bash
   npm install
   npx playwright install chromium
   mkdir -p evidence/tests evidence/browser
   set -o pipefail
   ```

2. **编写失败回归。** 新建 `tests/login.spec.js`，通过 `page.goto()`、`fill()` 和 `expect()` 重现 Issue。监听 `pageerror` 并保存错误数组，最后断言为空。
3. **保存 Red 证据：**

   ```bash
   npx playwright test --reporter=line | tee evidence/tests/red.txt
   ```

   Red 运行预期返回非零。`set -o pipefail` 可防止 `tee` 把 Playwright 的失败退出码覆盖为 0；仍需在日志中单独记录真实退出码。失败 artifact 默认在 `test-results/` 下，将本次相关文件复制到 `evidence/browser/`，不要事后伪造。
4. **定位事件链。** 对比 `keyup` 与 `input` 的触发条件，说明为什么手工逐键输入可能掩盖缺陷。
5. **最小修复并复验：**

   ```bash
   npx playwright test --reporter=line | tee evidence/tests/green.txt
   git diff --check
   ```

6. **形成闭环。** 在 `evidence/browser/report.md` 中写修复前后相同操作、DOM 状态、页面文本、截图/trace 路径、console 结果和未验证范围。
7. **复核测试强度。** 临时恢复原事件监听时应只出现目标失败；恢复修复后必须全绿。不要把这一复核过程留下的最终文件弄成旧实现。

## 交付物

```text
lab-04/
├── main.js
├── tests/login.spec.js
└── evidence/
    ├── environment.txt
    ├── diff.patch
    ├── review.md
    ├── tests/
    │   ├── red.txt
    │   └── green.txt
    └── browser/
        ├── before.png
        ├── before-trace.zip
        ├── after.png
        └── report.md
```

若 artifact 的实际扩展名或目录不同，在报告中使用真实路径；不要求为了匹配清单而改名伪造来源。

## 评分表

| 项目 | 分值 | 满分判据 |
| --- | ---: | --- |
| 真实浏览器复现与 Red | 20 | Chromium 中稳定失败，操作、退出码和原始 artifact 完整 |
| 根因与最小修复 | 20 | 准确处理 input 和初始状态，保留表单与校验语义 |
| 回归与负向测试 | 20 | 成功、短密码对照、状态文本和 page error 均有断言 |
| 修复后浏览器证据 | 20 | 相同路径截图/trace、环境和最终结果可核对 |
| Console/Network 与证据真实性 | 10 | 无未捕获异常；无请求时 N/A 理由清楚，无伪造 |
| diff、独立审查与回滚 | 10 | 范围最小，审查有结论，回滚不会靠删测试 |
| **总计** | **100** | 85 分通过；没有真实浏览器验证为阻断 |

<details>
<summary>参考实现、测试与证据解读</summary>

### `tests/login.spec.js` 参考

```js
import { test, expect } from '@playwright/test';

test('自动填充式 input 可启用提交并完成登录', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  const response = await page.goto('/');
  expect(response.status()).toBe(200);

  const button = page.getByRole('button', { name: '登录' });
  await expect(button).toBeDisabled();

  await page.getByLabel('邮箱').fill('ada@example.com');
  await page.getByLabel('密码').fill('correct-horse');
  await expect(button).toBeEnabled();
  await button.click();
  await expect(page.getByRole('status')).toHaveText('登录成功');
  expect(pageErrors).toEqual([]);

  await page.screenshot({ path: 'evidence/browser/after.png', fullPage: true });
});

test('短密码保持禁用且不能显示成功', async ({ page }) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: '登录' });

  await page.getByLabel('邮箱').fill('ada@example.com');
  await page.getByLabel('密码').fill('short');
  await expect(button).toBeDisabled();
  await expect(page.getByRole('status')).toHaveText('');
});
```

原实现应在第一个用例的 `toBeEnabled()` 超时失败，Playwright 根据配置保留失败截图与 trace。第二个用例是负向对照，不足以证明修复；只有两个一起运行才有意义。

### `main.js` 最小修复参考

只替换事件绑定部分，保留其余代码：

```js
// input 同时覆盖逐键、粘贴、密码管理器与脚本触发的值变化。
email.addEventListener('input', updateSubmitState);
password.addEventListener('input', updateSubmitState);
updateSubmitState();
```

根因不是按钮 CSS，也不是 Playwright 太快，而是事件源覆盖不完整。`input` 是字段值变化的统一入口；初始化调用保证已有值与未来事件使用同一状态计算。没有新增 API，也没有改变密码至少 8 位的规则。

### 证据报告应包含的事实

- **Before：** 相同虚拟凭据经 `fill()` 后，两字段有值而按钮仍为 disabled；失败节点为成功用例中的 `toBeEnabled()`。附失败截图与 trace 的真实路径。
- **After：** 按钮 enabled，点击后 `role=status` 文本为“登录成功”；短密码用例仍 disabled 且无成功文本。
- **Console：** 成功用例收集的 `pageerror` 为空。若还收集了 `console.error`，列出实际结果，不要从参考答案照抄。
- **Network：** 页面加载的 document 返回 200；此 fixture 没有认证 API，提交只更新本地状态，因此“登录请求状态”标为 N/A，不能编造一个 200 的登录 API。
- **环境：** 写入 `node --version`、`npx playwright --version`、Chromium 实际版本、OS、URL 和视口。
- **回滚：** 还原 `main.js` 的事件绑定 hunk，保留测试；回归应重新暴露 WEB-77，因此回滚需产品方确认临时限制。

</details>
