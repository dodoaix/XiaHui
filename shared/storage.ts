import { STORAGE_KEYS, DEFAULT_CONFIG } from './constants';
import type { MarkItem, AppConfig } from './types';

/**
 * chrome.storage.local 的封装层
 * 提供类型安全的 CRUD 操作
 */

function normalizeTags(tags?: string[]): string[] {
  if (!Array.isArray(tags)) return [];
  return Array.from(
    new Set(
      tags
        .map((tag) => tag.trim().replace(/^#+/, '').trim())
        .filter(Boolean)
    )
  );
}

function normalizeMark(mark: MarkItem): MarkItem {
  return { ...mark, tags: normalizeTags(mark.tags) };
}

/** 获取所有标记 */
export async function getAllMarks(): Promise<MarkItem[]> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.MARKS);
  return ((result[STORAGE_KEYS.MARKS] ?? []) as MarkItem[]).map(normalizeMark);
}

/** 保存整个标记列表 */
export async function saveAllMarks(marks: MarkItem[]): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.MARKS]: marks.map(normalizeMark) });
}

/** 新增一条标记 */
export async function addMark(mark: MarkItem): Promise<void> {
  const marks = await getAllMarks();
  marks.unshift(normalizeMark(mark)); // 最新标记放最前面
  await saveAllMarks(marks);
}

/** 更新一条标记 */
export async function updateMark(id: string, payload: Partial<MarkItem>): Promise<void> {
  const marks = await getAllMarks();
  const index = marks.findIndex((m) => m.id === id);
  if (index === -1) throw new Error(`MarkItem not found: ${id}`);
  marks[index] = normalizeMark({ ...marks[index], ...payload, updated_at: new Date().toISOString() });
  await saveAllMarks(marks);
}

/** 删除多条标记 */
export async function deleteMarks(ids: string[]): Promise<void> {
  const marks = await getAllMarks();
  const idSet = new Set(ids);
  const filtered = marks.filter((m) => !idSet.has(m.id));
  await saveAllMarks(filtered);
}

/** 根据 id 获取单条标记 */
export async function getMarkById(id: string): Promise<MarkItem | undefined> {
  const marks = await getAllMarks();
  return marks.find((m) => m.id === id);
}

/** 获取未读标记数量 */
export async function getUnreadCount(): Promise<number> {
  const marks = await getAllMarks();
  return marks.filter((m) => !m.is_read).length;
}

/** 切换已读状态 */
export async function toggleRead(id: string): Promise<void> {
  const marks = await getAllMarks();
  const index = marks.findIndex((m) => m.id === id);
  if (index === -1) return;
  const now = new Date().toISOString();
  marks[index] = {
    ...marks[index],
    is_read: !marks[index].is_read,
    read_at: marks[index].is_read ? undefined : now,
    updated_at: now,
  };
  await saveAllMarks(marks);
}

/** 获取应用配置 */
export async function getConfig(): Promise<AppConfig> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.CONFIG);
  const saved = result[STORAGE_KEYS.CONFIG] as Partial<AppConfig> | undefined;
  return { ...DEFAULT_CONFIG, ...saved, theme: DEFAULT_CONFIG.theme };
}

/** 更新应用配置 */
export async function updateConfig(payload: Partial<AppConfig>): Promise<void> {
  const config = await getConfig();
  const updated = { ...config, ...payload, theme: DEFAULT_CONFIG.theme };
  await chrome.storage.local.set({ [STORAGE_KEYS.CONFIG]: updated });
}

/** 导入数据（全量替换） */
export async function importMarks(marks: MarkItem[]): Promise<void> {
  await saveAllMarks(marks);
}

/** 导出数据 */
export async function exportMarks(): Promise<MarkItem[]> {
  return getAllMarks();
}

/** 清除所有数据 */
export async function clearAll(): Promise<void> {
  await chrome.storage.local.clear();
}

/** 获取所有已有的标签（去重排序） */
export async function getAllTags(): Promise<string[]> {
  const marks = await getAllMarks();
  const tagSet = new Set<string>();
  marks.forEach((m) => m.tags?.forEach((t) => tagSet.add(t)));
  return Array.from(tagSet).sort();
}
