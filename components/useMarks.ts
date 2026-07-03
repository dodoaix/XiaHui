import { useState, useEffect, useCallback } from 'react';
import type { MarkItem, MarkFilter, AppConfig } from '../shared/types';

/** Popup 数据管理 Hook */
export function useMarks() {
  const [marks, setMarks] = useState<MarkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<AppConfig | null>(null);

  const fetchMarks = useCallback(async (filter?: MarkFilter) => {
    setLoading(true);
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'GET_MARKS',
        filter,
      });
      if (response?.success) {
        setMarks(response.data);
      }
    } catch (err) {
      console.error('[下回] Fetch marks failed:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchConfig = useCallback(async () => {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });
      if (response?.success) {
        setConfig(response.data);
      }
    } catch (err) {
      console.error('[下回] Fetch config failed:', err);
    }
  }, []);

  const deleteMark = useCallback(async (ids: string[]) => {
    const response = await chrome.runtime.sendMessage({
      type: 'DELETE_MARK',
      ids,
    });
    if (response?.success) {
      setMarks((prev) => prev.filter((m) => !ids.includes(m.id)));
    }
    return response;
  }, []);

  const toggleRead = useCallback(async (id: string) => {
    const response = await chrome.runtime.sendMessage({
      type: 'MARK_READ_TOGGLE',
      id,
    });
    if (response?.success) {
      setMarks((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, is_read: !m.is_read } : m
        )
      );
    }
    return response;
  }, []);

  const jumpToMark = useCallback(async (mark: MarkItem) => {
    await chrome.runtime.sendMessage({
      type: 'JUMP_TO_MARK',
      id: mark.id,
    });
  }, []);

  useEffect(() => {
    fetchMarks();
    fetchConfig();
  }, [fetchMarks, fetchConfig]);

  return {
    marks,
    loading,
    config,
    fetchMarks,
    deleteMark,
    toggleRead,
    jumpToMark,
  };
}
