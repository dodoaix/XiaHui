import type { MarkItem, MarkFilter } from './types';

/**
 * 公共工具函数
 */

/** 根据过滤条件筛选标记列表 */
export function filterMarks(marks: MarkItem[], filter?: MarkFilter): MarkItem[] {
  if (!filter) return marks;

  return marks.filter((m) => {
    if (filter.keyword) {
      const kw = filter.keyword.toLowerCase();
      const match =
        m.title.toLowerCase().includes(kw) ||
        m.content_text.toLowerCase().includes(kw) ||
        m.note.toLowerCase().includes(kw);
      if (!match) return false;
    }
    if (filter.priority && m.priority !== filter.priority) return false;
    if (filter.tags && filter.tags.length > 0) {
      if (!filter.tags.some((t) => m.tags.includes(t))) return false;
    }
    if (filter.domain && m.domain !== filter.domain) return false;
    if (filter.is_read != null && m.is_read !== filter.is_read) return false;
    return true;
  });
}
