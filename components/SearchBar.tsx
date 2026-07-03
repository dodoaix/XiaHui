import React, { useState, useMemo, useEffect } from 'react';
import type { MarkFilter, Priority, MarkItem } from '../shared/types';

interface Props {
  marks: MarkItem[];
  filter: MarkFilter;
  onChange: (filter: MarkFilter) => void;
}

const MAX_VISIBLE_TAGS = 20;

export default function SearchBar({ marks, filter, onChange }: Props) {
  const [keyword, setKeyword] = useState(filter.keyword ?? '');

  useEffect(() => {
    setKeyword(filter.keyword ?? '');
  }, [filter.keyword]);

  // 提取标签和域名
  const { tags, domains } = useMemo(() => {
    const tagSet = new Set<string>();
    const domainSet = new Set<string>();
    marks.forEach((m) => {
      m.tags?.forEach((t) => tagSet.add(t));
      domainSet.add(m.domain);
    });
    return {
      tags: Array.from(tagSet).sort(),
      domains: Array.from(domainSet).sort(),
    };
  }, [marks]);

  const selectedTags = filter.tags ?? [];

  const toggleTag = (tag: string) => {
    const isSelected = selectedTags.includes(tag);
    const next = isSelected
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag];
    onChange({ ...filter, tags: next.length > 0 ? next : undefined });
  };

  const handleKeywordChange = (value: string) => {
    setKeyword(value);
    onChange({ ...filter, keyword: value || undefined });
  };

  return (
    <div className="search-bar">
      {/* 关键词搜索 */}
      <div className="search-bar__input-group">
        <span className="search-bar__icon">搜索</span>
        <input
          type="text"
          className="search-bar__input"
          placeholder="搜索标题、内容、备注..."
          value={keyword}
          onChange={(e) => handleKeywordChange(e.target.value)}
        />
        {keyword && (
          <button className="search-bar__clear" onClick={() => handleKeywordChange('')}>
            ✕
          </button>
        )}
      </div>

      <div className="search-bar__quick">
        <button
          type="button"
          className={`search-bar__pill ${filter.is_read === undefined ? 'search-bar__pill--active' : ''}`}
          onClick={() => onChange({ ...filter, is_read: undefined })}
        >
          全部
        </button>
        <button
          type="button"
          className={`search-bar__pill ${filter.is_read === false ? 'search-bar__pill--active' : ''}`}
          onClick={() => onChange({ ...filter, is_read: false })}
        >
          未读
        </button>
        <button
          type="button"
          className={`search-bar__pill ${filter.is_read === true ? 'search-bar__pill--active' : ''}`}
          onClick={() => onChange({ ...filter, is_read: true })}
        >
          已读
        </button>
      </div>

      {/* 筛选行 */}
      <div className="search-bar__filters">
        <select
          className="search-bar__select"
          value={filter.priority ?? ''}
          onChange={(e) =>
            onChange({ ...filter, priority: (e.target.value as Priority) || undefined })
          }
        >
          <option value="">全部优先级</option>
          <option value="high">高</option>
          <option value="medium">中</option>
          <option value="low">低</option>
        </select>

        <select
          className="search-bar__select"
          value={filter.is_read === undefined ? '' : filter.is_read ? 'read' : 'unread'}
          onChange={(e) => {
            const val = e.target.value;
            onChange({ ...filter, is_read: val === '' ? undefined : val === 'read' });
          }}
        >
          <option value="">全部状态</option>
          <option value="unread">未读</option>
          <option value="read">已读</option>
        </select>

        {domains.length > 1 && (
          <select
            className="search-bar__select"
            value={filter.domain ?? ''}
            onChange={(e) =>
              onChange({ ...filter, domain: e.target.value || undefined })
            }
          >
            <option value="">全部网站</option>
            {domains.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        )}
      </div>

      {/* 多标签筛选（可点击切换） */}
      {tags.length > 0 && (
        <div className="search-bar__tags">
          {selectedTags.length > 0 && (
            <span
              className="search-bar__tag-clear"
              onClick={() => onChange({ ...filter, tags: undefined })}
            >
              清除标签筛选 ✕
            </span>
          )}
          {tags.slice(0, MAX_VISIBLE_TAGS).map((tag) => {
            const active = selectedTags.includes(tag);
            return (
              <span
                key={tag}
                className={`search-bar__tag ${active ? 'search-bar__tag--active' : ''}`}
                onClick={() => toggleTag(tag)}
              >
                {active ? `${tag} / 已选` : tag}
              </span>
            );
          })}
          {tags.length > MAX_VISIBLE_TAGS && (
            <span className="search-bar__tag search-bar__tag--more">
              +{tags.length - MAX_VISIBLE_TAGS} 更多
            </span>
          )}
        </div>
      )}
    </div>
  );
}
