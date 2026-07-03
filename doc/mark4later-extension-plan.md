# 📌 Mark4Later — Chrome Extension 开发计划书

> 细粒度「稍后阅读」标记工具 v1.0  
> 从 Userscript 升级为 Chrome Extension 的完整需求与 Roadmap

---

## 一、为什么选 Chrome Extension 而非 Userscript？

| 维度 | Userscript（已实现） | Chrome Extension（推荐） | 优势分析 |
|------|---------------------|------------------------|----------|
| **跨域数据共享** | ❌ 每个域名 localStorage 隔离 | ✅ `chrome.storage` 全局统一 | **核心痛点解决**：一个面板看到所有网站的标记 |
| **自动注入** | ❌ 每次需手动运行脚本 | ✅ Manifest 声明自动注入所有页面 | 打开任意页面即生效 |
| **后台常驻** | ❌ 无后台能力 | ✅ Service Worker 持久运行 | 可全局监听、定时提醒等 |
| **右键菜单** | ⚠️ 需 hack 实现 | ✅ `chrome.contextMenus` 原生支持 | 更自然的标记入口 |
| **Popup 面板** | ⚠️ 注入到每个页面的 DOM | ✅ 独立 Popup 窗口，不污染页面 | 性能更好、体验更干净 |
| **标签页 Badge** | ❌ 不支持 | ✅ 显示未读计数 | 一眼看到有多少待处理 |
| **图标/通知** | ❌ 受限 | ✅ `chrome.notifications` / `chrome.action` | 原生系统级能力 |
| **数据导出** | ⚠️ 手动复制 JSON | ✅ 可集成导入/导出功能 | 数据安全有保障 |
| **分发安装** | ⚠️ 需手动粘贴代码 | ✅ `.crx` / Web Store 一键安装 | 便于分享和团队使用 |
| **权限控制** | 无 | 清晰的 permissions 声明 | 用户明确知道扩展做了什么 |

### 结论：**强烈建议用 Chrome Extension 实现**

---

## 二、产品需求规格（PRD）

### 2.1 核心用户故事

```
作为经常在网上浏览技术文档/论文/长文章的用户，
我希望在阅读时快速标记"想看但下次再看"的内容，
并且以后能在任何页面统一查看和管理这些标记，
精确回到当时标记的页面位置。
```

### 2.2 功能清单

#### P0 — 必须有（MVP）

| # | 功能 | 描述 | 触发方式 |
|---|------|------|----------|
| F01 | **标记选中内容** | 选中文本后标记，记录最底层 HTML 元素 | 快捷键 + 右键菜单 + 悬浮按钮 |
| F02 | **标记悬停元素** | 无选区时标记鼠标下方的元素（二次确认） | 快捷键 + 右键菜单 |
| F03 | **编辑标记信息** | 标记时/后可填写：标题、备注、标签、优先级 | 弹窗表单 |
| F04 | **统一列表视图** | 在 Popup 中查看所有网站的所有标记 | 点击扩展图标 |
| F05 | **搜索过滤** | 按关键词/标签/优先级/域名过滤标记 | 列表顶部搜索栏 |
| F06 | **跳转回原位置** | 点击"跳转"回到标记的页面和元素位置 | 三级降级策略 |
| F07 | **删除标记** | 单条删除 + 批量删除 | 列表操作按钮 |
| F08 | **数据持久化** | 关闭浏览器后数据不丢失 | chrome.storage.local |

#### P1 — 应该有（V1.0 完整版）

| # | 功能 | 描述 |
|---|------|------|
| F09 | **已读/未读切换** | 跳转后自动标已读，也可手动切换 |
| F10 | **Badge 未读数** | 工具栏图标上显示未读标记数量 |
| F11 | **自定义快捷键** | 在设置中修改默认快捷键组合 |
| F12 | **标签管理** | 自动收集所有标签，支持按标签筛选 |
| F13 | **优先级排序** | 高/中/低三级，支持按优先级排列 |
| F14 | **设置页面** | 导出/导入数据、清除数据、快捷键配置 |
| F15 | **高亮闪烁** | 跳转到目标元素时橙色高亮闪烁 3 秒 |

#### P2 — 可以有（未来迭代）

