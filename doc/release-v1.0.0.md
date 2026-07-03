# Mark4Later — 发布报告 v1.0.0

> **细粒度「稍后阅读」Chrome 扩展 — 比书签更精确到元素级别**
>
> 发布日期：2026-07-03

---

## 一、项目概览

Mark4Later 是一款面向知识工作者的 Chrome 扩展，核心解决「浏览时发现有价值内容，想留到以后细看」这一高频需求。

与传统的书签或「稍后阅读」工具不同，Mark4Later 不是保存整个页面，而是**精确到页面中的某一段文本、某一个元素**，保存其完整的定位信息，确保日后能精确跳回原文位置。

### 技术栈

| 层面 | 技术 |
|------|------|
| 框架 | WXT (Chrome Extension 现代化框架) |
| UI | React 19 + TypeScript |
| 样式 | 纯 CSS (BEM 命名) |
| 状态管理 | zustand + chrome.storage.local |
| 构建 | Vite 8.1 (via WXT) |
| 浏览器 | Chrome MV3, Firefox (构建支持) |

---

## 二、核心功能

### 1. 元素级标记保存

用户选中网页中的任意文本片段后，通过快捷键一键弹出保存表单，自动提取以下信息：

- **选中文本** — 自动作为标记标题和内容
- **页面来源** — URL、域名、页面标题、favicon
- **元素定位信息** — 多级降级策略（见下文）
- **时间戳** — 创建和更新时间

保存时允许用户自定义：
- 标题（必填）
- 备注（可选）
- 标签（支持联想与多标签）
- 优先级（🔴高 / 🟡中 / 🟢低）

### 2. 多级定位跳转系统

这是本项目的核心技术亮点。跳转时采用**四级降级策略**，逐级尝试，确保兼容各种页面结构：

| 级别 | 方法 | 精度 | 说明 |
|------|------|------|------|
| 1 | CSS 选择器 | 精确 | 使用 `generateSelector()` 生成的路径，优先利用 ID、`data-testid`、唯一 class |
| 2 | XPath | 较精确 | 备用路径方案 |
| 3 | 文本锚点 | 模糊 | 通过 TreeWalker 全文搜索匹配文本片段 |
| 4 | 滚动 Y 坐标 | 粗略 | 兜底方案，滚动到标记时的页面位置 |

CSS 选择器的生成策略同样有优先级：
1. **元素 ID** — 优先使用，如 `#article-123`
2. **data-testid** — 测试属性，如 `[data-testid="post-title"]`
3. **唯一类名路径** — 过滤掉动态类名（`active`、`ng-`、`vue-`等）
4. **nth-of-type 索引路径** — 兜底

### 3. 跳转呼吸高亮

成功跳转到标记位置后，自动执行**呼吸动画高亮**：

- 紫蓝色边框 + 柔和阴影
- 800ms 周期的透明度呼吸效果
- 共呼吸 3 次后自动恢复原始样式
- 平滑滚动到目标元素，视觉反馈清晰

### 4. 弹出面板管理

400×600px 的弹出面板提供完整的标记管理体验：

**顶栏区域：**
- 标题 + 未读计数徽章
- 新建标记按钮、设置入口

**搜索与筛选：**
- 关键词搜索（匹配标题、内容、备注）
- 优先级筛选（高/中/低）
- 已读/未读状态筛选
- 域名筛选
- 标签多选筛选（点击切换，支持大量标签折叠显示）
- 搜索条件组合使用

**标记列表：**
- 卡片式布局，显示标题、摘要、域名、相对时间、标签、优先级图标
- 已读标记自动降低透明度 + 删除线
- Hover 显示操作按钮组（跳转、标已读/未读、编辑、删除）
- 复选框选择支持批量操作

**批量操作栏：**
- 批量标记已读
- 批量删除（带确认）

**编辑/新建弹窗：**
- 编辑标题、备注、标签、优先级
- 新建时自动填充来源信息
- 快捷键 Esc 关闭，Enter 提交

### 5. 右键菜单集成

安装后自动添加右键菜单，支持三种操作：

| 菜单项 | 触发条件 | 行为 |
|--------|----------|------|
| 📌 标记选中内容 | 选中文本后右键 | 弹出保存表单 |
| 📌 标记此元素 | 任意元素上右键 | 捕获 hover 元素文本并弹出保存表单 |
| 打开 Mark4Later 面板 | 扩展图标右键 | 打开弹出面板 |

### 6. 快捷键系统

默认快捷键：**M**（无功能键修饰，选中文本后直接按）

特点：
- 支持自定义功能键：Ctrl / Shift / Alt / ⌘Command
- 支持仅功能键触发
- 输入框/文本域内无法触发
- 保存弹窗打开时屏蔽快捷键
- 首次选择文本超过 5 字符时显示 Toast 提示

可配置的快捷键方案通过设置面板实时调整，支持按键捕获（点击后直接按新的组合键）。

### 7. 标签系统

完整的标签管理体系：

**保存时：**
- 逗号分隔快速输入多个标签（支持中文逗号）
- 回车添加标签
- 联想下拉：根据已有标签模糊匹配
- Tab 键自动补全
- 箭头键导航选择
- Backspace 删除最后一个标签
- 已有标签列表随 localStorage 更新

**筛选时：**
- 顶部显示所有已有标签，点击切换选中
- 多标签「与」逻辑（同时选中多个标签）
- 清除标签筛选按钮

### 8. 数据管理

| 功能 | 说明 |
|------|------|
| 导出 JSON | 导出全部标记为 JSON 文件，包含版本号和导出时间 |
| 导入 JSON | 从 JSON 文件导入，带文件格式校验和二次确认 |
| 清除所有数据 | 双次确认后清空全部 storage |
| 数据统计 | 面板中显示标记总数 |

