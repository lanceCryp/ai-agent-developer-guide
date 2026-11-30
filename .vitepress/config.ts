import { defineConfig } from 'vitepress'

export default defineConfig({
  srcDir: 'docs',
  outDir: 'dist',
  base: '/ai-agent-developer-guide/',
  lang: 'zh-CN',
  title: 'AI Agent 高效开发实战',
  description: '面向程序员的 AI Agent 教程：从 Coding Agent 到可验证、可审查、可回滚的交付。',
  cleanUrls: true,
  lastUpdated: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/ai-agent-developer-guide/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#5b5bd6' }],
    ['meta', { name: 'keywords', content: 'AI Agent,Coding Agent,程序员教程,MCP,Agent Skills,规格驱动开发' }]
  ],
  markdown: { lineNumbers: true },
  themeConfig: {
    logo: '/logo.svg',
    nav: [
      { text: '教程', link: '/guide/' },
      { text: '练习', link: '/labs/' },
      { text: '综合实战', link: '/capstone/' },
      { text: '模板', link: '/templates/' },
      { text: '参考资料', link: '/references' }
    ],
    sidebar: {
      '/guide/': [
        {
          text: '第一篇：建立正确的 AI 开发方式',
          items: [
            { text: '01 工具与 Agent 发展阶段', link: '/guide/01-landscape' },
            { text: '02 安全的 Agent 开发环境', link: '/guide/02-safe-environment' },
            { text: '03 仓库级上下文工程', link: '/guide/03-context-engineering' }
          ]
        },
        {
          text: '第二篇：完成可靠的日常开发',
          items: [
            { text: '04 规格驱动开发', link: '/guide/04-spec-driven' },
            { text: '05 小步实现与 Diff 审查', link: '/guide/05-small-diffs' },
            { text: '06 调试与遗留代码治理', link: '/guide/06-debugging-legacy' },
            { text: '07 测试与证据驱动验收', link: '/guide/07-testing-evidence' }
          ]
        },
        {
          text: '第三篇：最新的 Agent 工作流',
          items: [
            { text: '08 浏览器与 DevTools MCP', link: '/guide/08-browser-devtools' },
            { text: '09 Agent Skills 工程化', link: '/guide/09-agent-skills' },
            { text: '10 MCP、A2A 与 AG-UI', link: '/guide/10-protocol-stack' },
            { text: '11 云端异步与多 Agent', link: '/guide/11-cloud-multi-agent' }
          ]
        },
        {
          text: '第四篇：生产与团队应用',
          items: [
            { text: '12 确定性流水线＋LLM', link: '/guide/12-hybrid-architecture' },
            { text: '13 评测、观测与成本治理', link: '/guide/13-evaluation-observability' },
            { text: '14 团队 SOP 与安全规范', link: '/guide/14-team-sop' }
          ]
        }
      ],
      '/labs/': [
        {
          text: '分步练习',
          items: [
            { text: '练习总览', link: '/labs/' },
            { text: '练习一：Issue 转 Spec', link: '/labs/lab-01-spec' },
            { text: '练习二：根因调试', link: '/labs/lab-02-debugging' },
            { text: '练习三：封装 Agent Skill', link: '/labs/lab-03-skill' },
            { text: '练习四：浏览器证据闭环', link: '/labs/lab-04-browser' }
          ]
        }
      ],
      '/templates/': [
        {
          text: '可复制模板',
          items: [
            { text: '模板总览', link: '/templates/' },
            { text: '实施规格 Spec', link: '/templates/spec-template' },
            { text: 'Agent 任务书', link: '/templates/agent-task-template' },
            { text: '审查检查清单', link: '/templates/review-checklist' },
            { text: '交付证据包', link: '/templates/evidence-template' }
          ]
        }
      ]
    },
    outline: { level: [2, 3], label: '本页目录' },
    search: { provider: 'local' },
    editLink: {
      pattern: 'https://github.com/lanceCryp/ai-agent-developer-guide/edit/main/docs/:path',
      text: '在 GitHub 上编辑此页'
    },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/lanceCryp/ai-agent-developer-guide' }
    ],
    docFooter: { prev: '上一章', next: '下一章' },
    sidebarMenuLabel: '教程目录',
    returnToTopLabel: '回到顶部',
    darkModeSwitchLabel: '切换外观',
    lastUpdated: { text: '最近更新' },
    footer: {
      message: '文档采用 CC BY 4.0，示例代码采用 MIT 许可。',
      copyright: 'Copyright © 2026 lanceCryp'
    }
  }
})