| # | 功能 | 描述 |
|---|------|------|
| F16 | **chrome.storage.sync** | 多设备同步标记数据 |
| F17 | **定期提醒** | Service Worker 定时推送"你有 N 条未读标记" |
| F18 | **截图快照** | 标记时截取元素区域截图保存 |
| F19 | **全文搜索** | 用 IndexedDB 建立全文索引加速搜索 |
| F20 | **分享标记** | 导出为链接/Markdown 分享给他人 |
| F21 | **统计面板** | 每周标记趋势图、最常用标签等 |
| F22 | **移动端适配** | 配合手机端浏览器的扩展支持 |

---

## 三、技术架构设计

### 3.1 整体架构图

```
┌─────────────────────────────────────────────────────┐
│                   Chrome Extension                  │
│                                                      │
│  ┌──────────┐  ┌──────────────┐  ┌────────────────┐ │
│  │  Popup   │  │ Content      │  │  Options       │ │
│  │  (React) │  │ Script       │  │  Page          │ │
│  │          │  │              │  │                │ │
│  │ • 列表    │  │ • 元素捕获   │  │ • 设置         │ │
│  │ • 搜索    │  │ • 高亮效果   │  │ • 导入/导出     │ │
│  │ • 过滤    │  │ • 悬浮按钮   │  │ • 快捷键配置   │ │
│  │ • 操作    │  │ • 选区监听   │  │                │ │
│  └────┬─────┘  └──────┬───────┘  └───────┬────────┘ │
│       │               │                    │        │
│  ┌────▼───────────────▼────────────────────▼───────┐ │
│  │            Background Service Worker           │ │
│  │                                                │ │
│  │  • 数据 CRUD (chrome.storage)                   │ │
│  │  • 右键菜单注册 (contextMenus)                  │ │
│  │  • Badge 计数更新                               │ │
│  │  • 消息路由 (message relay)                     │ │
│  │  • 快捷键全局注册 (commands)                    │ │
│  └────────────────────────────────────────────────┘ │
│                                                      │
│  ┌────────────────────────────────────────────────┐  │
│  │          chrome.storage.local                  │  │
│  │  ┌──────────────────────────────────────────┐  │  │
│  │  │ marks: [ { id, url, title, content, ... }]│  │  │
│  │  │ config: { shortcut, theme, ... }          │  │  │
│  │  └──────────────────────────────────────────┘  │  │
│  └────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

### 3.2 文件结构

```
mark4later-extension/
├── manifest.json              # Manifest V3 配置
├── public/
│   ├── icons/
│   │   ├── icon16.png
│   │   ├── icon48.png
│   │   └── icon128.png
│   └── popup.html             # Popup 入口 HTML
├── src/
│   ├── background/
│   │   └── service-worker.js  # 后台服务：数据/菜单/Badge
│   ├── content/
│   │   ├── content-script.js  # 页面注入：捕获/高亮/悬浮按钮
│   │   └── styles.css         # 内容脚本样式（隔离）
│   ├── popup/
│   │   ├── App.jsx            # React 主组件
│   │   ├── components/
│   │   │   ├── MarkList.jsx   # 标记列表
│   │   │   ├── MarkItem.jsx   # 单条标记卡片
│   │   │   ├── SearchBar.jsx  # 搜索+过滤栏
│   │   │   ├── EditDialog.jsx # 新建/编辑弹窗
│   │   │   ├── Settings.jsx   # 设置面板
│   │   │   └── BatchBar.jsx   # 批量操作栏
│   │   └── hooks/
│   │       └── useMarks.js    # 数据获取 Hook
│   ├── options/
│   │   └── options.html/js    # 设置独立页面
│   ├── shared/
│   │   ├── storage.js         # chrome.storage 封装
│   │   ├── selector.js        # CSS 选择器生成器
│   │   ├── constants.js       # 常量定义
│   │   └── types.js           # 类型定义
│   └── utils/
│       ├── highlight.js       # 高亮闪烁效果
│       └── jump.js            # 跳转定位逻辑
├── package.json
├── vite.config.js             # Vite 构建配置（或多入口 webpack）
├── tsconfig.json              # TypeScript 配置（推荐）
└── README.md
```

### 3.3 数据模型

```typescript
// shared/types.ts

