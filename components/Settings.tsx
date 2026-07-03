import React, { useState, useRef, useEffect } from 'react';
import type { AppConfig, Keybinding } from '../shared/types';
import { MODIFIER_OPTIONS } from '../shared/constants';

interface Props {
  config: AppConfig;
  onClose: () => void;
}

export default function Settings({ config, onClose }: Props) {
  const [count, setCount] = useState<number | null>(null);
  const [keybinding, setKeybinding] = useState<Keybinding>(config.keybinding);
  const [showSelectionBtn, setShowSelectionBtn] = useState(config.show_selection_btn);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_MARKS' }).then((res) => {
      if (res?.success) setCount(res.data.length);
    });
  }, []);

  // ==================== 快捷键修改 ====================

  const updateKeybinding = async (k: Keybinding) => {
    setKeybinding(k);
    await chrome.runtime.sendMessage({
      type: 'UPDATE_CONFIG',
      payload: { keybinding: k },
    });
  };

  const handleModifierChange = (value: string) => {
    const mod = value === 'none' ? null : value as Keybinding['modifier'];
    if (mod && !keybinding.key) {
      updateKeybinding({ modifier: mod, key: 'm' });
    } else {
      updateKeybinding({ modifier: mod, key: keybinding.key });
    }
  };

  const startKeyCapture = () => {
    showTempHint('按下快捷键组合，或按 Esc 取消');

    const handler = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Esc → 取消修改
      if (e.key === 'Escape') {
        window.removeEventListener('keydown', handler, true);
        showTempHint('已取消');
        return;
      }

      const key = e.key;
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(key)) return;

      const mod: Keybinding['modifier'] =
        e.ctrlKey ? 'ctrl'
        : e.shiftKey ? 'shift'
        : e.altKey ? 'alt'
        : e.metaKey ? 'meta'
        : null;

      if (mod) {
        updateKeybinding({ modifier: mod, key: key.toLowerCase() });
      } else {
        updateKeybinding({ modifier: null, key: key.toLowerCase() });
      }

      window.removeEventListener('keydown', handler, true);
      showTempHint('快捷键已更新');
    };

    window.addEventListener('keydown', handler, true);
  };

  const keybindingLabel = () => {
    const mod = keybinding.modifier;
    const parts: string[] = [];
    if (mod === 'ctrl') parts.push('Ctrl');
    else if (mod === 'shift') parts.push('Shift');
    else if (mod === 'alt') parts.push('Alt');
    else if (mod === 'meta') parts.push('⌘');
    if (keybinding.key) parts.push(keybinding.key.toUpperCase());
    return parts.join(' + ') || '未设置';
  };

  // ==================== 悬浮按钮开关 ====================

  const toggleSelectionBtn = async (enabled: boolean) => {
    setShowSelectionBtn(enabled);
    await chrome.runtime.sendMessage({
      type: 'UPDATE_CONFIG',
      payload: { show_selection_btn: enabled },
    });
  };

  // ==================== 数据操作 ====================

  const handleExport = async () => {
    const res = await chrome.runtime.sendMessage({ type: 'EXPORT_DATA' });
    if (res?.success) {
      const manifest = chrome.runtime.getManifest();
      const blob = new Blob(
        [JSON.stringify({
          format_version: '1.0',
          exported_at: new Date().toISOString(),
          extension_version: manifest.version,
          browser: navigator.userAgent,
          marks: res.data,
        }, null, 2)],
        { type: 'application/json' }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `xiahui-backup-v${manifest.version}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const marks = data.marks ?? data;
      if (!Array.isArray(marks)) { alert('文件格式不正确'); return; }
      if (!confirm(`将导入 ${marks.length} 条标记，覆盖现有数据。确定继续？`)) return;
      const res = await chrome.runtime.sendMessage({ type: 'IMPORT_DATA', payload: marks });
      if (res?.success) { alert(`成功导入 ${marks.length} 条标记`); window.location.reload(); }
    } catch { alert('文件解析失败，请检查 JSON 格式'); }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClearAll = async () => {
    if (!confirm('确定要清除所有数据吗？此操作不可撤销。')) return;
    if (!confirm('再次确认：所有标记将被永久删除！')) return;
    await chrome.storage.local.clear();
    alert('数据已清除，请关闭并重新打开插件面板以刷新状态');
    window.close();
  };

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog dialog--settings" onClick={(e) => e.stopPropagation()}>
        <div className="dialog__header">
          <div>
            <h2 className="dialog__title">设置</h2>
            <p className="dialog__subtitle">快捷键、数据与标记入口</p>
          </div>
          <button className="dialog__close" type="button" onClick={onClose} title="关闭">
            ✕
          </button>
        </div>

        {/* 快捷键 */}
        <section className="settings-section">
          <h3>快捷键</h3>
          <div className="settings-keybinding">
            <div className="settings-keybinding__current" onClick={startKeyCapture}>
              <span className="settings-keybinding__keys">{keybindingLabel()}</span>
              <span className="settings-keybinding__hint">点击修改</span>
            </div>
            <div className="settings-keybinding__modifier">
              <label>
                功能键
              </label>
              <select
                className="dialog__select"
                value={keybinding.modifier ?? 'none'}
                onChange={(e) => handleModifierChange(e.target.value)}
              >
                {MODIFIER_OPTIONS.map((opt) => (
                  <option key={String(opt.value)} value={String(opt.value ?? 'none')}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="settings-hint">
              选中网页文本后按下快捷键，即可弹出保存表单
            </p>
          </div>
        </section>

        {/* 悬浮按钮开关 */}
        <section className="settings-section">
          <h3>快捷标记</h3>
          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={showSelectionBtn}
              onChange={(e) => toggleSelectionBtn(e.target.checked)}
            />
            <span>
              选中文本时显示快捷标记按钮
            </span>
          </label>
          <p className="settings-hint">
            开启后，在网页上选中文本时会自动出现快捷按钮，点击即可快速保存
          </p>
        </section>

        {/* 数据统计 */}
        <section className="settings-section">
          <h3>数据概览</h3>
          <div className="settings-stats">
            <div className="settings-stat">
              <span className="settings-stat__value">{count ?? '...'}</span>
              <span className="settings-stat__label">标记总数</span>
            </div>
          </div>
        </section>

        {/* 数据管理 */}
        <section className="settings-section">
          <h3>数据管理</h3>
          <div className="settings-buttons">
            <button className="btn btn--primary" onClick={handleExport}>导出 JSON</button>
            <button className="btn btn--secondary" onClick={() => fileInputRef.current?.click()}>导入 JSON</button>
            <input ref={fileInputRef} className="visually-hidden" type="file" accept=".json" onChange={handleImport} />
            <button className="btn btn--danger" onClick={handleClearAll}>清除所有数据</button>
          </div>
          <details className="settings-details">
            <summary>导入导出格式说明</summary>
            <div className="settings-details__body">
              <p><strong>导出格式</strong>（JSON）：</p>
              <pre>{`{
  format_version: "1.0",         // 格式版本
  exported_at: "ISO日期",        // 导出时间
  extension_version: "1.0.0",    // 扩展版本
  browser: "User-Agent",         // 浏览器信息
  marks: [ ... ]                 // 标记数组
}`}</pre>
              <p>导入时兼容旧格式（仅包含 marks 数组）。</p>
            </div>
          </details>
        </section>

        <div className="dialog__actions">
          <button className="btn btn--secondary" onClick={onClose}>关闭</button>
        </div>
      </div>
    </div>
  );
}

let tempHintTimer: ReturnType<typeof setTimeout>;

function showTempHint(msg: string) {
  const el = document.getElementById('temp-hint');
  if (el) el.remove();
  const hint = document.createElement('div');
  hint.id = 'temp-hint';
  hint.textContent = msg;
  Object.assign(hint.style, {
    position: 'fixed', top: '16px', left: '50%', transform: 'translateX(-50%)',
    padding: '8px 20px', background: '#111111', color: '#ffffff',
    borderRadius: '0', fontSize: '12px', zIndex: '9999',
    fontFamily: 'sans-serif',
  });
  document.body.appendChild(hint);
  clearTimeout(tempHintTimer);
  tempHintTimer = setTimeout(() => hint.remove(), 3000);
}
