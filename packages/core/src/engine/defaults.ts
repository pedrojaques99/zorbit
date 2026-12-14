import type { Action, MouseMap } from './types.js';
import { DEFAULT_SHAREX } from './ahk.js';

const a = (id: string, name: string, group: string, kind: Action['kind'], value: string, icon: string): Action => ({ id, name, group, kind, value, icon });

/** The starter library. Screenshots first: that is what people reach for the most. */
export const DEFAULT_LIBRARY: Action[] = [
  a('shot-region', 'Screenshot region', 'Capture', 'sharex', 'RectangleRegion', 'crop'),
  a('shot-screen', 'Screenshot screen', 'Capture', 'sharex', 'PrintScreen', 'monitor'),
  a('shot-window', 'Screenshot window', 'Capture', 'sharex', 'ActiveWindow', 'app-window'),
  a('shot-last', 'Repeat last region', 'Capture', 'sharex', 'LastRegion', 'repeat'),
  a('shot-scroll', 'Scrolling screenshot', 'Capture', 'sharex', 'ScrollingCapture', 'scroll-text'),
  a('shot-pin', 'Pin region to screen', 'Capture', 'sharex', 'PinToScreenFromScreen', 'pin'),
  a('record', 'Record screen', 'Capture', 'sharex', 'ScreenRecorder', 'video'),
  a('record-gif', 'Record GIF', 'Capture', 'sharex', 'ScreenRecorderGIF', 'film'),
  a('ocr', 'Copy text from screen', 'Capture', 'sharex', 'OCR', 'scan-text'),
  a('color-picker', 'Color picker', 'Capture', 'sharex', 'ScreenColorPicker', 'pipette'),
  a('ruler', 'Ruler', 'Capture', 'sharex', 'Ruler', 'ruler'),
  a('shots-folder', 'Screenshots folder', 'Capture', 'sharex', 'OpenScreenshotsFolder', 'folder-open'),

  a('orbit', 'Orbit menu', 'System', 'orbit', '', 'orbit'),
  a('clipboard-history', 'Clipboard history', 'System', 'keys', '#v', 'clipboard-list'),
  a('copy', 'Copy', 'System', 'keys', '^c', 'copy'),
  a('paste', 'Paste', 'System', 'keys', '^v', 'clipboard-paste'),
  a('undo', 'Undo', 'System', 'keys', '^z', 'undo-2'),
  a('redo', 'Redo', 'System', 'keys', '^+z', 'redo-2'),
  a('task-view', 'Task view', 'System', 'keys', '#{Tab}', 'layout-grid'),
  a('desktop', 'Show desktop', 'System', 'keys', '#d', 'monitor-off'),
  a('emoji', 'Emoji picker', 'System', 'keys', '#.', 'smile'),
  a('play-pause', 'Play / pause', 'System', 'keys', '{Media_Play_Pause}', 'play'),
  a('mute', 'Mute', 'System', 'keys', '{Volume_Mute}', 'volume-x'),

  a('back', 'Back', 'Browser', 'keys', '!{Left}', 'arrow-left'),
  a('forward', 'Forward', 'Browser', 'keys', '!{Right}', 'arrow-right'),
  a('close-tab', 'Close tab', 'Browser', 'keys', '^w', 'x'),
  a('reopen-tab', 'Reopen closed tab', 'Browser', 'keys', '^+t', 'rotate-ccw'),
  a('new-tab', 'New tab', 'Browser', 'keys', '^t', 'plus'),
  a('devtools', 'DevTools', 'Browser', 'keys', '^+i', 'square-terminal'),

  a('copy-path', 'Copy path', 'Explorer', 'keys', '^+c', 'link'),
  a('new-folder', 'New folder', 'Explorer', 'keys', '^+n', 'folder-plus'),
  a('rename', 'Rename', 'Explorer', 'keys', '{F2}', 'pencil'),
  a('properties', 'Properties', 'Explorer', 'keys', '!{Enter}', 'info'),

  a('figma-copy-png', 'Copy as PNG', 'Figma', 'keys', '^+c', 'image'),
  a('figma-copy-props', 'Copy properties', 'Figma', 'keys', '^!c', 'paintbrush'),
  a('figma-paste-props', 'Paste properties', 'Figma', 'keys', '^!v', 'paint-roller'),
  a('figma-zoom-sel', 'Zoom to selection', 'Figma', 'keys', '+2', 'scan'),
  a('figma-auto-layout', 'Auto layout', 'Figma', 'keys', '+a', 'layout-panel-left'),
  a('figma-component', 'Create component', 'Figma', 'keys', '^!k', 'component'),

  a('ps-transform', 'Free transform', 'Photoshop', 'keys', '^t', 'move-diagonal'),
  a('ps-stamp', 'Stamp visible', 'Photoshop', 'keys', '^!+e', 'stamp'),
  a('ps-export-as', 'Export as', 'Photoshop', 'keys', '^!+w', 'file-output'),
  a('ps-new', 'New (from clipboard)', 'Photoshop', 'keys', '^n', 'file-image'),

  a('ai-outline', 'Outline view', 'Illustrator', 'keys', '^y', 'pen-tool'),
  a('ai-repeat', 'Transform again', 'Illustrator', 'keys', '^d', 'copy-plus'),
  a('ai-group', 'Group', 'Illustrator', 'keys', '^g', 'group'),

  a('pr-export-frame', 'Export frame', 'Premiere', 'keys', '^+e', 'camera'),
  a('pr-cut', 'Add edit', 'Premiere', 'keys', '^k', 'scissors'),
  a('pr-ripple', 'Ripple delete', 'Premiere', 'keys', '+{Delete}', 'delete'),
  a('pr-marker', 'Add marker', 'Premiere', 'keys', 'm', 'bookmark'),

  a('code-palette', 'Command palette', 'Code', 'keys', '^+p', 'command'),
  a('code-file', 'Go to file', 'Code', 'keys', '^p', 'file-search'),
  a('code-terminal', 'Toggle terminal', 'Code', 'keys', '^`', 'terminal'),
];

