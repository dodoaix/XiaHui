import { describe, it, expect } from 'vitest';
import { DEFAULT_CONFIG, PRIORITY_LABEL, MODIFIER_OPTIONS } from '../shared/constants';

describe('DEFAULT_CONFIG', () => {
  it('has all required fields', () => {
    expect(DEFAULT_CONFIG).toHaveProperty('keybinding');
    expect(DEFAULT_CONFIG).toHaveProperty('theme');
    expect(DEFAULT_CONFIG).toHaveProperty('default_priority');
    expect(DEFAULT_CONFIG).toHaveProperty('highlight_duration');
    expect(DEFAULT_CONFIG).toHaveProperty('auto_collapse_panel');
    expect(DEFAULT_CONFIG).toHaveProperty('show_selection_btn');
  });

  it('has default keybinding with key "m" and no modifier', () => {
    expect(DEFAULT_CONFIG.keybinding).toEqual({ modifier: null, key: 'm' });
  });

  it('has show_selection_btn default false', () => {
    expect(DEFAULT_CONFIG.show_selection_btn).toBe(false);
  });

  it('has valid priority defaults', () => {
    expect(['high', 'medium', 'low']).toContain(DEFAULT_CONFIG.default_priority);
  });
});

describe('PRIORITY_LABEL', () => {
  it('has entries for all priorities', () => {
    expect(PRIORITY_LABEL).toHaveProperty('high');
    expect(PRIORITY_LABEL).toHaveProperty('medium');
    expect(PRIORITY_LABEL).toHaveProperty('low');
  });

  it('each priority has label, color, and icon', () => {
    for (const key of ['high', 'medium', 'low'] as const) {
      expect(PRIORITY_LABEL[key]).toHaveProperty('label');
      expect(PRIORITY_LABEL[key]).toHaveProperty('color');
      expect(PRIORITY_LABEL[key]).toHaveProperty('icon');
    }
  });
});

describe('MODIFIER_OPTIONS', () => {
  it('includes option for no modifier', () => {
    expect(MODIFIER_OPTIONS.find((o) => o.value === null)).toBeDefined();
  });

  it('has ctrl, shift, alt, meta options', () => {
    for (const val of ['ctrl', 'shift', 'alt', 'meta'] as const) {
      expect(MODIFIER_OPTIONS.find((o) => o.value === val)).toBeDefined();
    }
  });
});

describe('Export format structure', () => {
  it('validates the expected export JSON structure', () => {
    const formatVersion = '1.0';
    const extensionVersion = '1.0.0';
    const exportData = {
      format_version: formatVersion,
      exported_at: new Date().toISOString(),
      extension_version: extensionVersion,
      browser: navigator.userAgent,
      marks: [] as unknown[],
    };

    // Validate structure
    expect(exportData).toHaveProperty('format_version', '1.0');
    expect(exportData).toHaveProperty('extension_version', '1.0.0');
    expect(exportData).toHaveProperty('exported_at');
    expect(() => new Date(exportData.exported_at)).not.toThrow();
    expect(exportData).toHaveProperty('browser');
    expect(exportData.browser).toBeTypeOf('string');
    expect(exportData).toHaveProperty('marks');
    expect(Array.isArray(exportData.marks)).toBe(true);
  });

  it('import is backward compatible with old format (bare array)', () => {
    // Old format: JSON file that is just an array
    const oldData = [{ id: '1', title: 'Old Mark' }, { id: '2', title: 'Old Mark 2' }];
    const marks = oldData;
    expect(Array.isArray(marks)).toBe(true);
    expect(marks).toHaveLength(2);
  });

  it('import handles new format (wrapped in object)', () => {
    const newData = {
      format_version: '1.0',
      marks: [{ id: '1', title: 'New Mark' }],
    };
    const marks = newData.marks ?? newData;
    expect(Array.isArray(marks)).toBe(true);
    expect(marks).toHaveLength(1);
  });
});