interface MarkItem {
  // === 唯一标识 ===
  id: string;                  // UUID v4
  
  // === 来源信息 ===
  url: string;                 // 完整页面 URL
  domain: string;              // 域名（用于分组）
  page_title: string;          // 页面标题（快照）
  favicon_url?: string;        // 网站 favicon
  
  // === 标记内容 ===
  title: string;               // 用户自定义标题（必填）
  content_text: string;        // 选中的文本内容 / 元素文本
  content_html?: string;       // 元素 outerHTML 快照
  element_tag?: string;        // 目标元素标签名 (P, IMG, DIV...)
  
  // === 定位信息（三级降级）===
  css_selector: string;        // CSS 路径选择器（主策略）
  xpath?: string;              // XPath 备用
  text_anchor: string;         // 文本锚点（模糊匹配）
  scroll_y: number;            // Y轴滚动位置（兜底）
  element_snapshot?: {
    tagName: string;
    id?: string;
    className?: string;
    textContent_preview: string;
  };
  
  // === 用户元信息 ===
  note: string;                // 自由备注
  tags: string[];              // 标签数组
  priority: 'high' | 'medium' | 'low';  // 优先级
  is_read: boolean;            // 已读状态
  
  // === 时间戳 ===
  created_at: string;          // ISO 8601
  updated_at: string;          // 最后修改时间
  read_at?: string;            // 标记已读的时间
}

interface AppConfig {
  shortcut: {
    key: string;               // 默认 's'
    ctrl: boolean;             // true
    shift: boolean;            // true
    alt: boolean;              // false
  };
  theme: 'light' | 'dark' | 'system';
  default_priority: 'high' | 'medium' | 'low';
  highlight_duration: number;  // ms, 默认 3000
  auto_collapse_panel: boolean;
}
```

### 3.4 消息通信协议

```typescript
// Content Script ↔ Background 通信消息类型

type Message =
  | { type: 'CREATE_MARK'; payload: Partial<MarkItem> }
  | { type: 'GET_MARKS'; filter?: MarkFilter }
  | { type: 'UPDATE_MARK'; id: string; payload: Partial<MarkItem> }
  | { type: 'DELETE_MARK'; ids: string[] }
  | { type: 'JUMP_TO_MARK'; id: string }
  | { type: 'GET_BADGE_COUNT' }
  | { type: 'MARK_READ_TOGGLE'; id: string }
  | { type: 'EXPORT_DATA' }
  | { type: 'IMPORT_DATA'; payload: MarkItem[] }
  | { type: 'GET_CONFIG' }
  | { type: 'UPDATE_CONFIG'; payload: Partial<AppConfig> };

// Background → Content Script
type ResponseMessage =
  | { type: 'HIGHLIGHT_ELEMENT'; selector: string; anchor?: string; scrollY?: number }
  | { type: 'SHOW_PIN_BUTTON'; x: number; y: number }
  | { type: 'HIDE_PIN_BUTTON' }
  | { type: 'SHOW_TOAST'; message: string };

// Background → Popup
type PopupMessage =
  | { type: 'MARKS_UPDATED'; marks: MarkItem[] }
  | { type: 'BADGE_UPDATED'; count: number };
