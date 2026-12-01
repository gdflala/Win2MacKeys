ObjC.import("Cocoa");
ObjC.import("WebKit");
ObjC.import("CoreGraphics");
ObjC.import("ApplicationServices");

// ============================================================================
// Constants & Paths
// ============================================================================
const APP_BUNDLE_ID = "com.win2mac.keys";
const LAUNCH_AGENT_LABEL = "com.win2mac.keys";

const MOD_CMD = Number($.NSEventModifierFlagCommand);
const MOD_OPT = Number($.NSEventModifierFlagOption);
const MOD_CTRL = Number($.NSEventModifierFlagControl);
const MOD_SHIFT = Number($.NSEventModifierFlagShift);
const MOD_MASK = MOD_CMD | MOD_OPT | MOD_CTRL | MOD_SHIFT;

const PRESETS = {
  opt_slash: { keyCode: 44, mods: MOD_OPT },
  cmd_shift_slash: { keyCode: 44, mods: MOD_CMD | MOD_SHIFT },
  ctrl_opt_space: { keyCode: 49, mods: MOD_CTRL | MOD_OPT },
  ctrl_shift_k: { keyCode: 40, mods: MOD_CTRL | MOD_SHIFT },
  none: null
};

const GLYPH_MAP = {
  2: "⇥", 4: "⌤", 9: "Space", 10: "⌫", 11: "↩",
  23: "⌦", 27: "⎋", 98: "⇞", 99: "⇟",
  100: "←", 101: "→", 102: "↖", 103: "↘",
  104: "↑", 106: "↓",
  111: "F1", 112: "F2", 113: "F3", 114: "F4",
  115: "F5", 116: "F6", 117: "F7", 118: "F8",
  119: "F9", 120: "F10", 121: "F11", 122: "F12"
};

const VKEY_MAP = {
  36: "↩", 48: "⇥", 49: "Space", 51: "⌫", 53: "⎋", 76: "⌤",
  115: "↖", 116: "⇞", 117: "⌦", 119: "↘", 121: "⇟",
  123: "←", 124: "→", 125: "↓", 126: "↑",
  122: "F1", 120: "F2", 99: "F3", 118: "F4", 96: "F5", 97: "F6",
  98: "F7", 100: "F8", 101: "F9", 109: "F10", 103: "F11", 111: "F12"
};

const KEY_TO_VCODE = {
  A: 0, S: 1, D: 2, F: 3, H: 4, G: 5, Z: 6, X: 7, C: 8, V: 9, B: 11,
  Q: 12, W: 13, E: 14, R: 15, Y: 16, T: 17,
  "1": 18, "2": 19, "3": 20, "4": 21, "6": 22, "5": 23, "=": 24,
  "9": 25, "7": 26, "-": 27, "8": 28, "0": 29, "]": 30,
  O: 31, U: 32, "[": 33, I: 34, P: 35, L: 37, J: 38, "'": 39,
  K: 40, ";": 41, "\\": 42, ",": 43, "/": 44, N: 45, M: 46, ".": 47, "`": 50,
  RETURN: 36, "↩": 36, ENTER: 76, "⌤": 76,
  TAB: 48, "⇥": 48,
  SPACE: 49,
  "⌫": 51, DELETE: 51, BACKSPACE: 51,
  ESC: 53, "⎋": 53,
  "⌦": 117,
  "←": 123, "→": 124, "↓": 125, "↑": 126,
  "↖": 115, "⇞": 116, "↘": 119, "⇟": 121,
  F1: 122, F2: 120, F3: 99, F4: 118, F5: 96, F6: 97,
  F7: 98, F8: 100, F9: 101, F10: 109, F11: 103, F12: 111
};

const SHIFTED_CHAR_MAP = {
  "?": "/", "+": "=", "_": "-", "<": ",", ">": ".", ":": ";",
  "\"": "'", "|": "\\", "~": "`", "{": "[", "}": "]"
};

const COMMON_MENU_RE = /(新建|打开|保存|关闭|撤销|重做|剪切|复制|粘贴|全选|查找|替换|刷新|重新载入|标签|窗口|全屏|最小化|隐藏|设置|偏好|打印|导出|下载|历史|书签|后退|前进|缩放|放大|缩小|退出|new|open|save|close|undo|redo|cut|copy|paste|select all|find|replace|reload|refresh|tab|window|full screen|minimize|hide|settings|preferences|print|export|download|history|bookmark|back|forward|zoom|quit)/i;

