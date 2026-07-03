/**
 * 高亮呼吸效果
 * 柔和的单色边框 + 平稳呼吸 pulsation
 * 直接修改元素样式，自然跟随滚动
 */

interface HighlightOptions {
  color?: string;
  borderWidth?: number;
}

const DEFAULT_COLOR = '#667eea'; // 紫蓝主色，柔和
const DEFAULT_WIDTH = 2.5;

/**
 * 对目标元素执行高亮呼吸动画
 * 先滚动到视图 → 加上边框 → 平稳呼吸3次 → 恢复
 */
export function flashElement(el: Element, options?: HighlightOptions): void {
  const htmlEl = el as HTMLElement;
  const color = options?.color ?? DEFAULT_COLOR;
  const width = options?.borderWidth ?? DEFAULT_WIDTH;

  // 滚动到视图
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });

  // 保存原始样式
  const original = {
    outline: htmlEl.style.outline,
    outlineOffset: htmlEl.style.outlineOffset,
    boxShadow: htmlEl.style.boxShadow,
    transition: htmlEl.style.transition,
  };

  // 注入呼吸关键帧（全局只注入一次）
  if (!document.getElementById('m4l-breath-keyframes')) {
    const style = document.createElement('style');
    style.id = 'm4l-breath-keyframes';
    style.textContent = `
      @keyframes m4l-breath {
        0%, 100% { opacity: 0.3; }
        50% { opacity: 1; }
      }
    `;
    document.head.appendChild(style);
  }

  // 应用高亮
  htmlEl.style.outline = `${width}px solid ${color}`;
  htmlEl.style.outlineOffset = '1px';
  htmlEl.style.boxShadow = `0 0 18px ${color}88`;
  htmlEl.style.transition = 'none';

  // 呼吸动画：利用 outline 的透明度动画
  const breathDuration = 800; // 单次呼吸周期 ms
  const breaths = 3;          // 呼吸次数
  const totalDuration = breathDuration * breaths;

  // 用 animation 实现呼吸
  htmlEl.style.animation = `m4l-breath ${breathDuration}ms ease-in-out ${breaths}`;

  // 动画结束后恢复
  setTimeout(() => {
    htmlEl.style.outline = original.outline;
    htmlEl.style.outlineOffset = original.outlineOffset;
    htmlEl.style.boxShadow = original.boxShadow;
    htmlEl.style.transition = original.transition;
    htmlEl.style.animation = '';
  }, totalDuration);
}
