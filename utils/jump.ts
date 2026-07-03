/**
 * 跳转定位逻辑（三级降级策略）
 *
 * Level 1: CSS 选择器精确匹配
 * Level 2: XPath 匹配
 * Level 3: TreeWalker 文本锚点模糊匹配
 * Level 4: 滚动到 Y 位置（兜底）
 */

import type { MarkItem } from '../shared/types';

/** 跳转到标记位置的结果 */
interface JumpResult {
  success: boolean;
  level: number; // 实际命中的降级级别 (1-4)
  method: string;
}

/**
 * 尝试跳转到标记位置
 * 返回跳转结果
 */
export function jumpToMark(mark: MarkItem): JumpResult {
  // Level 1: CSS 选择器精确匹配
  if (mark.css_selector) {
    try {
      const el = document.querySelector(mark.css_selector);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return { success: true, level: 1, method: 'CSS Selector' };
      }
    } catch {
      // 选择器不合法，继续降级
    }
  }

  // Level 2: XPath 匹配
  if (mark.xpath) {
    try {
      const result = document.evaluate(
        mark.xpath,
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null
      );
      if (result.singleNodeValue) {
        (result.singleNodeValue as Element).scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
        return { success: true, level: 2, method: 'XPath' };
      }
    } catch {
      // XPath 不合法，继续降级
    }
  }

  // Level 3: 文本锚点模糊匹配（TreeWalker）
  if (mark.text_anchor) {
    const found = findNodeByText(mark.text_anchor);
    if (found) {
      found.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return { success: true, level: 3, method: 'Text Anchor' };
    }
  }

  // Level 4: 滚动到 Y 位置（兜底）
  if (mark.scroll_y != null) {
    window.scrollTo({ top: mark.scroll_y, behavior: 'smooth' });
    return { success: true, level: 4, method: 'ScrollY' };
  }

  return { success: false, level: 0, method: 'No valid locator' };
}

/** 通过文本内容查找包含该文本的节点 */
function findNodeByText(anchor: string): Element | null {
  const normalized = anchor.trim().toLowerCase();
  if (!normalized) return null;

  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    null
  );

  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node.textContent?.trim().toLowerCase() ?? '';
    if (text.includes(normalized)) {
      return node.parentElement as Element | null;
    }
  }

  return null;
}