// Keep strong global references so JXA GC never collects Cocoa delegates/monitors
const G = {
  started: false,
  app: null,
  panel: null,
  webview: null,
  delegate: null,
  statusItem: null,
  statusMenu: null,
  globalMonitor: null,
  localMonitor: null,
  holdTimer: null,
  permTimer: null,
  execTimer: null,
  pendingExec: null,
  ignoreEventsUntil: 0,
  previousApp: null,
  lastFrontApp: { bundleId: "", name: "桌面", pid: 0 },
  config: null,
  shortcutsData: null,
  uiHtml: "",
  isVisible: false,
  wasTrusted: false,
  permPollCount: 0,
  lastToggleAt: 0,
  cmdDown: false,
  cmdDownAt: 0,
  otherKeyWhileCmd: false,
  lastCmdTapAt: 0
};

// ============================================================================
// File & Resource Helpers
// ============================================================================
function fm() {
  return $.NSFileManager.defaultManager;
}

function homeDir() {
  return ObjC.unwrap($.NSHomeDirectory());
}

function appSupportDir() {
  return homeDir() + "/Library/Application Support/Win2MacKeys";
}

function configPath() {
  return appSupportDir() + "/config.json";
}

function readTextFile(path) {
  const err = Ref();
  const str = $.NSString.stringWithContentsOfFileEncodingError($(path), $.NSUTF8StringEncoding, err);
  if (!str) return null;
  return ObjC.unwrap(str);
}

function writeTextFile(path, content) {
  const dir = ObjC.unwrap($(path).stringByDeletingLastPathComponent);
  const err = Ref();
  fm().createDirectoryAtPathWithIntermediateDirectoriesAttributesError($(dir), true, $.NSDictionary.dictionary, err);
  $(content).writeToFileAtomicallyEncodingError($(path), true, $.NSUTF8StringEncoding, err);
}

function resolveResourcePath(filename) {
  const bundleRes = $.NSBundle.mainBundle.resourcePath;
  if (bundleRes) {
    const p1 = ObjC.unwrap(bundleRes) + "/" + filename;
    if (fm().fileExistsAtPath($(p1))) return p1;
  }
  const devPath = homeDir() + "/Documents/AntigravityTools/Win2MacKeys/src/" + filename;
  if (fm().fileExistsAtPath($(devPath))) return devPath;
  return null;
}

function loadResources() {
  const htmlPath = resolveResourcePath("ui.html");
  G.uiHtml = htmlPath ? (readTextFile(htmlPath) || "<html><body>UI not found</body></html>") : "<html><body>UI missing</body></html>";

  const jsonPath = resolveResourcePath("shortcuts.json");
  if (jsonPath) {
    try {
      G.shortcutsData = JSON.parse(readTextFile(jsonPath));
    } catch (e) {
      G.shortcutsData = { keyMap: [], systemShortcuts: [], appShortcuts: {} };
    }
  } else {
    G.shortcutsData = { keyMap: [], systemShortcuts: [], appShortcuts: {} };
  }
}

function loadConfig() {
  const defaults = {
    comboPreset: "opt_slash",
    doubleCmd: true,
    holdCmd: false,
    launchAtLogin: isLaunchAtLoginEnabled(),
    pinnedIds: [],
    usageCounts: {}
  };
  const raw = readTextFile(configPath());
  if (!raw) {
    G.config = defaults;
    return;
  }
  try {
    G.config = Object.assign({}, defaults, JSON.parse(raw));
    G.config.launchAtLogin = isLaunchAtLoginEnabled();
  } catch (e) {
    G.config = defaults;
  }
}

function saveConfig(newCfg) {
  G.config = Object.assign({}, G.config, newCfg);
  writeTextFile(configPath(), JSON.stringify(G.config, null, 2));
}

// ============================================================================
// Launch at Login (LaunchAgent)
// ============================================================================
function launchAgentPath() {
  return homeDir() + "/Library/LaunchAgents/" + LAUNCH_AGENT_LABEL + ".plist";
}

function isLaunchAtLoginEnabled() {
  return !!fm().fileExistsAtPath($(launchAgentPath()));
}

