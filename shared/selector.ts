/**
 * CSS 选择器生成器
 * 为页面元素生成精准的 CSS 路径，用于跳转定位
 *
 * 策略优先级：ID > data-testid > 唯一 class > nth-of-type 路径
 */

/** 获取元素的 CSS 选择器路径 */
export function generateSelector(el: Element): string {
  // Level 1: 如果元素有 id，直接用 #id
  if (el.id) {
    // 验证唯一性
    if (document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1) {
      return `#${CSS.escape(el.id)}`;
    }
  }

  // Level 2: data-testid / data-test 属性
  const testId =
    el.getAttribute('data-testid') || el.getAttribute('data-test');
  if (testId) {
    const attr = el.hasAttribute('data-testid') ? 'data-testid' : 'data-test';
    const selector = `[${attr}="${CSS.escape(testId)}"]`;
    if (document.querySelectorAll(selector).length === 1) {
      return selector;
    }
  }

  // Level 3: 构建从根到目标的路径
  return buildPath(el);
}

/** 递归构建父级路径 */
function buildPath(el: Element): string {
  const path: string[] = [];
  let current: Element | null = el;

  while (current && current !== document.body && current !== document.documentElement) {
    const tag = current.tagName.toLowerCase();
    const selector = getUniqueSelector(current, tag);
    path.unshift(selector);

    // 如果已经能唯一确定，提前结束
    const partialPath = path.join(' > ');
    if (document.querySelectorAll(partialPath).length === 1) {
      return partialPath;
    }

    current = current.parentElement;
  }

  return path.join(' > ');
}

/** 为单个元素生成选择器片段 */
function getUniqueSelector(el: Element, tag: string): string {
  // 有 id 直接返回
  if (el.id) return `#${CSS.escape(el.id)}`;

  // 有唯一 class
  const classes = Array.from(el.classList).filter(
    (c) => !['active', 'hover', 'selected', 'focus'].includes(c) &&
      !c.startsWith('_') &&
      !c.startsWith('ng-') &&
      !c.startsWith('vue-')
  );
  if (classes.length > 0) {
    const classSelector = classes.map((c) => `.${CSS.escape(c)}`).join('');
    const siblings = document.querySelectorAll(`${tag}${classSelector}`);
    if (siblings.length === 1) {
      return `${tag}${classSelector}`;
    }
  }

  // 用 nth-of-type 区分同级
  const parent = el.parentElement;
  if (parent) {
    const siblings = Array.from(parent.children).filter(
      (child) => child.tagName === el.tagName
    );
    const index = siblings.indexOf(el as HTMLElement) + 1;
    return `${tag}:nth-of-type(${index})`;
  }

  return tag;
}

/** 生成 XPath 作为备用 */
export function generateXPath(el: Element): string {
  const parts: string[] = [];
  let current: Element | null = el;

  while (current && current !== document.body && current !== document.documentElement) {
    const tag = current.tagName.toLowerCase();
    let index = 1;

    if (current.parentElement) {
      const siblings = Array.from(current.parentElement.children).filter(
        (child) => child.tagName === current!.tagName
      );
      if (siblings.length > 1) {
        index = siblings.indexOf(current as HTMLElement) + 1;
        parts.unshift(`${tag}[${index}]`);
      } else {
        parts.unshift(tag);
      }
    } else {
      parts.unshift(tag);
    }

    current = current.parentElement;
  }

  return `/${parts.join('/')}`;
}

/** 验证选择器是否能在当前页面找到元素 */
export function validateSelector(selector: string): boolean {
  try {
    return document.querySelectorAll(selector).length > 0;
  } catch {
    return false;
  }
}