### 9. SPA 兼容

通过 MutationObserver 监听 URL 变化，自动适配 SPA 应用（如 React、Vue 等单页应用）的路由切换，确保在不同「页面」间都能正常工作。

### 10. 扩展徽章

- 工具图标上自动显示红色未读计数徽章
- 存储变化时自动更新
- 标记已读/删除/新建后即时刷新

---

## 三、架构设计

### 三层架构

```
┌─────────────────────────────────────────────────┐
│                  Content Script                   │
│    (content.ts: 页面交互层，DOM 操作、选区捕获)      │
│  ┌─────────────────────────────────────────────┐  │
│  │            Service Worker (Background)       │  │
│  │  (background.ts: 消息路由、存储操作、右键菜单)  │  │
│  │  ┌─────────────────────────────────────────┐ │  │
│  │  │        chrome.storage.local             │ │  │
│  │  │        (数据持久化层)                     │ │  │
│  │  └─────────────────────────────────────────┘ │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  Popup (React 面板: 数据阅读与管理)                │
│  └─────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘

  消息通信: chrome.runtime.sendMessage / onMessage
  数据协议: MessagePayload 统一消息类型
```

### 共享模块

| 模块 | 职责 |
|------|------|
| `shared/types.ts` | 所有 TypeScript 类型定义（MarkItem、AppConfig、消息协议） |
| `shared/storage.ts` | chrome.storage.local 的 CRUD 封装 |
| `shared/selector.ts` | CSS 选择器/XPath 生成器 |
| `shared/constants.ts` | 常量（Storage Key、默认配置、优先级标签、菜单 ID） |

### 工具模块

| 模块 | 职责 |
|------|------|
| `utils/highlight.ts` | 元素呼吸高亮动画 |
| `utils/jump.ts` | 四级降级跳转定位 |

### Component 架构

| 组件 | 职责 |
|------|------|
| `App.tsx` | 根组件，管理状态、筛选、批量操作 |
| `SearchBar.tsx` | 搜索输入、筛选下拉框、多标签筛选 |
| `MarkItem.tsx` | 单个标记卡片展示、快捷操作 |
| `BatchBar.tsx` | 批量操作底部栏 |
| `EditDialog.tsx` | 新建/编辑标记表单弹窗 |
| `Settings.tsx` | 设置页（快捷键、导出、导入、清除） |
| `useMarks.ts` | 数据管理 Hook（增删改查、配置读取） |

### 消息通信协议

所有组件间通信通过统一的 `MessagePayload` 联合类型定义，支持完整的类型安全：

```
CREATE_MARK / GET_MARKS / UPDATE_MARK / DELETE_MARK
JUMP_TO_MARK / MARK_READ_TOGGLE / GET_BADGE_COUNT
EXPORT_DATA / IMPORT_DATA / GET_CONFIG / UPDATE_CONFIG
GET_ALL_TAGS

Content Script 专用:
TRIGGER_MARK_SELECTION / TRIGGER_MARK_ELEMENT / PERFORM_JUMP
```

---

## 四、数据模型

### MarkItem 结构

```typescript
interface MarkItem {
  id: string;                    // UUID
  url: string;                   // 页面 URL
  domain: string;                // 域名
  page_title: string;            // 页面标题
  favicon_url?: string;          // 网站图标
  title: string;                 // 用户命名的标记标题
  content_text: string;          // 选中/标记的文本内容
  content_html?: string;         // 原始 HTML 片段
  element_tag?: string;          // 元素标签名
  css_selector: string;          // CSS 选择器（主定位）
  xpath?: string;                // XPath（备用）
  text_anchor: string;           // 文本锚点（三级备用）
  scroll_y: number;              // 滚动 Y 坐标（四级兜底）
  element_snapshot?: {           // 元素快照
    tagName: string;
    id?: string;
    className?: string;
    textContent_preview: string;
  };
  note: string;                  // 用户备注
  tags: string[];                // 标签列表
  priority: Priority;            // 高/中/低
  is_read: boolean;              // 已读标记
  created_at: string;            // 创建时间
  updated_at: string;            // 更新时间
  read_at?: string;              // 读取时间
}
```

### AppConfig 结构

```typescript
interface AppConfig {
  keybinding: { modifier, key }; // 快捷键
  theme: ThemeMode;              // 主题（预留）
  default_priority: Priority;    // 默认优先级
  highlight_duration: number;    // 高亮时长
  auto_collapse_panel: boolean;  // 自动折叠面板（预留）
}
```

---

## 五、构建与发布

### 开发

```bash
npm run dev          # Chrome 开发模式
npm run dev:firefox  # Firefox 开发模式
```

### 构建

```bash
npm run build          # 生产构建 → .output/
npm run build:firefox  # Firefox 生产构建
npm run zip            # 打包 zip 用于商店发布
```

### 快捷键

全局快捷键：`Ctrl+Shift+S` (Windows) / `Command+Shift+S` (Mac)

---

## 六、路线图 / 规划方向

- [x] 元素级标记保存
- [x] 多级定位跳转
- [x] 标签系统
- [x] 数据导入导出
- [ ] 暗色主题
- [ ] 阅读列表视图（类似收件箱）
- [ ] 全文搜索（更多字段）
- [ ] 跨设备同步
- [ ] Firefox 商店发布
- [ ] 自定义高亮颜色
- [ ] 快捷键录制 UI 优化
- [ ] 注释/标注模式
- [ ] 集合/文件夹分组

---

## 七、致谢

Mark4Later 使用 [WXT](https://wxt.dev/) 框架构建，基于 [React 19](https://react.dev/) + TypeScript，感谢开源社区的卓越工作。

---

*© 2026 Mark4Later. 细粒度稍后阅读，不止于书签。*
