<div align="center">

<img src="assets/hero-card.svg" alt="prstoryboard — 把任意 Diff 变成可交互的 PR 故事板" width="100%" />

<p>
  <img src="assets/badge.svg" alt="prstoryboard 风险徽章" />
  <a href="https://github.com/yokelyaooooo/prstoryboard/actions"><img src="https://img.shields.io/badge/Node-%3E%3D20-38bdf8?style=flat-square&amp;labelColor=070d14" alt="Node >= 20" /></a>
  <a href="#零依赖与安全保障"><img src="https://img.shields.io/badge/%E8%BF%90%E8%A1%8C%E6%97%B6%E4%BE%9D%E8%B5%96-0-34d399?style=flat-square&amp;labelColor=070d14" alt="零运行时依赖" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/%E5%BC%80%E6%BA%90%E5%8D%8F%E8%AE%AE-MIT-f59e0b?style=flat-square&amp;labelColor=070d14" alt="MIT 协议" /></a>
</p>

**将任意 `git diff`、分支对比、提交范围或 `.patch` 文件转化为交互式可视化 PR 故事板——零 API Key、零云端、100% 本地静态分析。**

[English](README.md) · [简体中文](README.zh-CN.md)

</div>

---

## 为什么做 `prstoryboard`？

在 AI 编码普及的 2026 年，一个 PR 动辄横跨数据库迁移、类型定义、核心逻辑、API 路由、UI 组件、测试与 CI 配置。按**字母序**阅读文件会让审查者陷入严重的认知过载（PR Fatigue）。

`prstoryboard` 在本地用纯静态分析解决这一痛点：

- **逻辑阅读顺序（章节化叙事）** — 自动按 `数据与类型 → 核心逻辑 → 接口与路由 → UI 视图 → 测试验证 → 配置与基建 → 文档说明` 分章，并在章节内按局部依赖拓扑排序，被依赖的文件永远先读。
- **交互式模块影响图（SVG）** — 自动提取跨文件 `import`、测试覆盖（`test-covers`）与 SQL 迁移关联（`migration-feeds`），按风险等级着色；点击节点即可直达对应章节与 diff。
- **风险与注意力热力图（0–100）** — 自动标出导出签名破坏性变更、核心逻辑缺配套测试、破坏性 SQL 迁移、鉴权/加密敏感改动、遗留 `console.log`/`debugger`/`TODO`、吞异常空 `catch`、`.env`/CI 权限扩大、高变动热点文件与超大 PR 警告。
- **智能审阅耗时与检查清单** — 基于 hunk 复杂度与风险权重（而非简单行数）估算审阅分钟数，自动生成可持久化到 `localStorage` 的审查清单，支持一键复制 Markdown PR 审查意见。
- **Midnight Blueprint 工程蓝图报告** — 生成单个完全离线的自包含 HTML 文件（`#070d14` 暗色蓝图 + 青色/琥珀高亮，支持一键切换 **Daylight Vellum** 浅色图纸主题），支持快捷键（`←` / `→` 切章、`V` 统一/分栏 diff、`A` 全部章节、`T` 切换主题）。

---

## 交互演示

<div align="center">
  <img src="assets/demo.gif" alt="prstoryboard 交互式章节导览演示" width="96%" />
</div>

### 引导式故事模式与模块影响图

<img src="assets/demo-story.png" alt="引导式故事模式与模块影响图" width="100%" />

### Diff 查看器、风险热力图与交互清单

<img src="assets/demo-diff.png" alt="Diff 查看器、风险提示与审查清单" width="100%" />

---

## 快速开始

直接通过 Release 安装包运行（无需克隆仓库）：

```bash
npx --yes https://github.com/yokelyaooooo/prstoryboard/releases/download/v0.1.0/prstoryboard-0.1.0.tgz --demo --html storyboard.html
```

或者从源码构建运行：

```bash
git clone https://github.com/yokelyaooooo/prstoryboard.git
cd prstoryboard
npm install
npm test
node dist/cli.js --demo --html storyboard.html
```

### 常用命令

