import React from 'react';

interface Props {
  selectedCount: number;
  onMarkRead: () => void;
  onDelete: () => void;
  onClearSelection: () => void;
}

export default function BatchBar({
  selectedCount,
  onMarkRead,
  onDelete,
  onClearSelection,
}: Props) {
  if (selectedCount === 0) return null;

  return (
    <div className="batch-bar">
      <span className="batch-bar__info">
        已选 <strong>{selectedCount}</strong> 条
      </span>

      <div className="batch-bar__actions">
        <button className="batch-bar__btn batch-bar__btn--read" onClick={onMarkRead}>
          标记已读
        </button>
        <button
          className="batch-bar__btn batch-bar__btn--delete"
          onClick={() => {
            if (confirm(`确定删除选中的 ${selectedCount} 条标记吗？`)) {
              onDelete();
            }
          }}
        >
          删除
        </button>
        <button className="batch-bar__btn batch-bar__btn--cancel" onClick={onClearSelection}>
          取消选择
        </button>
      </div>
    </div>
  );
}
