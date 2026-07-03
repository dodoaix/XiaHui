import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  webExt: {
    binaries: {
      chrome: '/Applications/Tabbit Browser.app/Contents/MacOS/Tabbit Browser',
    },
  },
  manifest: {
    name: '下回',
    version: '1.0.0',
    description: '下回分解，下回再看吧。把网页里的重点内容标起来，稍后回到原文。',
    permissions: [
      'storage',
      'contextMenus',
      'activeTab',
      'scripting',
    ],
    host_permissions: ['<all_urls>'],
    commands: {
      '_execute_action': {
        suggested_key: {
          default: 'Ctrl+Shift+S',
          mac: 'Command+Shift+S',
        },
        description: '快速标记选中内容 / 打开下回',
      },
    },
  },
});