```

---

## 四、详细开发 Roadmap

### Phase 0：项目初始化（预计 0.5 天）

- [ ] **P0-01** 初始化项目结构（Manifest V3）
- [ ] **P0-02** 配置构建工具链（Vite + React 或纯 JS）
- [ ] **P0-03** 创建 Extension 图标（16/48/128px）
- [ ] **P0-04** 编写基础 manifest.json（permissions、content_scripts、action）
- [ ] **P0-05** 验证 "Hello World" 级别加载成功（chrome://extensions 加载）

**交付物**：可在 Chrome 中加载的空壳扩展

---

### Phase 1：数据层 + Background（预计 1 天）

- [ ] **P1-01** 实现 `shared/storage.js` — chrome.storage.local CRUD 封装
- [ ] **P1-02** 实现 `background/service-worker.js` 基础框架
- [ ] **P1-03** 实现消息路由中心（chrome.runtime.onMessage）
- [ ] **P1-04** 实现 CREATE_MARK / GET_MARKS / UPDATE_MARK / DELETE_MARK 消息处理
- [ ] **P1-05** 实现 Badge 计数逻辑（未读标记数量 → chrome.action.setBadgeText）
- [ ] **P1-06** 注册右键菜单 `chrome.contextMenus.create`
  - "📌 标记选中内容"
  - "📌 标记此元素"
  - 分隔线
  - "打开 Mark4Later 面板"
- [ ] **P1-07** 注册全局快捷键 `chrome.commands`（默认 Ctrl+Shift+S）

**交付物**：Background 可处理全部数据操作 + 右键菜单可用

---

### Phase 2：Content Script — 页面交互层（预计 2 天）

- [ ] **P2-01** 实现 Selection 监听（mouseup/mouseup → getSelection）
- [ ] **P2-02** 实现 CSS 选择器生成器 `shared/selector.js`
  - ID 优先策略
  - data-testid/data-test 属性策略
  - :nth-of-type 同级区分
  - 唯一性验证 + 降级到完整路径
- [ ] **P2-03** 实现 XPath 备用生成器
- [ ] **P2-04** 实现悬浮 📌 按钮
  - 选中文本时出现在选区右侧
  - 动画弹出效果
  - 点击触发标记流程
- [ ] **P2-05** 实现二次确认弹窗（无选区时的 hover 元素标记）
- [ ] **P2-06** 实现新建/编辑标记的表单弹窗
  - 标题输入（自动填充选中文本前80字）
  - 备注多行文本
  - 标签输入（回车添加 chip，退格删除）
  - 优先级下拉（🔴高/🟡中/🟢低）
  - 来源预览信息展示
- [ ] **P2-07** 实现高亮闪烁效果 `utils/highlight.js`
  - fixed overlay 层（outline + bg）
  - box-shadow 原元素发光
  - 3秒渐隐动画
  - scrollIntoView 平滑滚动
- [ ] **P2-08** 实现跳转定位逻辑 `utils/jump.js`
  - Level 1: querySelector(css_selector)
  - Level 2: TreeWalker 文本匹配 text_anchor
  - Level 3: scrollTo(scroll_y) + 兜底提示
- [ ] **P2-09** Content Script 样式隔离（CSS container / Shadow DOM 可选）

**交付物**：在任何网页上可以标记内容、看到悬浮按钮、跳转时有高亮

---

### Phase 3：Popup UI — 主界面（预计 2 天）

- [ ] **P3-01** 搭建 React Popup 项目结构
- [ ] **P3-02** 实现 MarkList 主列表组件
  - 卡片式布局
  - 虚拟滚动（如果标记很多）
  - 空状态提示
- [ ] **P3-03** 实现 MarkItem 单条卡片
  - 标题（最多2行截断）
  - 内容摘要（灰色小字）
  - 标签 chips + 优先级 badge
  - 时间戳
  - 操作按钮组（跳转/编辑/删除）— hover 显示
  - 已读态样式（半透明+删除线）
  - 复选框（批量选择）
- [ ] **P3-04** 实现 SearchBar 搜索过滤栏
  - 关键词搜索（标题+内容+备注模糊匹配）
  - 优先级筛选下拉
  - 标签筛选（从已有标签中动态生成）
  - 域名筛选（按来源网站分组）
  - 已读/未读筛选
- [ ] **P3-05** 实现 EditDialog 新建/编辑弹窗
  - 复用 Content Script 的表单逻辑
  - 来源信息只读展示
  - 表单验证
- [ ] **P3-06** 实现 BatchBar 批量操作栏
  - 已选数量显示
  - 批量标已读
  - 批量删除（带确认）
  - 取消选择
- [ ] **P3-07** 实现 Settings 设置面板
  - 当前快捷键显示
  - 自定义快捷键捕获
  - 数据统计（总数/存储占用）
  - 导出 JSON 按钮
  - 导入 JSON 按钮（带格式校验）
  - 清除所有数据（危险操作，二次确认）
- [ ] **P3-08** Popup 样式美化
  - 渐变头部（紫蓝渐变 #667eea → #764ba2）
  - 圆角卡片阴影
  - 响应式宽度（360px 固定或自适应）
  - 暗色模式支持
  - 动画过渡

**交付物**：完整的 Popup 管理界面，功能齐全

---

### Phase 4：Options 页面 + 收尾（预计 0.5 天）

- [ ] **P4-01** 创建 options.html/options.js
- [ ] **P4-02** 实现完整设置页面（复用 Popup 的 Settings 组件）
- [ ] **P4-03** 实现数据导入/导出（JSON 格式，含版本号校验）
- [ ] **P4-04** 实现键盘快捷键可视化配置
- [ ] **P4-05** 边缘情况处理
  - SPA 路由变化的 URL 匹配
  - iframe 内的标记限制说明
  - 存储空间不足提示
  - 大量标记的性能优化（分页/虚拟滚动）
- [ ] **P4-06** 编写 README.md 使用文档
- [ ] **P4-07** 打包 .zip 用于分发

**交付物**：可分发的完整 Chrome Extension

---

### Phase 5：测试 + 优化（预计 1 天）

- [ ] **P5-01** 手动测试清单执行
  - [ ] GitHub README 页面：选中文本标记 → 跳转验证
  - [ ] Wikipedia 长文章：多次标记 → 列表过滤 → 批量操作
  - [ ] 图片密集页面：点击图片标记 → 预览信息正确性
  - [ ] SPA 应用（如 Twitter/X）：路由变化后的跳转容错
  - [ ] 右键菜单：选中文本右键 → 标记 → 面板出现
  - [ ] 快捷键：Ctrl+Shift+S → 弹窗 → 填写 → 保存 → 面板更新
  - [ ] Badge 数量：新增标记 → Badge+1 → 标记已读 → Badge-1
  - [ ] 导出/导入：导出 JSON → 清除 → 导入 → 数据恢复
  - [ ] 关闭浏览器重开 → 数据持久化验证
- [ ] **P5-02** 性能优化
  - Content Script 内存泄漏检查
  - 大列表渲染性能（>1000 条标记）
  - Storage 操作防抖
- [ ] **P5-03** 兼容性测试
  - Chrome 最新稳定版
  - Edge (Chromium)
  - Brave (Chromium)

**交付物**：经过测试的稳定版本 v1.0.0

---

## 五、关键技术决策

### 5.1 技术栈选择

| 组件 | 推荐方案 | 替代方案 | 理由 |
|------|----------|----------|------|
| 构建工具 | **Vite + @crxjs/vite-plugin** | webpack + copy-webpack-plugin | Vite 更快，crxjs 对 MV3 支持好 |
| UI 框架（Popup） | **React 18** | Preact / 纯 Vanilla JS | 生态成熟，组件化方便 |
| 样式方案 | **Tailwind CSS** | CSS Modules / Styled Components | 快速开发，体积可控 |
| Content Script | **Vanilla TypeScript** | React（太重） | 注入代码要轻量，不能拖慢页面 |
| 状态管理（Popup） | **Zustand** | Redux / Context | 轻量够用，API 简洁 |
| 存储 | **chrome.storage.local** | IndexedDB | API 简单，5-10MB 够用 |
| 图标 | **自行绘制 SVG → PNG** | Lucide icons | 品牌识别度 |

### 5.2 Manifest V3 关键配置

```json
{
  "manifest_version": 3,
  "name": "Mark4Later — 稍后阅读",
  "version": "1.0.0",
  "description": "细粒度网页内容标记工具，比书签更精确到元素级别",
  "permissions": [
    "storage",
    "contextMenus",
    "activeTab",
    "scripting",
    "notifications"
  ],
  "host_permissions": [
    "<all_urls>"
  ],
  "background": {
    "service_worker": "src/background/service-worker.js",
    "type": "module"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["src/content/content-script.js"],
      "css": ["src/content/styles.css"],
      "run_at": "document_idle"
    }
  ],
  "action": {
    "default_popup": "public/popup.html",
    "default_icon": {
      "16": "public/icons/icon16.png",
      "48": "public/icons/icon48.png",
      "128": "public/icons/icon128.png"
    }
  },
  "commands": {
    "_execute_action": {
      "suggested_key": {
        "default": "Ctrl+Shift+S",
        "mac": "Command+Shift+S"
      },
      "description": "快速标记选中内容"
    }
  },
  "icons": {
    "16": "public/icons/icon16.png",
    "48": "public/icons/icon48.png",
    "128": "public/icons/icon128.png"
  }
}
```

### 5.3 安全与隐私考虑

1. **权限最小化**：只用 `<all_urls>` 注入 content script，不请求不必要的权限
2. **数据本地存储**：所有数据存在用户本地 chrome.storage，不上传任何服务器
3. **无远程依赖**：Content Script 不加载任何外部 CDN 资源
4. **CSP 合规**：遵循 Manifest V3 的严格 Content Security Policy
5. **无追踪**：不含任何 analytics 或 telemetry 代码

---

## 六、与 Userscript 版本的核心差异对照

| 能力 | Userscript (已完成) | Chrome Extension (待开发) | 实现差异 |
|------|---------------------|-------------------------|----------|
| 数据存储 | localStorage（每域隔离） | chrome.storage.local（全局统一） | **完全不同的存储 API** |
| 跨域可见 | ❌ 只能看到当前域的标记 | ✅ 所有域的标记统一在一个面板 | 架构级改变 |
| 注入方式 | 手动运行/粘贴 | Manifest 声明自动注入 | 用户零操作 |
| 右键菜单 | hack 方式（监听 contextmenu） | chrome.contextMenus 原生 API | 更可靠、更美观 |
| Badge | 无法实现 | chrome.action.setBadgeText | 新增能力 |
| Popup | 注入到页面 DOM（Shadow DOM） | 独立扩展 Popup 窗口 | **UI 完全重写** |
| 后台逻辑 | 无 | Service Worker 常驻 | 新增架构层 |
| 消息通信 | 不需要 | chrome.runtime.sendMessage | 新增通信层 |
| 安装分发 | 复制粘贴代码 | .crx / .zip / Web Store | 用户体验质变 |

---

## 七、预估工作量汇总

| Phase | 内容 | 预计时间 | 产出 |
|-------|------|----------|------|
| Phase 0 | 项目初始化 | 0.5 天 | 可加载的空壳扩展 |
| Phase 1 | 数据层 + Background | 1 天 | 数据 CRUD + 右键菜单 + Badge |
| Phase 2 | Content Script | 2 天 | 页面捕获/标记/高亮/跳转 |
| Phase 3 | Popup UI | 2 天 | 完整管理界面 |
| Phase 4 | Options + 收尾 | 0.5 天 | 设置页 + 打包 |
| Phase 5 | 测试 + 优化 | 1 天 | 稳定版本 v1.0.0 |
| **合计** | | **~7 天** | **生产就绪的 Chrome Extension** |

---

## 八、给 Coding Agent 的启动指令模板

```
你是一个资深 Chrome Extension 开发工程师。请根据以下规格开发一个名为 "Mark4Later" 的 Chrome Extension。