function setLaunchAtLogin(enabled) {
  const path = launchAgentPath();
  if (!enabled) {
    if (fm().fileExistsAtPath($(path))) {
      const err = Ref();
      fm().removeItemAtPathError($(path), err);
    }
    return;
  }
  const bundlePath = ObjC.unwrap($.NSBundle.mainBundle.bundlePath);
  if (!bundlePath || !bundlePath.endsWith(".app")) return;

  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LAUNCH_AGENT_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/open</string>
    <string>-a</string>
    <string>${bundlePath}</string>
  </array>
  <key>RunAtLoad</key>
  <true/>
</dict>
</plist>
`;
  writeTextFile(path, plist);
}

// ============================================================================
// Accessibility & Active App Menu Scanner
// ============================================================================
function isTrusted(prompt) {
  let trusted = false;
  if (prompt) {
    const opts = $.NSDictionary.dictionaryWithObjectForKey($(!0), $("AXTrustedCheckOptionPrompt"));
    trusted = !!$.AXIsProcessTrustedWithOptions(opts);
  } else {
    trusted = !!$.AXIsProcessTrusted();
  }
  if (trusted && !G.wasTrusted) {
    G.wasTrusted = true;
    if (G.started) setupEventMonitors();
  }
  return trusted;
}

function openAccessibilitySettings() {
  isTrusted(true);
  startPermPollTimer();
  const url = $.NSURL.URLWithString($("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"));
  $.NSWorkspace.sharedWorkspace.openURL(url);
}

function axCopy(el, attr) {
  const out = Ref();
  const err = $.AXUIElementCopyAttributeValue(el, $(attr), out);
  if (Number(err) !== 0 || !out[0]) return null;
  try {
    return ObjC.castRefToObject(out[0]);
  } catch (e) {
    return out[0];
  }
}

function axString(el, attr) {
  const obj = axCopy(el, attr);
  if (!obj) return "";
  try {
    const v = ObjC.unwrap(obj);
    return (typeof v === "string") ? v : "";
  } catch (e) {
    return "";
  }
}

function axNumber(el, attr, fallback) {
  const obj = axCopy(el, attr);
  if (!obj) return fallback;
  try {
    const v = ObjC.unwrap(obj);
    return (typeof v === "number") ? v : fallback;
  } catch (e) {
    return fallback;
  }
}

function axBool(el, attr, fallback) {
  const obj = axCopy(el, attr);
  if (!obj) return fallback;
  try {
    const v = ObjC.unwrap(obj);
    if (typeof v === "boolean") return v;
    if (typeof v === "number") return v !== 0;
    return fallback;
  } catch (e) {
    return fallback;
  }
}

function formatAXShortcut(itemEl) {
  const cmdChar = axString(itemEl, "AXMenuItemCmdChar");
  const cmdVKey = axNumber(itemEl, "AXMenuItemCmdVirtualKey", -1);
  const cmdGlyph = axNumber(itemEl, "AXMenuItemCmdGlyph", -1);
  const mods = axNumber(itemEl, "AXMenuItemCmdModifiers", 0);

  let keyStr = "";
  if (cmdChar && cmdChar.trim().length > 0) {
    keyStr = cmdChar === " " ? "Space" : cmdChar.toUpperCase();
  }
  if (!keyStr && cmdVKey >= 0 && VKEY_MAP[cmdVKey]) {
    keyStr = VKEY_MAP[cmdVKey];
  }
  if (!keyStr && cmdGlyph >= 0 && GLYPH_MAP[cmdGlyph]) {
    keyStr = GLYPH_MAP[cmdGlyph];
  }
  if (!keyStr) return null;

  const hasNoCmd = (mods & 8) !== 0;
  const hasShift = (mods & 1) !== 0;
  const hasOpt = (mods & 2) !== 0;
  const hasCtrl = (mods & 4) !== 0;
  const hasCmd = !hasNoCmd;

  const keys = [];
  if (hasCtrl) keys.push("⌃");
  if (hasOpt) keys.push("⌥");
  if (hasShift) keys.push("⇧");
  if (hasCmd) keys.push("⌘");
  keys.push(keyStr);
  return keys;
}

function scanAppMenuShortcuts(pid) {
  if (!pid || !isTrusted(false)) return [];
  const results = [];
  const seen = new Set();
  try {
    const appEl = $.AXUIElementCreateApplication(pid);
    const menuBar = axCopy(appEl, "AXMenuBar");
    if (!menuBar) return [];

    const topMenus = axCopy(menuBar, "AXChildren");
    if (!topMenus || typeof topMenus.count === "undefined") return [];

    const topCount = Number(topMenus.count);
    let visited = 0;
    const MAX_ITEMS = 280;

    function walkMenu(menuEl, pathParts, depth) {
      if (depth > 3 || visited >= MAX_ITEMS) return;
      const children = axCopy(menuEl, "AXChildren");
      if (!children || typeof children.count === "undefined") return;
      const count = Number(children.count);
      for (let i = 0; i < count && visited < MAX_ITEMS; i++) {
        visited++;
        const child = children.objectAtIndex(i);
        const role = axString(child, "AXRole");
        if (role === "AXMenu") {
          walkMenu(child, pathParts, depth + 1);
          continue;
        }
        if (role !== "AXMenuItem") continue;

        const title = axString(child, "AXTitle").trim();
        if (!title) continue;

        if (!axBool(child, "AXEnabled", true)) continue;

        const macKeys = formatAXShortcut(child);
        if (macKeys && macKeys.length > 0) {
          const sig = title + "::" + macKeys.join("+");
          if (!seen.has(sig)) {
            seen.add(sig);
            const isCommon = COMMON_MENU_RE.test(title);
            const freq = isCommon ? 86 : Math.max(40, 62 - depth * 6);
            results.push({
              title,
              mac: macKeys,
              menuPath: pathParts.concat([title]).join(" › "),
              freq,
              keywords: pathParts.join(" ")
            });
          }
        }

        const subChildren = axCopy(child, "AXChildren");
        if (subChildren && typeof subChildren.count !== "undefined" && Number(subChildren.count) > 0) {
          walkMenu(child, pathParts.concat([title]), depth + 1);
        }
      }
    }

    // Start from index 1 to skip the Apple () menu
    for (let i = 1; i < topCount && visited < MAX_ITEMS; i++) {
      const topItem = topMenus.objectAtIndex(i);
      const topTitle = axString(topItem, "AXTitle").trim();
      if (!topTitle) continue;
      walkMenu(topItem, [topTitle], 1);
    }
  } catch (e) {}

  return results;
}

function captureFrontmostApp() {
  const front = $.NSWorkspace.sharedWorkspace.frontmostApplication;
  if (!front) return;
  const bid = front.bundleIdentifier ? ObjC.unwrap(front.bundleIdentifier) : "";
  const name = front.localizedName ? ObjC.unwrap(front.localizedName) : "桌面";
  const pid = Number(front.processIdentifier);

  // Don't overwrite previousApp with ourselves
  const myPid = Number($.NSProcessInfo.processInfo.processIdentifier);
  if (pid === myPid || bid === APP_BUNDLE_ID || bid === "com.apple.osascript") {
    return;
  }
  G.previousApp = front;
  G.lastFrontApp = { bundleId: bid, name: name, pid: pid };
}

// ============================================================================
// UI Bridge & Panel Management
// ============================================================================
function evalWebJS(js) {
  if (!G.webview) return;
  G.webview.evaluateJavaScriptCompletionHandler($(js), function() {});
}

function pushStateToWebView(options) {
  if (!G.webview) return;
  const opts = options || {};
  let liveShortcuts = [];
  try {
    liveShortcuts = scanAppMenuShortcuts(G.lastFrontApp.pid);
  } catch (e) {
    liveShortcuts = [];
  }
  const payload = {
    trusted: isTrusted(false),
    frontApp: { bundleId: G.lastFrontApp.bundleId, name: G.lastFrontApp.name },
    liveMenuShortcuts: liveShortcuts,
    data: G.shortcutsData,
    config: G.config,
    resetView: !!opts.resetView,
    focusSearch: !!opts.focusSearch
  };
  const jsonStr = JSON.stringify(payload)
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  const js = "window.receiveAppState && window.receiveAppState(" + jsonStr + ");";
  evalWebJS(js);
}

function positionPanelOnActiveScreen() {
  const mouse = $.NSEvent.mouseLocation;
  const screens = $.NSScreen.screens;
  let targetScreen = $.NSScreen.mainScreen;
  for (let i = 0; i < Number(screens.count); i++) {
    const scr = screens.objectAtIndex(i);
    const f = scr.frame;
    if (
      mouse.x >= f.origin.x && mouse.x <= f.origin.x + f.size.width &&
      mouse.y >= f.origin.y && mouse.y <= f.origin.y + f.size.height
    ) {
      targetScreen = scr;
      break;
    }
  }
  const vf = targetScreen.visibleFrame;
  const w = 880;
  const h = 610;
  const x = vf.origin.x + (vf.size.width - w) / 2;
  const y = vf.origin.y + (vf.size.height - h) / 2 + 24;
  G.panel.setFrameDisplay($.NSMakeRect(x, y, w, h), true);
}

function showHUD(openSettings) {
  const now = Date.now();
  G.lastToggleAt = now;
  captureFrontmostApp();
  positionPanelOnActiveScreen();

  $.NSApp.activateIgnoringOtherApps(true);
  G.panel.makeKeyAndOrderFront(null);
  G.panel.makeFirstResponder(G.webview);
  G.isVisible = true;

  pushStateToWebView({ resetView: true, focusSearch: !openSettings });
  if (openSettings) {
    evalWebJS("state.showingSettings = true; renderAll();");
  }
  startPermPollTimer();
}

function hideHUD() {
  G.lastToggleAt = Date.now();
  G.isVisible = false;
  stopPermPollTimer();
  G.panel.orderOut(null);
  if (G.previousApp) {
    G.previousApp.activateWithOptions($.NSApplicationActivateIgnoringOtherApps);
  }
}

function toggleHUD() {
  const now = Date.now();
  if (now - G.lastToggleAt < 250) return;
  if (G.isVisible) hideHUD();
  else showHUD(false);
}

function startPermPollTimer() {
  stopPermPollTimer();
  if (isTrusted(false)) return;
  G.permPollCount = 0;
  G.permTimer = $.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(
    1.5, G.delegate, "onPermPollTimer:", null, true
  );
}

function stopPermPollTimer() {
  if (G.permTimer) {
    try { G.permTimer.invalidate; } catch (e) {}
    G.permTimer = null;
  }
}

// ============================================================================
// Command Execution (CGEvent Keystroke & AXPress Menu Fallback)
// ============================================================================
function parseMacKeysToChord(macKeys) {
  if (!Array.isArray(macKeys) || macKeys.length === 0) return null;
  // Special case: double Shift (e.g. IntelliJ Search Everywhere)
  if (macKeys.length === 2 && macKeys[0] === "⇧" && macKeys[1] === "⇧") {
    return { doubleShift: true };
  }

  let flags = 0;
  let mainKey = null;
  let useForwardDelete = false;

  for (let i = 0; i < macKeys.length; i++) {
    const token = String(macKeys[i]).trim();
    if (token === "⌘") flags |= Number($.kCGEventFlagMaskCommand);
    else if (token === "⇧") flags |= Number($.kCGEventFlagMaskShift);
    else if (token === "⌥") flags |= Number($.kCGEventFlagMaskAlternate);
    else if (token === "⌃") flags |= Number($.kCGEventFlagMaskControl);
    else if (token === "Fn") useForwardDelete = true;
    else mainKey = token;
  }

  if (!mainKey) return null;
  // Reject range / multi-choice notation like "← / →" or "1~8"
  if (mainKey.indexOf(" / ") >= 0 || mainKey.indexOf("~") >= 0) return null;

  if (useForwardDelete && (mainKey === "⌫" || mainKey === "Delete")) {
    return { keyCode: 117, flags: flags };
  }

  let lookup = mainKey;
  if (SHIFTED_CHAR_MAP[lookup]) {
    lookup = SHIFTED_CHAR_MAP[lookup];
    flags |= Number($.kCGEventFlagMaskShift);
  }
  const upper = lookup.toUpperCase();
  const keyCode = KEY_TO_VCODE[lookup] !== undefined ? KEY_TO_VCODE[lookup] : KEY_TO_VCODE[upper];
  if (keyCode === undefined) return null;

  return { keyCode, flags };
}

function postKeyChord(chord) {
  if (!chord) return false;
  G.ignoreEventsUntil = Date.now() + 250;

  if (chord.doubleShift) {
    const shiftFlag = Number($.kCGEventFlagMaskShift);
    for (let i = 0; i < 2; i++) {
      const d = $.CGEventCreateKeyboardEvent(null, 56, true);
      $.CGEventSetFlags(d, shiftFlag);
      $.CGEventPost($.kCGHIDEventTap, d);
      const u = $.CGEventCreateKeyboardEvent(null, 56, false);
      $.CGEventSetFlags(u, 0);
      $.CGEventPost($.kCGHIDEventTap, u);
    }
    return true;
  }

  const down = $.CGEventCreateKeyboardEvent(null, chord.keyCode, true);
  $.CGEventSetFlags(down, chord.flags);
  $.CGEventPost($.kCGHIDEventTap, down);

  const up = $.CGEventCreateKeyboardEvent(null, chord.keyCode, false);
  $.CGEventSetFlags(up, chord.flags);
  $.CGEventPost($.kCGHIDEventTap, up);
  return true;
}

function pressMenuByPath(pid, menuPath) {
  if (!pid || !menuPath || !isTrusted(false)) return false;
  const parts = String(menuPath).split(" › ").map(s => s.trim()).filter(Boolean);
  if (parts.length < 2) return false;

  try {
    const appEl = $.AXUIElementCreateApplication(pid);
    const menuBar = axCopy(appEl, "AXMenuBar");
    if (!menuBar) return false;

    let currentContainer = menuBar;
    let targetEl = null;

    for (let p = 0; p < parts.length; p++) {
      const name = parts[p];
      const children = axCopy(currentContainer, "AXChildren");
      if (!children || typeof children.count === "undefined") return false;

      let matched = null;
      const count = Number(children.count);
      for (let i = 0; i < count; i++) {
        const child = children.objectAtIndex(i);
        const role = axString(child, "AXRole");
        if (role === "AXMenu") {
          // Descend into intermediate AXMenu wrapper
          const sub = axCopy(child, "AXChildren");
          if (sub && typeof sub.count !== "undefined") {
            const subCount = Number(sub.count);
            for (let j = 0; j < subCount; j++) {
              const item = sub.objectAtIndex(j);
              if (axString(item, "AXTitle").trim() === name) {
                matched = item;
                break;
              }
            }
          }
        } else if (axString(child, "AXTitle").trim() === name) {
          matched = child;
        }
        if (matched) break;
      }
      if (!matched) return false;

      if (p === parts.length - 1) {
        targetEl = matched;
      } else {
        const subChildren = axCopy(matched, "AXChildren");
        if (!subChildren || typeof subChildren.count === "undefined" || Number(subChildren.count) === 0) return false;
        currentContainer = subChildren.objectAtIndex(0);
      }
    }

    if (targetEl) {
      return Number($.AXUIElementPerformAction(targetEl, $("AXPress"))) === 0;
    }
  } catch (e) {}
  return false;
}

function executeShortcutCommand(payload) {
  if (!payload) return;
  if (G.execTimer) {
    try { G.execTimer.invalidate; } catch (e) {}
    G.execTimer = null;
  }
  G.pendingExec = {
    mac: payload.mac || [],
    menuPath: payload.menuPath || "",
    pid: G.lastFrontApp.pid || 0
  };
  hideHUD();
  G.execTimer = $.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(
    0.16, G.delegate, "onExecutePendingTimer:", null, false
  );
}

// ============================================================================
// Global & Local Hotkey Handling
// ============================================================================
function cancelHoldTimer() {
  if (G.holdTimer) {
    try { G.holdTimer.invalidate; } catch (e) {}
    G.holdTimer = null;
  }
}

function handleKeyboardEvent(event) {
  const type = Number(event.type);
  const flags = Number(event.modifierFlags) & MOD_MASK;
  const now = Date.now();
  if (now < G.ignoreEventsUntil) return;

  // KeyDown = 10, FlagsChanged = 12
  if (type === 10) {
    const keyCode = Number(event.keyCode);
    if (G.cmdDown) {
      G.otherKeyWhileCmd = true;
      cancelHoldTimer();
    }

    // Esc while visible closes HUD immediately
    if (G.isVisible && keyCode === 53 && flags === 0) {
      hideHUD();
      return;
    }

    // Check configured combo preset
    const presetKey = G.config.comboPreset || "opt_slash";
    const preset = PRESETS[presetKey];
    if (preset && keyCode === preset.keyCode && flags === preset.mods) {
      toggleHUD();
    }
    return;
  }

  if (type === 12) {
    const cmdPressed = (flags & MOD_CMD) !== 0;
    const onlyCmd = flags === MOD_CMD;

    if (cmdPressed && !G.cmdDown) {
      if (onlyCmd) {
        G.cmdDown = true;
        G.cmdDownAt = now;
        G.otherKeyWhileCmd = false;

        if (G.config.holdCmd && !G.isVisible) {
          cancelHoldTimer();
          G.holdTimer = $.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(
            0.6, G.delegate, "onHoldCmdTimer:", null, false
          );
        }
      } else {
        G.otherKeyWhileCmd = true;
        cancelHoldTimer();
      }
    } else if (cmdPressed && G.cmdDown && !onlyCmd) {
      G.otherKeyWhileCmd = true;
      cancelHoldTimer();
    } else if (!cmdPressed && G.cmdDown) {
      cancelHoldTimer();
      const heldMs = now - G.cmdDownAt;
      const cleanTap = !G.otherKeyWhileCmd && heldMs < 280;
      G.cmdDown = false;
      G.otherKeyWhileCmd = false;

      if (cleanTap && G.config.doubleCmd) {
        if (now - G.lastCmdTapAt < 380) {
          G.lastCmdTapAt = 0;
          toggleHUD();
        } else {
          G.lastCmdTapAt = now;
        }
      }
    }
  }
}

function setupEventMonitors() {
  if (G.globalMonitor) {
    $.NSEvent.removeMonitor(G.globalMonitor);
    G.globalMonitor = null;
  }
  if (G.localMonitor) {
    $.NSEvent.removeMonitor(G.localMonitor);
    G.localMonitor = null;
  }
  const mask = $.NSEventMaskKeyDown | $.NSEventMaskFlagsChanged;
  G.globalMonitor = $.NSEvent.addGlobalMonitorForEventsMatchingMaskHandler(mask, function(ev) {
    handleKeyboardEvent(ev);
  });
  G.localMonitor = $.NSEvent.addLocalMonitorForEventsMatchingMaskHandler(mask, function(ev) {
    handleKeyboardEvent(ev);
    return ev;
  });
}

// ============================================================================
// Objective-C Subclasses & UI Initialization
// ============================================================================
function registerClasses() {
  ObjC.registerSubclass({
    name: "Win2MacPanel",
    superclass: "NSPanel",
    methods: {
      "canBecomeKeyWindow": {
        types: ["bool", []],
        implementation: function() { return true; }
      },
      "canBecomeMainWindow": {
        types: ["bool", []],
        implementation: function() { return true; }
      },
      "cancelOperation:": {
        types: ["void", ["id"]],
        implementation: function() { if (G.isVisible) hideHUD(); }
      }
    }
  });

  ObjC.registerSubclass({
    name: "Win2MacDelegate",
    methods: {
      "userContentController:didReceiveScriptMessage:": {
        types: ["void", ["id", "id"]],
        implementation: function(controller, message) {
          try {
            const raw = ObjC.unwrap(message.body);
            const msg = JSON.parse(raw);
            if (msg.action === "ready") pushStateToWebView({ resetView: true, focusSearch: G.isVisible });
            else if (msg.action === "hide") hideHUD();
            else if (msg.action === "execute") executeShortcutCommand(msg.payload || {});
            else if (msg.action === "quit") $.NSApp.terminate(null);
            else if (msg.action === "openAccessibility") openAccessibilitySettings();
            else if (msg.action === "saveConfig") saveConfig(msg.payload || {});
            else if (msg.action === "setLaunchAtLogin") setLaunchAtLogin(!!(msg.payload && msg.payload.enabled));
          } catch (e) {}
        }
      },
      "windowDidResignKey:": {
        types: ["void", ["id"]],
        implementation: function(notification) {
          if (G.isVisible) {
            // Avoid fighting with toggle debounce
            if (Date.now() - G.lastToggleAt > 180) {
              G.isVisible = false;
              G.panel.orderOut(null);
            }
          }
        }
      },
      "onShowHUD:": {
        types: ["void", ["id"]],
        implementation: function() { showHUD(false); }
      },
      "onOpenSettings:": {
        types: ["void", ["id"]],
        implementation: function() { showHUD(true); }
      },
      "onOpenAccessibility:": {
        types: ["void", ["id"]],
        implementation: function() { openAccessibilitySettings(); }
      },
      "onQuit:": {
        types: ["void", ["id"]],
        implementation: function() { $.NSApp.terminate(null); }
      },
      "onHoldCmdTimer:": {
        types: ["void", ["id"]],
        implementation: function() {
          G.holdTimer = null;
          if (G.cmdDown && !G.otherKeyWhileCmd && !G.isVisible && G.config.holdCmd) {
            showHUD(false);
          }
        }
      },
      "onPermPollTimer:": {
        types: ["void", ["id"]],
        implementation: function() {
          G.permPollCount = (G.permPollCount || 0) + 1;
          if (isTrusted(false)) {
            stopPermPollTimer();
            if (G.isVisible) {
              pushStateToWebView({ resetView: false, focusSearch: false });
            }
            return;
          }
          if (!G.isVisible && G.permPollCount > 60) {
            stopPermPollTimer();
          }
        }
      },
      "onExecutePendingTimer:": {
        types: ["void", ["id"]],
        implementation: function() {
          G.execTimer = null;
          const job = G.pendingExec;
          G.pendingExec = null;
          if (!job) return;
          const chord = parseMacKeysToChord(job.mac);
          if (chord) {
            postKeyChord(chord);
          } else if (job.menuPath) {
            pressMenuByPath(job.pid, job.menuPath);
          }
        }
      }
    }
  });
}

function setupPanelAndWebView() {
  const rect = $.NSMakeRect(0, 0, 880, 610);
  G.panel = $.Win2MacPanel.alloc.initWithContentRectStyleMaskBackingDefer(
    rect,
    $.NSWindowStyleMaskBorderless,
    $.NSBackingStoreBuffered,
    false
  );
  G.panel.level = $.NSFloatingWindowLevel;
  G.panel.collectionBehavior = $.NSWindowCollectionBehaviorCanJoinAllSpaces | $.NSWindowCollectionBehaviorFullScreenAuxiliary;
  G.panel.opaque = false;
  G.panel.backgroundColor = $.NSColor.clearColor;
  G.panel.hasShadow = true;
  G.panel.movableByWindowBackground = true;
  G.panel.delegate = G.delegate;

  const config = $.WKWebViewConfiguration.alloc.init;
  config.websiteDataStore = $.WKWebsiteDataStore.nonPersistentDataStore;
  config.userContentController.addScriptMessageHandlerName(G.delegate, $("app"));

  G.webview = $.WKWebView.alloc.initWithFrameConfiguration(rect, config);
  G.webview.autoresizingMask = $.NSViewWidthSizable | $.NSViewHeightSizable;
  G.webview.setValueForKey($(!1), $("drawsBackground"));
  G.webview.loadHTMLStringBaseURL($(G.uiHtml), $.NSURL.URLWithString($("about:blank")));

  G.panel.contentView.addSubview(G.webview);
}

function setupStatusBar() {
  G.statusItem = $.NSStatusBar.systemStatusBar.statusItemWithLength($.NSVariableStatusItemLength);
  G.statusItem.button.title = "⌘?";
  G.statusItem.button.toolTip = "Win2Mac 快捷键助手";

  const menu = $.NSMenu.alloc.init;

  const itemShow = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent($("打开快捷键面板"), "onShowHUD:", $(""));
  itemShow.target = G.delegate;
  menu.addItem(itemShow);

  const itemSettings = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent($("呼出热键设置..."), "onOpenSettings:", $(""));
  itemSettings.target = G.delegate;
  menu.addItem(itemSettings);

  const itemPerm = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent($("授予辅助功能权限"), "onOpenAccessibility:", $(""));
  itemPerm.target = G.delegate;
  menu.addItem(itemPerm);

  menu.addItem($.NSMenuItem.separatorItem);

  const itemQuit = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent($("退出 Win2Mac 快捷键"), "onQuit:", $(""));
  itemQuit.target = G.delegate;
  menu.addItem(itemQuit);

  G.statusMenu = menu;
  G.statusItem.menu = menu;
}

// ============================================================================
// Bootstrap
// ============================================================================
function startApp() {
  if (G.started) return;
  G.started = true;

  G.app = $.NSApplication.sharedApplication;
  G.app.setActivationPolicy($.NSApplicationActivationPolicyAccessory);

  loadResources();
  loadConfig();
  registerClasses();

  G.delegate = $.Win2MacDelegate.alloc.init;
  G.wasTrusted = isTrusted(false);
  setupPanelAndWebView();
  setupStatusBar();
  setupEventMonitors();

  // Show HUD once on first launch so user immediately sees it works
  $.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(
    0.35, G.delegate, "onShowHUD:", null, false
  );
}

function run() {
  if (!G.started) startApp();
  else showHUD(false);
}

function reopen() {
  if (!G.started) startApp();
  else showHUD(false);
}

startApp();
