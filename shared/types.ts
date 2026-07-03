/** 优先级 */
export type Priority = 'high' | 'medium' | 'low';

/** 主题模式 */
export type ThemeMode = 'mono';

/** 快捷键绑定：最多两个按键（功能键+其他） */
export interface Keybinding {
  modifier: 'ctrl' | 'shift' | 'alt' | 'meta' | null; // null = 无需功能键
  key: string; // 空字符串 '' 表示仅功能键触发，否则为单个字符
}

/** 标记数据模型 */
export interface MarkItem {
  // === 唯一标识 ===
  id: string;

  // === 来源信息 ===
  url: string;
  domain: string;
  page_title: string;
  favicon_url?: string;

  // === 标记内容 ===
  title: string;
  content_text: string;
  content_html?: string;
  element_tag?: string;

  // === 定位信息（三级降级）===
  css_selector: string;
  xpath?: string;
  text_anchor: string;
  scroll_y: number;
  element_snapshot?: {
    tagName: string;
    id?: string;
    className?: string;
    textContent_preview: string;
  };

  // === 用户元信息 ===
  note: string;
  tags: string[];
  priority: Priority;
  is_read: boolean;

  // === 时间戳 ===
  created_at: string;
  updated_at: string;
  read_at?: string;
}

/** 过滤条件 */
export interface MarkFilter {
  keyword?: string;
  priority?: Priority;
  tags?: string[];
  domain?: string;
  is_read?: boolean;
}

/** 应用配置 */
export interface AppConfig {
  keybinding: Keybinding;
  theme: ThemeMode;
  default_priority: Priority;
  highlight_duration: number;
  auto_collapse_panel: boolean;
  show_selection_btn: boolean; // 选中文本时显示快捷标记悬浮按钮
}

/** 消息通信协议 */
export type MessagePayload =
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
  | { type: 'UPDATE_CONFIG'; payload: Partial<AppConfig> }
  | { type: 'GET_ALL_TAGS' };

/** 消息响应类型 */
export type MessageResponse<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string };
