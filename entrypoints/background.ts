import {
  getAllMarks,
  addMark,
  updateMark,
  deleteMarks,
  getMarkById,
  getUnreadCount,
  toggleRead,
  importMarks,
  exportMarks,
  getConfig,
  updateConfig,
  getAllTags,
} from '../shared/storage';
import { MENU_IDS } from '../shared/constants';
import { filterMarks } from '../shared/utils';
import type { MessagePayload, MarkItem } from '../shared/types';

// ========================================
// Background Service Worker
// ========================================

export default defineBackground(() => {
  console.log('[下回] Background started');

  // ==================== 消息路由 ====================

  chrome.runtime.onMessage.addListener(
    (message: MessagePayload, _sender: chrome.runtime.MessageSender, sendResponse: (response: unknown) => void) => {
      handleMessage(message)
        .then(sendResponse)
        .catch((err: Error) => {
          console.error('[下回] Handler error:', err);
          sendResponse({ success: false, error: String(err) });
        });
      return true;
    }
  );

  async function handleMessage(msg: MessagePayload) {
    try {
      switch (msg.type) {
        case 'CREATE_MARK': {
          const mark = msg.payload as MarkItem;
          await addMark(mark);
          await updateBadge();
          return { success: true, data: mark };
        }

        case 'GET_MARKS': {
          const all = await getAllMarks();
          const filtered = filterMarks(all, msg.filter);
          return { success: true, data: filtered };
        }

        case 'UPDATE_MARK': {
          await updateMark(msg.id, msg.payload);
          await updateBadge();
          return { success: true, data: null };
        }

        case 'DELETE_MARK': {
          await deleteMarks(msg.ids);
          await updateBadge();
          return { success: true, data: null };
        }

        case 'MARK_READ_TOGGLE': {
          await toggleRead(msg.id);
          await updateBadge();
          return { success: true, data: null };
        }

        case 'JUMP_TO_MARK': {
          const mark = await getMarkById(msg.id);
          if (!mark) {
            return { success: false, error: 'Mark not found' };
          }
          await navigateToMark(mark);
          return { success: true, data: null };
        }

        case 'GET_BADGE_COUNT': {
          const count = await getUnreadCount();
          return { success: true, data: count };
        }

        case 'EXPORT_DATA': {
          const data = await exportMarks();
          return { success: true, data };
        }

        case 'IMPORT_DATA': {
          await importMarks(msg.payload);
          await updateBadge();
          return { success: true, data: null };
        }

        case 'GET_CONFIG': {
          const config = await getConfig();
          return { success: true, data: config };
        }

        case 'UPDATE_CONFIG': {
          await updateConfig(msg.payload);
          return { success: true, data: null };
        }

        case 'GET_ALL_TAGS': {
          const tags = await getAllTags();
          return { success: true, data: tags };
        }

        default:
          return { success: false, error: `Unknown message type: ${(msg as any).type}` };
      }
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  // ==================== 右键菜单 ====================

  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
      id: MENU_IDS.MARK_SELECTION,
      title: '标记选中内容',
      contexts: ['selection'],
    });

    chrome.contextMenus.create({
      id: MENU_IDS.MARK_ELEMENT,
      title: '标记此元素',
      contexts: ['all'],
    });

    chrome.contextMenus.create({
      id: MENU_IDS.SEPARATOR,
      type: 'separator',
      contexts: ['all'],
    });

    chrome.contextMenus.create({
      id: MENU_IDS.OPEN_PANEL,
      title: '打开下回',
      contexts: ['action'],
    });
  });

  chrome.contextMenus.onClicked.addListener(
    (info: chrome.contextMenus.OnClickData, tab?: chrome.tabs.Tab) => {
      if (!tab?.id) return;

      switch (info.menuItemId) {
        case MENU_IDS.MARK_SELECTION:
          chrome.tabs.sendMessage(tab.id, { type: 'TRIGGER_MARK_SELECTION' });
          break;

        case MENU_IDS.MARK_ELEMENT:
          chrome.tabs.sendMessage(tab.id, { type: 'TRIGGER_MARK_ELEMENT' });
          break;

        case MENU_IDS.OPEN_PANEL:
          chrome.action.openPopup();
          break;
      }
    }
  );

  // ==================== Badge 管理 ====================

  async function updateBadge() {
    try {
      const count = await getUnreadCount();
      chrome.action.setBadgeText({
        text: count > 0 ? String(count) : '',
      });
      chrome.action.setBadgeBackgroundColor({ color: '#ef4444' });
    } catch (err) {
      console.error('[下回] Badge update failed:', err);
    }
  }

  // 初始化 Badge
  updateBadge();

  // ==================== 跳转导航 ====================

  async function navigateToMark(mark: MarkItem) {
    // 页面级标记（无 css_selector）：仅打开页面，不定位元素
    if (!mark.css_selector) {
      const tabs = await chrome.tabs.query({ url: mark.url });
      if (tabs.length > 0 && tabs[0].id) {
        await chrome.tabs.update(tabs[0].id, { active: true });
        await chrome.windows.update(tabs[0].windowId, { focused: true });
      } else {
        await chrome.tabs.create({ url: mark.url });
      }
      return;
    }

    // 元素级标记：打开页面并跳转定位
    const tabs = await chrome.tabs.query({ url: mark.url });

    if (tabs.length > 0 && tabs[0].id) {
      await chrome.tabs.update(tabs[0].id, { active: true });
      await chrome.windows.update(tabs[0].windowId, { focused: true });
      chrome.tabs.sendMessage(tabs[0].id, {
        type: 'PERFORM_JUMP',
        payload: mark,
      });
    } else {
      const tab = await chrome.tabs.create({ url: mark.url });
      const listener = (
        tabId: number,
        changeInfo: { status?: string }
      ) => {
        if (tabId === tab.id && changeInfo.status === 'complete') {
          chrome.tabs.sendMessage(tabId, {
            type: 'PERFORM_JUMP',
            payload: mark,
          });
          chrome.tabs.onUpdated.removeListener(listener);
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
    }
  }

  // ==================== 存储变化监听 ====================

  chrome.storage.onChanged.addListener(
    (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes.marks) {
        updateBadge();
      }
    }
  );
});
