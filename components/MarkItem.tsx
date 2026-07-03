import React, { useState } from 'react';
import type { MarkItem } from '../shared/types';
import { PRIORITY_LABEL } from '../shared/constants';

interface Props {
  mark: MarkItem;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onJump: (mark: MarkItem) => void;
  onToggleRead: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (mark: MarkItem) => void;
}

export default function MarkItemCard({
  mark,
  selected,
  onToggleSelect,
  onJump,
  onToggleRead,
  onDelete,
  onEdit,
}: Props) {
  const [showActions, setShowActions] = useState(false);

  const priority = PRIORITY_LABEL[mark.priority] ?? PRIORITY_LABEL.medium;
  const timeAgo = getTimeAgo(mark.created_at);
  const domainInitial = (mark.domain || '?').slice(0, 1).toUpperCase();

  return (
    <div
      className={`mark-item ${mark.is_read ? 'mark-item--read' : ''} ${selected ? 'mark-item--selected' : ''}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {/* 复选框 */}
      <label className="mark-item__checkbox" onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggleSelect(mark.id)}
        />
      </label>

      {/* 内容 */}
      <div className="mark-item__body" onClick={() => onJump(mark)}>
        <div className="mark-item__source">
          <span className="mark-item__favicon" aria-hidden="true">{domainInitial}</span>
          <span className="mark-item__domain" title={mark.url}>
            {mark.domain || '未知来源'}
          </span>
          <span className="mark-item__dot">·</span>
          <span className="mark-item__time">{timeAgo}</span>
        </div>

        <div className="mark-item__header">
          <h3 className="mark-item__title">
            {mark.is_read ? <s>{mark.title}</s> : mark.title}
          </h3>
          <span className={`mark-item__priority mark-item__priority--${mark.priority}`} title={priority.label}>
            {priority.icon}
          </span>
        </div>

        <p className="mark-item__summary">
          {mark.content_text || mark.note || '页面级标记，点击可回到来源页面。'}
        </p>

        <div className="mark-item__meta">
          <span className={`mark-item__read ${mark.is_read ? 'mark-item__read--done' : ''}`}>
            {mark.is_read ? '已读' : '未读'}
          </span>
          {mark.tags.length > 0 && (
            <div className="mark-item__tags">
              {mark.tags.map((tag) => (
                <span key={tag} className="mark-item__tag">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 操作按钮 */}
      {showActions && (
        <div className="mark-item__actions">
          <button
            className="action-btn action-btn--jump"
            title="跳转到原位置"
            onClick={() => onJump(mark)}
          >
            打开
          </button>
          <button
            className="action-btn action-btn--read"
            title={mark.is_read ? '标记未读' : '标记已读'}
            onClick={() => onToggleRead(mark.id)}
          >
            {mark.is_read ? '未读' : '已读'}
          </button>
          <button
            className="action-btn action-btn--edit"
            title="编辑"
            onClick={() => onEdit(mark)}
          >
            编辑
          </button>
          <button
            className="action-btn action-btn--delete"
            title="删除"
            onClick={() => onDelete(mark.id)}
          >
            删除
          </button>
        </div>
      )}
    </div>
  );
}

/** 相对时间 */
function getTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins}分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}天前`;
  return new Date(iso).toLocaleDateString();
}
