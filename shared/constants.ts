import type { AppConfig } from './types';

/** Storage 键名 */
export const STORAGE_KEYS = {
  MARKS: 'marks',
  CONFIG: 'config',
} as const;

/** 默认配置 */
export const DEFAULT_CONFIG: AppConfig = {
  keybinding: {
    modifier: null,  // 无需功能键，仅按 M 触发
    key: 'm',
  },
  theme: 'mono',
  default_priority: 'medium',
  highlight_duration: 3000,
  auto_collapse_panel: false,
  show_selection_btn: false,
};

/** 功能键选项 */
export const MODIFIER_OPTIONS = [
  { value: null, label: '无' },
  { value: 'ctrl', label: 'Ctrl' },
  { value: 'shift', label: 'Shift' },
  { value: 'alt', label: 'Alt' },
  { value: 'meta', label: '⌘ Command' },
] as const;

/** 优先级显示 */
export const PRIORITY_LABEL: Record<string, { label: string; color: string; icon: string }> = {
  high: { label: '高', color: '#cc2b1d', icon: '高' },
  medium: { label: '中', color: '#666666', icon: '中' },
  low: { label: '低', color: '#666666', icon: '低' },
};

/** 右键菜单 ID */
export const MENU_IDS = {
  MARK_SELECTION: 'mark-selection',
  MARK_ELEMENT: 'mark-element',
  SEPARATOR: 'sep-1',
  OPEN_PANEL: 'open-panel',
} as const;

/** 最大存储标记数量 */
export const MAX_MARKS = 10_000;

/** 单次操作最多影响的标记数 */
export const BATCH_SIZE = 100;
