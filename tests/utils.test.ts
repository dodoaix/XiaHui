import { describe, it, expect } from 'vitest';
import { filterMarks } from '../shared/utils';
import type { MarkItem, Priority } from '../shared/types';

function createMockMark(overrides: Partial<MarkItem> = {}): MarkItem {
  return {
    id: 'test-' + Math.random().toString(36).slice(2),
    url: 'https://example.com/article',
    domain: 'example.com',
    page_title: 'Test Page',
    title: 'Default Title',
    content_text: 'Default content text for testing',
    css_selector: '#main > p',
    text_anchor: 'Default content',
    scroll_y: 0,
    note: '',
    tags: [],
    priority: 'medium' as Priority,
    is_read: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

describe('filterMarks', () => {
  const marks: MarkItem[] = [
    createMockMark({
      title: 'React Hooks Guide',
      content_text: 'How to use React hooks effectively',
      note: 'Must read for React devs',
      tags: ['react', 'frontend'],
      priority: 'high',
      domain: 'react.dev',
      is_read: false,
    }),
    createMockMark({
      title: 'TypeScript Tips',
      content_text: 'Advanced TypeScript patterns',
      note: '',
      tags: ['typescript', 'frontend'],
      priority: 'medium',
      domain: 'typescriptlang.org',
      is_read: false,
    }),
    createMockMark({
      title: 'CSS Grid Layout',
      content_text: 'A complete guide to CSS Grid',
      note: 'Already reviewed',
      tags: ['css'],
      priority: 'low',
      domain: 'css-tricks.com',
      is_read: true,
    }),
  ];

  it('returns all marks when no filter is provided', () => {
    expect(filterMarks(marks)).toHaveLength(3);
    expect(filterMarks(marks, undefined)).toHaveLength(3);
    expect(filterMarks(marks, {})).toHaveLength(3);
  });

  it('filters by keyword in title', () => {
    const result = filterMarks(marks, { keyword: 'react' });
    expect(result).toHaveLength(1);
    expect(result[0].title).toContain('React');
  });

  it('filters by keyword in content_text', () => {
    const result = filterMarks(marks, { keyword: 'advanced' });
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('TypeScript Tips');
  });

  it('filters by keyword in note', () => {
    const result = filterMarks(marks, { keyword: 'reviewed' });
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('CSS Grid Layout');
  });

  it('is case-insensitive for keyword search', () => {
    const result = filterMarks(marks, { keyword: 'REACT' });
    expect(result).toHaveLength(1);
  });

  it('filters by priority', () => {
    expect(filterMarks(marks, { priority: 'high' })).toHaveLength(1);
    expect(filterMarks(marks, { priority: 'medium' })).toHaveLength(1);
    expect(filterMarks(marks, { priority: 'low' })).toHaveLength(1);
  });

  it('filters by is_read status', () => {
    expect(filterMarks(marks, { is_read: false })).toHaveLength(2);
    expect(filterMarks(marks, { is_read: true })).toHaveLength(1);
  });

  it('filters by domain', () => {
    const result = filterMarks(marks, { domain: 'react.dev' });
    expect(result).toHaveLength(1);
    expect(result[0].domain).toBe('react.dev');
  });

  it('filters by tags (AND logic)', () => {
    const result = filterMarks(marks, { tags: ['frontend'] });
    expect(result).toHaveLength(2);
  });

  it('returns empty array when no marks match', () => {
    const result = filterMarks(marks, { keyword: 'nonexistent' });
    expect(result).toHaveLength(0);
  });

  it('returns empty array for empty marks list', () => {
    expect(filterMarks([], { keyword: 'test' })).toHaveLength(0);
  });
});

describe('filterMarks — combined filters', () => {
  const marks = [
    createMockMark({
      title: 'React Guide',
      tags: ['react', 'frontend'],
      priority: 'high',
      domain: 'react.dev',
      is_read: false,
    }),
    createMockMark({
      title: 'React Tutorial',
      tags: ['react'],
      priority: 'medium',
      domain: 'example.com',
      is_read: true,
    }),
  ];

  it('combines keyword + priority', () => {
    expect(filterMarks(marks, { keyword: 'react', priority: 'high' })).toHaveLength(1);
    expect(filterMarks(marks, { keyword: 'react', priority: 'low' })).toHaveLength(0);
  });

  it('combines domain + is_read', () => {
    const result = filterMarks(marks, { domain: 'react.dev', is_read: false });
    expect(result).toHaveLength(1);
  });
});