```bash
# 自动检测当前工作区 diff -> 暂存区 -> HEAD~1..HEAD -> HEAD
npx prstoryboard

# 对比分支范围并导出交互式 HTML 故事板
npx prstoryboard main..HEAD --html storyboard.html

# 解析独立 .patch 文件并生成 GitHub PR 描述摘要
npx prstoryboard changes.patch --markdown pr-summary.md

# 导出 1200x630 英雄卡片 SVG、紧凑徽章 SVG 与 JSON 数据
npx prstoryboard --demo --svg hero-card.svg --badge badge.svg --json report.json

# 在 CI 中拦截高危或严重风险 PR（命中返回退出码 2）
npx prstoryboard main..HEAD --fail-on-risk high
```

---

## CLI 参数说明

| 参数 | 说明 |
| --- | --- |
| `[range\|patch-file]` | Git 提交范围（如 `main..HEAD`）、`staged`/`--cached` 或 `.patch` 文件路径 |
| `--demo` | 使用内置的 9 文件全栈计费/Webhook 重构演示 diff |
| `--title <text>` | 覆盖报告中显示的 PR 标题 |
| `--html <file>` | 输出单个完全离线的交互式 HTML PR 故事板 |
| `--svg <file>` | 输出 `1200×630` 蓝图风 PR 故事板卡片 SVG |
| `--badge <file>` | 输出紧凑型风险与耗时徽章 SVG |
| `--markdown <file>` | 输出可直接粘贴的 GitHub PR 摘要 Markdown（支持 `--md` 别名） |
| `--json [file]` | 输出 JSON 报告到指定文件；省略路径则直接输出到 stdout |
| `--fail-on-risk <level>` | 当整体风险达到 `high` 或 `critical` 时以退出码 `2` 失败 |
| `--no-color` | 禁用终端 ANSI 彩色输出 |
| `-v, --version` | 显示版本号并退出 |
| `-h, --help` | 显示帮助信息并退出 |

---

## 内置风险检测规则

| 类别 | 检测内容 |
| --- | --- |
| `breaking-export` | 删除公开导出或修改导出函数/类/接口/类型签名（支持 TS/JS、Python、Go、Rust） |
| `missing-test` | 核心逻辑改动但 diff 中缺少导入或同名配套测试文件 |
| `data-migration` | SQL 迁移、`ALTER TABLE` 以及破坏性 `DROP` / `TRUNCATE` / `DELETE FROM` |
| `security-auth` | 鉴权/加密/Webhook 验签改动、SQL 模板拼接、`eval` / `innerHTML` / `child_process` 危险调用 |
| `debug-hygiene` | 新增 `console.log`、`console.debug`、`debugger`、`fmt.Println`、`dbg!`、`TODO`、`FIXME`、`HACK` |
| `swallowed-error` | 空 `catch {}`、`.catch(() => {})`、`except: pass` 静默吞异常 |
| `env-secret` | `.env*` 修改及环境变量读取依赖（`process.env.*`、`os.environ` 等） |
| `infra-lock` | GitHub Actions 工作流（含 `write-all`/`contents: write` 高权限检查）、Dockerfile、锁文件 |
| `hotspot` | 高变动热点文件（改动 >= 80 行、>= 4 个 hunk 或占总变动 >= 30%） |
| `pr-size` | 大型（>= 400 行 / >= 12 文件）与巨型（>= 800 行 / >= 20 文件）PR 疲劳预警 |

---

## 零依赖与安全保障

- **零运行时依赖** — 仅依赖 Node.js 内置模块（`node:fs`、`node:path`、`node:child_process`）。
- **零联网 / 零云端** — 生成的 HTML 故事板不包含任何外部脚本、CDN 或远程字体请求。
- **XSS 防护** — 内嵌 JSON 通过 `safeJsonForScript` 转义 `<`、`>`、`&`、`\u2028`、`\u2029`；所有 HTML/SVG 文本严格转义。
- **安全调用 Git** — 全程使用 `execFileSync` 参数数组调用 `git`，杜绝命令注入。

---

## 参与贡献与开源协议

- 欢迎贡献：请参阅 [CONTRIBUTING.md](CONTRIBUTING.md)。
- 安全漏洞反馈：请参阅 [SECURITY.md](SECURITY.md)。
- 基于 [MIT 协议](LICENSE) 开源 © 2026 [yokelyaooooo](https://github.com/yokelyaooooo/prstoryboard)。
