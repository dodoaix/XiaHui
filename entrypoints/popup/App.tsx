import React, { useState, useMemo, useCallback } from 'react';
import { useMarks } from '../../components/useMarks';
import SearchBar from '../../components/SearchBar';
import MarkItemCard from '../../components/MarkItem';
import BatchBar from '../../components/BatchBar';
import EditDialog from '../../components/EditDialog';
import Settings from '../../components/Settings';
import { filterMarks } from '../../shared/utils';
import type { MarkItem, MarkFilter } from '../../shared/types';

function App() {
  const { marks, loading, config, fetchMarks, deleteMark, toggleRead, jumpToMark } =
    useMarks();

  const [filter, setFilter] = useState<MarkFilter>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingMark, setEditingMark] = useState<MarkItem | undefined>(undefined);
  const [showSettings, setShowSettings] = useState(false);
  const [showNewDialog, setShowNewDialog] = useState(false);

  // 应用过滤（共享逻辑）
  const filteredMarks = useMemo(() => filterMarks(marks, filter), [marks, filter]);

  // 选中/取消
  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);

  // 批量标已读（始终设为已读，避免将已读条目变回未读）
  const batchMarkRead = async () => {
    for (const id of selectedIds) {
      await chrome.runtime.sendMessage({
        type: 'UPDATE_MARK',
        id,
        payload: { is_read: true },
      });
    }
    clearSelection();
    fetchMarks(filter);
  };

  // 批量删除
  const batchDelete = async () => {
    await deleteMark(Array.from(selectedIds));
    clearSelection();
  };

  // 单个删除
  const handleDelete = async (id: string) => {
    if (confirm('确定删除此标记吗？')) {
      await deleteMark([id]);
    }
  };

  // 编辑保存
  const handleEditSave = async (data: Partial<MarkItem>) => {
    if (editingMark) {
      await chrome.runtime.sendMessage({
        type: 'UPDATE_MARK',
        id: editingMark.id,
        payload: data,
      });
    }
    setEditingMark(undefined);
    fetchMarks(filter);
  };

  // 新建保存（页面级标记：保存当前页面信息，不定位元素）
  const handleNewSave = async (data: Partial<MarkItem>) => {
    const now = new Date().toISOString();

    // 获取当前活动标签页信息
    let tabUrl = '';
    let tabDomain = '';
    let tabTitle = '';
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.url) {
        tabUrl = tab.url;
        tabDomain = new URL(tab.url).hostname;
        tabTitle = tab.title || '';
      }
    } catch { /* popup 可能不在标签页上下文中 */ }

    const mark: MarkItem = {
      id: crypto.randomUUID(),
      url: tabUrl,
      domain: tabDomain,
      page_title: tabTitle,
      title: data.title || '未命名标记',
      content_text: '',
      content_html: undefined,
      element_tag: undefined,
      css_selector: '',
      xpath: undefined,
      text_anchor: '',
      scroll_y: 0,
      element_snapshot: undefined,
      note: data.note ?? '',
      tags: data.tags ?? [],
      priority: data.priority ?? 'medium',
      is_read: false,
      created_at: now,
      updated_at: now,
    };
    await chrome.runtime.sendMessage({
      type: 'CREATE_MARK',
      payload: mark,
    });
    setShowNewDialog(false);
    fetchMarks(filter);
  };

  const unreadCount = marks.filter((m) => !m.is_read).length;
  const readCount = marks.length - unreadCount;
  const highPriorityCount = marks.filter((m) => m.priority === 'high').length;
  const isAllFilter =
    !filter.keyword &&
    !filter.priority &&
    !filter.domain &&
    filter.is_read === undefined &&
    (!filter.tags || filter.tags.length === 0);

  return (
    <div className="app">
      {/* 顶部栏 */}
      <header className="header">
        <div className="header__top">
          <div className="brand">
            <span className="brand__mark">下</span>
            <div>
              <h1 className="header__title">下回</h1>
              <p className="header__subtitle">下回分解，下回再看吧</p>
            </div>
          </div>
          <div className="header__actions">
            <button
              className="icon-btn"
              title="新建标记"
              onClick={() => setShowNewDialog(true)}
            >
              新建
            </button>
            <button
              className="icon-btn"
              title="设置"
              onClick={() => setShowSettings(true)}
            >
              设置
            </button>
          </div>
        </div>

        <div className="stats-strip" aria-label="标记统计">
          <button
            className={`stat-chip ${isAllFilter ? 'stat-chip--active' : ''}`}
            type="button"
            onClick={() => setFilter({})}
          >
            <span className="stat-chip__value">{marks.length}</span>
            <span className="stat-chip__label">全部</span>
          </button>
          <button
            className={`stat-chip ${filter.is_read === false ? 'stat-chip--active' : ''}`}
            type="button"
            onClick={() => setFilter({ ...filter, is_read: false })}
          >
            <span className="stat-chip__value">{unreadCount}</span>
            <span className="stat-chip__label">未读</span>
          </button>
          <button
            className={`stat-chip ${filter.is_read === true ? 'stat-chip--active' : ''}`}
            type="button"
            onClick={() => setFilter({ ...filter, is_read: true })}
          >
            <span className="stat-chip__value">{readCount}</span>
            <span className="stat-chip__label">已读</span>
          </button>
          <button
            className={`stat-chip ${filter.priority === 'high' ? 'stat-chip--active' : ''}`}
            type="button"
            onClick={() => setFilter({ ...filter, priority: 'high' })}
          >
            <span className="stat-chip__value">{highPriorityCount}</span>
            <span className="stat-chip__label">高优先级</span>
          </button>
        </div>

        <SearchBar marks={marks} filter={filter} onChange={setFilter} />
      </header>

      {/* 标记列表 */}
      <main className="main">
        {loading ? (
          <div className="loading">加载中...</div>
        ) : filteredMarks.length === 0 ? (
          <div className="empty">
            {marks.length === 0 ? (
              <>
                <div className="empty__title">还没有标记</div>
                <p className="empty__text">这本浏览器里的阅读札记还没有内容。</p>
                <p className="empty__hint">
                  在任意网页选中文本后使用快捷键保存，或从面板新建页面标记。
                </p>
              </>
            ) : (
              <>
                <div className="empty__title">无匹配结果</div>
                <p className="empty__text">当前筛选下没有匹配的标记。</p>
                <p className="empty__hint">尝试调整搜索条件</p>
              </>
            )}
          </div>
        ) : (
          <div className="mark-list">
            {filteredMarks.map((mark) => (
              <MarkItemCard
                key={mark.id}
                mark={mark}
                selected={selectedIds.has(mark.id)}
                onToggleSelect={toggleSelect}
                onJump={jumpToMark}
                onToggleRead={toggleRead}
                onDelete={handleDelete}
                onEdit={setEditingMark}
              />
            ))}
          </div>
        )}
      </main>

      {/* 批量操作栏 */}
      <BatchBar
        selectedCount={selectedIds.size}
        onMarkRead={batchMarkRead}
        onDelete={batchDelete}
        onClearSelection={clearSelection}
      />

      <nav className="bottom-nav" aria-label="快捷操作">
        <button
          className={`bottom-nav__item ${isAllFilter ? 'bottom-nav__item--active' : ''}`}
          onClick={() => setFilter({})}
        >
          首页
        </button>
        <button className="bottom-nav__item" onClick={() => setShowNewDialog(true)}>
          新建
        </button>
        <button className="bottom-nav__item" onClick={() => setShowSettings(true)}>
          设置
        </button>
      </nav>

      {/* 编辑弹窗 */}
      {editingMark && (
        <EditDialog
          mark={editingMark}
          onClose={() => setEditingMark(undefined)}
          onSave={handleEditSave}
        />
      )}

      {/* 新建弹窗 */}
      {showNewDialog && (
        <EditDialog
          onClose={() => setShowNewDialog(false)}
          onSave={handleNewSave}
        />
      )}

      {/* 设置 */}
      {showSettings && config && (
        <Settings config={config} onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
}

export default App;