## 项目目标
一个细粒度的「稍后阅读」标记工具。用户可以在任意网页上选中文字/图片/元素后一键标记，
记录标题、备注、标签、优先级等信息，并在统一的 Popup 面板中管理所有标记。
支持精确跳转回原始位置。

## 技术要求
- Manifest V3
- React 18 (Popup) + TypeScript + Vite (@crxjs/vite-plugin)
- Tailwind CSS (Popup 样式)
- Content Script 用轻量 Vanilla TS
- chrome.storage.local 持久化
- Zustand (Popup 状态管理)

## 核心文件
详见 /mnt/cos/artifacts/mark4later-extension-plan.md 完整规划文档。

请先读取该规划文档，然后按 Phase 顺序逐步实现。
每个 Phase 完成后输出可加载测试的版本。
```

---

## 九、后续演进方向（V2.0 构想）

- 🔗 **跨设备同步**：chrome.storage.sync + 冲突解决策略
- 📱 **移动端伴侣**：配套的 iOS/Android Share Extension
- 🤖 **AI 摘要**：调用 LLM API 自动生成标记内容的摘要
- 📊 **知识图谱**：基于标签和内容关联构建个人知识网络
- 👥 **团队共享**：标记分享给团队成员（需后端服务）
- 🌐 **Web Clipper 风格**：保存完整页面快照（不只定位）

---

*文档版本：v1.0 | 最后更新：2026-07-02*
