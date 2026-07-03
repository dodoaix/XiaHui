import { generateSelector, generateXPath } from '../shared/selector';
import { flashElement } from '../utils/highlight';
import { jumpToMark } from '../utils/jump';
import type { MarkItem, Priority, Keybinding } from '../shared/types';
import '../assets/content-script.css'; // Content Script 样式

// ========================================
// Content Script — 页面交互层
// ========================================

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    console.log('[下回] Content Script loaded');

    let hoveredElement: Element | null = null;
    let selectedText = '';
    let keybinding: Keybinding = { modifier: null, key: 'm' };
    let showFloatBtn = false; // 是否显示悬浮按钮（从配置读取）
    let floatBtn: HTMLElement | null = null;

    // ==================== 加载配置 ====================

    (async function loadConfig() {
      try {
        const res = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });
        if (res?.success && res.data) {
          keybinding = res.data.keybinding ?? keybinding;
          showFloatBtn = !!res.data.show_selection_btn;
        }
      } catch { /* keep default */ }
    })();

    // 监听存储变化，实时同步配置（如从 Popup 设置中切换悬浮按钮开关）
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.config) {
        const cfg = changes.config.newValue as { keybinding?: Keybinding; show_selection_btn?: boolean } | undefined;
        if (cfg) {
          if (cfg.keybinding) keybinding = cfg.keybinding;
          if (cfg.show_selection_btn !== undefined) {
            showFloatBtn = !!cfg.show_selection_btn;
            if (!showFloatBtn) hideFloatingBtn();
          }
        }
      }
    });

    // ==================== 快捷键监听 ====================

    document.addEventListener('keydown', (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.getElementById('m4l-dialog-overlay')) return;
      if (!selectedText) return;

      const mod = keybinding.modifier;
      const k = keybinding.key.toLowerCase();

      const modMatch =
        mod === null ? true
        : mod === 'ctrl' ? e.ctrlKey
        : mod === 'shift' ? e.shiftKey
        : mod === 'alt' ? e.altKey
        : mod === 'meta' ? e.metaKey
        : false;

      const keyMatch = k === '' ? modMatch : e.key.toLowerCase() === k;

      if (modMatch && keyMatch) {
        e.preventDefault();
        handleMarkAction();
      }
    });

    // ==================== 选区监听 ====================

    document.addEventListener('mouseup', (e: MouseEvent) => {
      selectedText = window.getSelection()?.toString().trim() ?? '';

      // 悬浮按钮：选中文本且配置开启时显示
      if (showFloatBtn && selectedText && !window.getSelection()?.isCollapsed) {
        showFloatingBtn(e.clientX, e.clientY);
      } else {
        hideFloatingBtn();
      }
    });

    // 点击非按钮区域隐藏悬浮按钮
    document.addEventListener('mousedown', (e: MouseEvent) => {
      if (floatBtn && !floatBtn.contains(e.target as Node)) {
        hideFloatingBtn();
      }
    });

    // 清除选区时也隐藏浮钮
    document.addEventListener('selectionchange', () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) {
        if (!document.getElementById('m4l-dialog-overlay')) {
          hideFloatingBtn();
        }
      }
    });

    // 首次提示（选中超过 5 字符显示一次）
    let hinted = false;
    document.addEventListener('mouseup', function hint() {
      if (hinted) return;
      if (selectedText.length > 5) {
        hinted = true;
        showToast('选中内容后按 M 键快速标记');
        document.removeEventListener('mouseup', hint);
      }
    });

    // ==================== 悬浮按钮 ====================

    function showFloatingBtn(mouseX: number, mouseY: number) {
      if (floatBtn) return;

      floatBtn = document.createElement('button');
      floatBtn.className = 'm4l-float-btn';
      floatBtn.textContent = 'M';
      floatBtn.title = '快速标记';
      // 定位在鼠标右下方偏移 12px
      floatBtn.style.left = `${mouseX + 12}px`;
      floatBtn.style.top = `${mouseY - 16}px`;

      floatBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        hideFloatingBtn();
        handleMarkAction();
      });

      document.body.appendChild(floatBtn);
    }

    function hideFloatingBtn() {
      if (floatBtn) {
        floatBtn.remove();
        floatBtn = null;
      }
    }

    // ==================== Hover 元素跟踪 ====================

    document.addEventListener('mouseover', (e: MouseEvent) => {
      hoveredElement = e.target as Element;
    });

    // ==================== 构建标记基础数据 ====================

    function buildMarkBase(): { element: Element; mark: Partial<MarkItem> } | null {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) return null;

      const range = selection.getRangeAt(0);
      const container = range?.commonAncestorContainer;
      const element: Element | null =
        container?.nodeType === Node.ELEMENT_NODE
          ? (container as Element)
          : container?.parentElement ?? null;
      if (!element) return null;

      const now = new Date().toISOString();
      return {
        element,
        mark: {
          id: crypto.randomUUID(),
          url: window.location.href,
          domain: window.location.hostname,
          page_title: document.title,
          favicon_url: getFavicon(),
          title: selectedText.slice(0, 80) || '未命名标记',
          content_text: selectedText || element.textContent?.slice(0, 500) || '',
          // content_html: 保存目标元素的 outerHTML，用于在跳转后提供视觉快照参考；
          // 用户可在设置中选择是否保存 HTML 内容（默认保存，最多截取 2000 字符）
          content_html: (element as HTMLElement).outerHTML?.slice(0, 2000),
          element_tag: element.tagName,
          css_selector: generateSelector(element),
          xpath: generateXPath(element),
          // text_anchor: 文本锚点，用于三级降级跳转（TreeWalker 全文搜索），不超过 100 字符
          text_anchor: selectedText.slice(0, 100) || element.textContent?.slice(0, 100) || '',
          scroll_y: window.scrollY,
          element_snapshot: {
            tagName: element.tagName,
            id: element.id || undefined,
            className: (element as HTMLElement).className?.slice(0, 200) || undefined,
            textContent_preview: (element.textContent ?? '').slice(0, 100),
          },
          note: '', tags: [], priority: 'medium' as Priority,
          is_read: false, created_at: now, updated_at: now,
        },
      };
    }

    // ==================== 标记动作 ====================

    async function handleMarkAction() {
      const base = buildMarkBase();
      if (!base) return;

      const userInput = await showSaveDialog(base.mark);
      if (!userInput) return;

      const finalMark: MarkItem = {
        ...base.mark, ...userInput,
        id: base.mark.id!,
        created_at: base.mark.created_at!,
        updated_at: new Date().toISOString(),
      } as MarkItem;

      try {
        const res = await chrome.runtime.sendMessage({ type: 'CREATE_MARK', payload: finalMark });
        if (res?.success) {
          showToast('标记已保存');
          // B4: 保存成功后刷新已有标签列表，确保下次弹窗看到新标签
          chrome.runtime.sendMessage({ type: 'GET_ALL_TAGS' }).then((r) => {
            if (r?.success) allExistingTags = r.data;
          });
        }
      } catch {
        showToast('保存失败，请重试');
      }
    }

    // ==================== 保存弹窗（CSS 类名版） ====================

    function showSaveDialog(
      baseMark: Partial<MarkItem>
    ): Promise<{ title: string; note: string; tags: string[]; priority: Priority } | null> {
      return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.id = 'm4l-dialog-overlay';
        overlay.className = 'm4l-overlay';

        const dialog = document.createElement('div');
        dialog.className = 'm4l-dialog';

        const titleRow = document.createElement('div');
        titleRow.className = 'm4l-dialog-title';

        const titleCopy = document.createElement('div');
        const titleText = document.createElement('strong');
        titleText.textContent = '保存标记';
        const subtitle = document.createElement('span');
        subtitle.className = 'm4l-dialog-subtitle';
        subtitle.textContent = '整理当前页面，方便稍后回看';
        titleCopy.append(titleText, subtitle);

        const closeBtn = document.createElement('button');
        closeBtn.className = 'm4l-dialog-close';
        closeBtn.textContent = '✕';
        closeBtn.onclick = () => { overlay.remove(); hideFloatingBtn(); resolve(null); };
        titleRow.append(titleCopy);
        titleRow.appendChild(closeBtn);
        dialog.appendChild(titleRow);

        // 来源
        const source = document.createElement('div');
        source.className = 'm4l-source';
        source.textContent = `${baseMark.domain || '未知'} — ${baseMark.page_title || '无标题'}`;
        dialog.appendChild(source);

        // 标题
        dialog.appendChild(createField('标题 *', {
          type: 'input', id: 'm4l-title',
          value: baseMark.title || '', placeholder: '输入标记标题...',
        }));

        // 备注
        dialog.appendChild(createField('备注', {
          type: 'textarea', id: 'm4l-note',
          value: '', placeholder: '添加备注...', rows: 3,
        }));

        // 标签（带联想）
        const { container: tagsContainer, getTags } = createTagsFieldEnhanced();
        dialog.appendChild(tagsContainer);

        // 优先级
        dialog.appendChild(createField('优先级', {
          type: 'select', id: 'm4l-priority', value: 'medium',
          options: [
            { value: 'high', label: '高优先级' },
            { value: 'medium', label: '中优先级' },
            { value: 'low', label: '低优先级' },
          ],
        }));

        // 按钮
        const btnRow = document.createElement('div');
        btnRow.className = 'm4l-btn-row';
        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'm4l-btn m4l-btn-secondary';
        cancelBtn.textContent = '取消';
        cancelBtn.onclick = () => { overlay.remove(); hideFloatingBtn(); resolve(null); };
        const saveBtn = document.createElement('button');
        saveBtn.className = 'm4l-btn m4l-btn-primary';
        saveBtn.textContent = 'Ctrl+Enter 保存';
        saveBtn.onclick = () => {
          const titleEl = document.getElementById('m4l-title') as HTMLInputElement;
          const title = titleEl.value.trim();
          if (!title) { titleEl.className = 'm4l-input m4l-input-error'; titleEl.focus(); return; }
          const noteEl = document.getElementById('m4l-note') as HTMLTextAreaElement;
          const priorityEl = document.getElementById('m4l-priority') as HTMLSelectElement;
          overlay.remove();
          hideFloatingBtn();
          resolve({
            title, note: noteEl.value.trim(),
            tags: getTags(), priority: priorityEl.value as Priority,
          });
        };
        dialog.addEventListener('keydown', (e: KeyboardEvent) => {
          // Ctrl+Enter 提交保存（避免中文输入法 Enter 选词误触 + 标签输入 Enter 添加标签后误触）
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault(); saveBtn.click();
            return;
          }
          // 处理 Enter 在文本域中的换行
          if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'TEXTAREA') {
            return; // 允许 textarea 正常换行
          }
          // 阻止文本输入中的 Enter 冒泡（中文输入法 + 标签输入）
          if (e.key === 'Enter' && e.isComposing) {
            e.preventDefault();
            return;
          }
        });
        btnRow.appendChild(cancelBtn);
        btnRow.appendChild(saveBtn);
        dialog.appendChild(btnRow);

        overlay.appendChild(dialog);
        document.body.appendChild(overlay);
        setTimeout(() => document.getElementById('m4l-title')?.focus(), 100);
      });
    }

    // ==================== 增强标签输入（CSS 类名版） ====================

    let allExistingTags: string[] = [];

    function createTagsFieldEnhanced() {
      const tags: string[] = [];
      let suggestIndex = -1;

      // 加载已有标签
      chrome.runtime.sendMessage({ type: 'GET_ALL_TAGS' }).then((res) => {
        if (res?.success) allExistingTags = res.data;
      });

      const wrapper = document.createElement('div');
      wrapper.className = 'm4l-tags-wrapper';

      const labelEl = document.createElement('div');
      labelEl.className = 'm4l-label';
      labelEl.textContent = '标签';
      wrapper.appendChild(labelEl);

      const container = document.createElement('div');
      container.className = 'm4l-tags-container';

      const input = document.createElement('input');
      input.id = 'm4l-tags-input';
      input.type = 'text';
      input.placeholder = '输入标签后回车 / 逗号分隔';
      input.className = 'm4l-tag-input';

      // 联想下拉
      const suggestBox = document.createElement('div');
      suggestBox.className = 'm4l-tag-suggest';

      function renderSuggestions(query: string) {
        suggestBox.innerHTML = '';
        const q = query.toLowerCase();

        const matches = q
          ? allExistingTags.filter(
              (t) => t.toLowerCase().includes(q) && !tags.includes(t)
            )
          : allExistingTags.filter((t) => !tags.includes(t));

        const visible = matches.slice(0, 12);

        if (visible.length === 0) { suggestBox.style.display = 'none'; return; }

        suggestIndex = -1;
        visible.forEach((tag, i) => {
          const item = document.createElement('div');
          item.textContent = `#${tag}`;
          item.className = 'm4l-suggest-item';
          item.dataset.index = String(i);
          item.addEventListener('mouseenter', () => {
            container.querySelectorAll('.m4l-suggest-item').forEach((el) => {
              el.classList.remove('m4l-suggest-item--active');
            });
            item.classList.add('m4l-suggest-item--active');
            suggestIndex = i;
          });
          item.addEventListener('click', () => {
            addTag(tag);
            input.value = '';
            renderSuggestions('');
            input.focus();
          });
          suggestBox.appendChild(item);
        });

        if (matches.length > 12) {
          const more = document.createElement('div');
          more.className = 'm4l-suggest-more';
          more.textContent = `⋯ 还有 ${matches.length - 12} 个`;
          suggestBox.appendChild(more);
        }

        suggestBox.style.display = 'block';
      }

      function normalizeTag(value: string) {
        return value.trim().replace(/^#+/, '').trim();
      }

      function addTag(tag: string) {
        const t = normalizeTag(tag);
        if (t && !tags.includes(t)) {
          tags.push(t);
          renderTags();
        }
      }

      function addTagsFromInput(value: string) {
        const parts = value.split(/[,，]\s*/).filter(Boolean);
        parts.forEach((p) => {
          const t = normalizeTag(p);
          if (t && !tags.includes(t)) tags.push(t);
        });
        renderTags();
        input.value = '';
        suggestBox.style.display = 'none';
      }

      function renderTags() {
        container.querySelectorAll('.m4l-tag-chip').forEach((c) => c.remove());
        tags.forEach((tag, i) => {
          const chip = document.createElement('span');
          chip.className = 'm4l-tag-chip';
          chip.textContent = `${tag} `;
          const del = document.createElement('button');
          del.textContent = '✕';
          del.onclick = () => { tags.splice(i, 1); renderTags(); };
          chip.appendChild(del);
          container.insertBefore(chip, input);
        });
      }

      // IME 输入法组合状态标记，避免拼音阶段误处理 Enter/逗号
      let isComposing = false;

      input.addEventListener('compositionstart', () => { isComposing = true; });
      input.addEventListener('compositionend', () => {
        isComposing = false;
        // 组合结束后刷新联想（此时 input.value 为最终文字）
        renderSuggestions(input.value);
      });

      input.addEventListener('input', () => {
        if (!isComposing) {
          renderSuggestions(input.value);
        }
      });

      input.addEventListener('focus', () => {
        renderSuggestions(input.value);
      });

      input.addEventListener('keydown', (e: KeyboardEvent) => {
        const items = suggestBox.querySelectorAll('.m4l-suggest-item');

        // IME 输入法组合中，跳过所有标签操作（避免拼音被当作标签添加）
        if (isComposing) return;

        if (e.key === 'Enter') {
          e.preventDefault();
          if (suggestBox.style.display === 'block' && suggestIndex >= 0 && items[suggestIndex]) {
            const selectedTag = allExistingTags.find(
              (t) => `#${t}` === items[suggestIndex]?.textContent
            );
            if (selectedTag) addTag(selectedTag);
            input.value = '';
            suggestBox.style.display = 'none';
            return;
          }
          if (input.value.trim()) {
            addTagsFromInput(input.value);
          }
          return;
        }

        if (e.key === 'Tab' && suggestBox.style.display === 'block' && input.value) {
          e.preventDefault();
          const match = allExistingTags.find(
            (t) => t.toLowerCase().startsWith(input.value.toLowerCase()) && !tags.includes(t)
          );
          if (match) {
            addTag(match);
            input.value = '';
            suggestBox.style.display = 'none';
          }
        }

        if (e.key === 'ArrowDown' && suggestBox.style.display === 'block') {
          e.preventDefault();
          suggestIndex = Math.min(suggestIndex + 1, items.length - 1);
          items.forEach((el, i) => {
            el.classList.toggle('m4l-suggest-item--active', i === suggestIndex);
          });
        }

        if (e.key === 'ArrowUp' && suggestBox.style.display === 'block') {
          e.preventDefault();
          suggestIndex = Math.max(suggestIndex - 1, -1);
          items.forEach((el, i) => {
            el.classList.toggle('m4l-suggest-item--active', i === suggestIndex);
          });
        }

        if (e.key === 'Escape') {
          suggestBox.style.display = 'none';
        }

        if (e.key === 'Backspace' && !input.value && tags.length > 0) {
          tags.pop();
          renderTags();
        }

        if ((e.key === ',' || e.key === '，') && input.value.trim()) {
          e.preventDefault();
          addTagsFromInput(input.value + e.key);
        }
      });

      container.addEventListener('click', (e) => {
        if (e.target === container || e.target === input) input.focus();
      });

      document.addEventListener('mousedown', (e) => {
        if (suggestBox.style.display === 'block' && !wrapper.contains(e.target as Node)) {
          suggestBox.style.display = 'none';
        }
      });

      container.appendChild(input);
      container.appendChild(suggestBox);
      wrapper.appendChild(container);

      return { container: wrapper, getTags: () => [...tags] };
    }

    // ==================== 消息监听 ====================

    chrome.runtime.onMessage.addListener(
      (msg: any, _sender: chrome.runtime.MessageSender, sendResponse: (r: unknown) => void) => {
        switch (msg.type) {
          case 'TRIGGER_MARK_SELECTION':
            handleMarkAction();
            sendResponse({ success: true });
            break;
          case 'TRIGGER_MARK_ELEMENT':
            if (hoveredElement) {
              // 右键「标记此元素」：保存元素文本内容，不超过 500 字符
              selectedText = (hoveredElement.textContent ?? '').slice(0, 500);
              handleMarkAction();
            }
            sendResponse({ success: true });
            break;
          case 'PERFORM_JUMP':
            jumpAndHighlight(msg.payload as MarkItem);
            sendResponse({ success: true });
            break;
          case 'UPDATE_CONFIG':
            // 实时更新配置（例如悬浮按钮开关）
            if (msg.payload?.show_selection_btn !== undefined) {
              showFloatBtn = !!msg.payload.show_selection_btn;
              if (!showFloatBtn) hideFloatingBtn();
            }
            if (msg.payload?.keybinding) {
              keybinding = msg.payload.keybinding;
            }
            sendResponse({ success: true });
            break;
        }
        return true;
      }
    );

    function jumpAndHighlight(mark: MarkItem) {
      const result = jumpToMark(mark);
      if (result.success) {
        if (mark.css_selector) {
          try {
            const el = document.querySelector(mark.css_selector);
            if (el) flashElement(el);
          } catch { /* skip */ }
        }
        chrome.runtime.sendMessage({ type: 'MARK_READ_TOGGLE', id: mark.id });
      }
    }

    // ==================== 表单辅助函数（CSS 类名版） ====================

    type FieldConfig =
      | { type: 'input'; id: string; value?: string; placeholder?: string }
      | { type: 'textarea'; id: string; value?: string; placeholder?: string; rows?: number }
      | { type: 'select'; id: string; options: { value: string; label: string }[]; value?: string };

    function createField(label: string, config: FieldConfig): HTMLElement {
      const wrapper = document.createElement('div');
      wrapper.className = 'm4l-field';

      const labelEl = document.createElement('div');
      labelEl.className = 'm4l-label';
      labelEl.textContent = label;
      wrapper.appendChild(labelEl);

      let input: HTMLElement;

      if (config.type === 'select') {
        input = document.createElement('select');
        input.id = config.id;
        input.className = 'm4l-select';
        for (const opt of config.options) {
          const o = document.createElement('option');
          o.value = opt.value; o.textContent = opt.label;
          if (opt.value === config.value) o.selected = true;
          input.appendChild(o);
        }
      } else if (config.type === 'textarea') {
        input = document.createElement('textarea');
        input.id = config.id;
        input.className = 'm4l-textarea';
        (input as HTMLTextAreaElement).placeholder = config.placeholder ?? '';
        if (config.value) (input as HTMLTextAreaElement).value = config.value;
        if (config.rows) (input as HTMLTextAreaElement).rows = config.rows;
      } else {
        input = document.createElement('input');
        input.id = config.id;
        input.className = 'm4l-input';
        (input as HTMLInputElement).type = 'text';
        (input as HTMLInputElement).placeholder = config.placeholder ?? '';
        if (config.value) (input as HTMLInputElement).value = config.value;
      }
      wrapper.appendChild(input);
      return wrapper;
    }

    // ==================== Toast ====================

    function showToast(message: string) {
      const existing = document.querySelector('.m4l-toast');
      if (existing) existing.remove();

      const toast = document.createElement('div');
      toast.className = 'm4l-toast';
      toast.textContent = message;
      document.body.appendChild(toast);

      requestAnimationFrame(() => {
        toast.classList.add('m4l-toast--visible');
      });

      setTimeout(() => {
        toast.classList.remove('m4l-toast--visible');
        setTimeout(() => toast.remove(), 300);
      }, 3000);
    }

    function getFavicon(): string {
      const link =
        document.querySelector<HTMLLinkElement>('link[rel*="icon"]') ??
        document.querySelector<HTMLLinkElement>('link[rel="shortcut icon"]');
      if (link?.href) return link.href;
      // Fallback: 使用 Google Favicon 服务获取图标
      // 注意：在某些网络环境下可能无法访问，但不影响核心功能
      return `https://www.google.com/s2/favicons?domain=${window.location.hostname}&sz=32`;
    }

    // ==================== SPA 路由检测 ====================

    let lastUrl = location.href;
    new MutationObserver(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        console.log('[下回] SPA URL changed:', lastUrl);
      }
    }).observe(document, { subtree: true, childList: true });
  },
});