export function defaultMap(): MouseMap {
  return {
    version: 1,
    settings: { enabled: false, holdMs: 220, slopPx: 6, gesturePx: 40, sharex: DEFAULT_SHAREX, ahk: 'C:\\Program Files\\AutoHotkey\\v2\\AutoHotkey64.exe' },
    keyboard: [],
    library: DEFAULT_LIBRARY.map((x) => ({ ...x })),
    apps: [
      { id: 'global', name: 'All apps', exes: [], orbit: ['shot-region', 'shot-scroll', 'ocr', 'record', 'color-picker', 'clipboard-history'],
        bindings: [{ control: 'hold-middle', action: 'orbit' }, { control: 'back', action: 'back' }, { control: 'forward', action: 'forward' }] },
      { id: 'chrome', name: 'Chrome', exes: ['chrome.exe', 'msedge.exe', 'brave.exe'], orbit: ['shot-scroll', 'shot-region', 'reopen-tab', 'devtools', 'ocr', 'clipboard-history'],
        bindings: [
          { control: 'gesture-left', action: 'back' }, { control: 'gesture-right', action: 'forward' },
          { control: 'gesture-down', action: 'close-tab' }, { control: 'gesture-up', action: 'reopen-tab' },
        ] },
      { id: 'explorer', name: 'File Explorer', exes: ['explorer.exe'], orbit: ['copy-path', 'new-folder', 'rename', 'properties', 'shot-region', 'clipboard-history'], bindings: [] },
      { id: 'figma', name: 'Figma', exes: ['Figma.exe'], orbit: ['figma-copy-png', 'shot-region', 'figma-copy-props', 'figma-paste-props', 'figma-zoom-sel', 'figma-auto-layout'], bindings: [] },
      { id: 'photoshop', name: 'Photoshop', exes: ['Photoshop.exe'], orbit: ['shot-region', 'ps-new', 'ps-export-as', 'ps-stamp', 'ps-transform', 'color-picker'], bindings: [] },
      { id: 'illustrator', name: 'Illustrator', exes: ['Illustrator.exe'], orbit: ['ai-outline', 'ai-repeat', 'ai-group', 'shot-region', 'color-picker'], bindings: [] },
      { id: 'premiere', name: 'Premiere Pro', exes: ['Adobe Premiere Pro.exe'], orbit: ['pr-export-frame', 'pr-cut', 'pr-ripple', 'pr-marker', 'shot-region'], bindings: [] },
      { id: 'code', name: 'VS Code · Cursor', exes: ['Code.exe', 'Cursor.exe'], orbit: ['code-palette', 'code-file', 'code-terminal', 'shot-region', 'clipboard-history', 'undo'], bindings: [] },
    ],
  };
}
