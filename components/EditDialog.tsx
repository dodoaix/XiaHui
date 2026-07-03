import React, { useState, useEffect } from 'react';
import type { MarkItem, Priority } from '../shared/types';

interface Props {
  mark?: MarkItem; // undefined = 新建, 有值 = 编辑
  onClose: () => void;
  onSave: (mark: Partial<MarkItem>) => void;
}

export default function EditDialog({ mark, onClose, onSave }: Props) {
  const [title, setTitle] = useState(mark?.title ?? '');
  const [note, setNote] = useState(mark?.note ?? '');
  const [priority, setPriority] = useState<Priority>(mark?.priority ?? 'medium');
  const [tagsInput, setTagsInput] = useState('');
  const [tags, setTags] = useState<string[]>(mark?.tags ?? []);

  const isEditing = !!mark;
  const normalizeTag = (value: string) => value.trim().replace(/^#+/, '').trim();

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const addTag = () => {
    const tag = normalizeTag(tagsInput);
    if (tag && !tags.includes(tag)) {
      setTags([...tags, tag]);
    }
    setTagsInput('');
  };

  const removeTag = (tag: string) => {
    setTags(tags.filter((t) => t !== tag));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // 中文输入法 Enter 选词时跳过提交
    if ((e as any).nativeEvent?.isComposing) return;
    if (!title.trim()) return;

    onSave({
      ...(mark ?? {}),
      title: title.trim(),
      note: note.trim(),
      priority,
      tags,
    });
  };

  // Ctrl+Enter / ⌘+Enter 快捷键提交
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (title.trim()) {
        onSave({
          ...(mark ?? {}),
          title: title.trim(),
          note: note.trim(),
          priority,
          tags,
        });
      }
    }
  };

  return (
    <div className="m4l-overlay" onClick={onClose}>
      <div className="m4l-dialog" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="m4l-dialog-title">
          <div>
            <strong>{isEditing ? '编辑标记' : '保存标记'}</strong>
            <p className="m4l-dialog-subtitle">
              {isEditing ? '整理标题、标签与优先级' : '保存当前页面，方便稍后回到这里'}
            </p>
          </div>
          <button className="m4l-dialog-close" type="button" onClick={onClose} title="关闭">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* 标题 */}
          <label className="m4l-field">
            <span className="m4l-label">标题 *</span>
            <input
              className="m4l-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="输入标题..."
              autoFocus
              required
            />
          </label>

          {/* 来源信息（只读）— 编辑和新建均显示 */}
          {(mark?.domain || mark?.url) && (
            <label className="m4l-field">
              <span className="m4l-label">来源</span>
              <div className="m4l-source">
                {mark.domain || new URL(mark.url!).hostname} — {mark.page_title || '当前页面'}
              </div>
            </label>
          )}

          {/* 备注 */}
          <label className="m4l-field">
            <span className="m4l-label">备注</span>
            <textarea
              className="m4l-textarea"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="添加备注..."
              rows={3}
            />
          </label>

          {/* 标签 */}
          <label className="m4l-tags-wrapper">
            <span className="m4l-label">标签</span>
            <div className="m4l-tags-container">
              {tags.map((tag) => (
                <span key={tag} className="m4l-tag-chip">
                  {tag}
                  <button type="button" onClick={() => removeTag(tag)}>
                    ✕
                  </button>
                </span>
              ))}
              <input
                className="m4l-tag-input"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                onCompositionStart={(e) => (e.currentTarget as any)._composing = true}
                onCompositionEnd={(e) => {
                  (e.currentTarget as any)._composing = false;
                }}
                onKeyDown={(e) => {
                  // IME 输入法组合中跳过 Enter/逗号处理，避免拼音被误当标签添加
                  if ((e.target as any)._composing) return;
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                  if (e.key === 'Backspace' && !tagsInput && tags.length > 0) {
                    setTags(tags.slice(0, -1));
                  }
                }}
                placeholder={tags.length > 0 ? '继续添加...' : '输入标签后回车'}
              />
            </div>
          </label>

          {/* 优先级 */}
          <label className="m4l-field">
            <span className="m4l-label">优先级</span>
            <select
              className="m4l-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
            >
              <option value="high">高优先级</option>
              <option value="medium">中优先级</option>
              <option value="low">低优先级</option>
            </select>
          </label>

          {/* 操作按钮 */}
          <div className="m4l-btn-row">
            <button type="button" className="m4l-btn m4l-btn-secondary" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="m4l-btn m4l-btn-primary" disabled={!title.trim()}>
              {isEditing ? '保存修改' : 'Ctrl+Enter 保存'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
