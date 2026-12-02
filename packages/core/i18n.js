// agy-Sag — 8+1 Locale UI Strings (1:1 aligned with Obsidian Prism v1.0.8 8 locales + yue)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.__agSgI18n = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  const PACKS = {
    'zh-CN': {
      brand: 'agy-Sag',
      pillReached: '上下文已达 {pct}%',
      pillOverflow: '上下文已超限 {pct}%',
      pillStreaming: '上下文已达 {pct}%',
      pillCountdown: '上下文 {pct}% · {sec}s 后自动压缩',
      pillStallAlert: '已 {min} 分 {sec} 秒未见新输出',
      btnCompactNow: '立即压缩',
      btnFillOnly: '填入 /compact',
      btnExportMd: '导出 MD',
      btnDownloadMd: '↓ .md',
      btnDownloadMdTitle: '下载脱敏 Markdown 复盘文件 (.md)',
      btnCancelCountdown: '取消',
      btnDismiss: '忽略',
      btnSettings: '压缩阈值设置',
      toastSent: '已发送 {cmd}',
      toastFilled: '已填入 {cmd}，请按回车发送',
      toastExported: '已复制脱敏复盘 Markdown（{turns} 轮）',
      toastDownloaded: '已下载脱敏复盘文件：{file}（{turns} 轮）',
      toastExportEmpty: '当前未检测到可导出的对话轮次',
      toastDraftProtected: '检测到输入框有未发送草稿，已取消自动填入以防覆盖',
      toastStreamingBlocked: '当前回合正在生成中，请待回复结束后再压缩',
      cfgTitle: 'agy-Sag 快捷设置',
      cfgThreshold: '自动压缩',
      cfgThresholdOff: '关闭',
      cfgMode: '到达阈值时',
      cfgModeConfirm: '浮条确认',
      cfgModeFill: '仅填入',
      cfgModeSilent: '静默自动',
      cfgModeCountdown: '倒计时自动',
      cfgFocus: '压缩时优先保留',
      cfgFocusDefault: '默认',
      cfgFocusCode: '代码与报错',
      cfgFocusBookmarks: '★ 书签决策',
      cfgFocusCustom: '自定义',
      cfgFocusCustomPlaceholder: '输入压缩保留要求，如：保留改动文件与架构约束',
      compactFocusCodePrompt: '保留已修改的文件清单、未解决报错堆栈、关键命令与待办事项',
      compactFocusBookmarksPrefix: '重点保留以下已标星的关键决策与约束：',
      compactFocusBookmarksFallback: '保留本会话达成的关键架构决策、约束条件与未完成事项',
      cfgStall: '响应卡顿提醒',
      cfgStallOff: '关闭',
      cfgHint: '生成中不打断、有草稿绝不覆盖；压缩完成或回落 10% 后自动重置。',
      recoveryMsg: '压缩已完成 · 已静默保留压缩前 {n} 条关键锚点',
      recoveryFillBtn: '填入续接提示',
      recoveryCopyBtn: '复制锚点',
      recoveryDismissBtn: '关闭',
      recoveryPromptHeader: '【压缩后关键约束续接】请基于以下压缩前保留的核心决策与未竟事项继续推进：',
      recoveryFilledToast: '已将压缩前关键锚点填入输入框，确认无误后按回车发送',
      recoveryCopiedToast: '已复制压缩前关键锚点提示词',
      mdTitle: 'Antigravity 会话复盘导出',
      mdExportedAt: '导出时间',
      mdContext: '上下文占用',
      mdConversation: '会话 ID',
      mdTurn: '第 {n} 轮',
      mdUser: '用户提问',
      mdAssistant: '助手回复',
      mdBookmarkedTag: '★ 书签',
      bmStarTitle: '收藏本轮（便于长对话快速回跳）',
      bmUnstarTitle: '取消收藏本轮',
      bmFilterTitle: '仅看书签轮次',
      bmChipTitle: '查看并跳转本会话已标星轮次',
      bmDrawerTitle: '本会话书签（{n}）',
      bmJumpEmpty: '点击任意提问气泡旁的 ☆ 即可收藏关键轮次',
      bmTurnPrefix: '第 {n} 轮',
      bmCopyStars: '复制书签内容',
      bmDownloadStars: '导出书签文件',
      bmOpenVaultBtn: '全部档案库',
      btnExportBmMd: '仅导出 ★ ({n})',
      vaultTitle: '跨会话书签档案库',
      vaultSearchPlaceholder: '搜索任意会话标题、提问或结论关键词…',
      vaultEmpty: '本地暂无已收藏的跨会话书签',
      vaultNoMatch: '没有匹配该关键词的书签记录',
      vaultStats: '{sessions} 个会话 · {items} 条书签',
      vaultCopyAll: '复制合集 MD',
      vaultDownloadAll: '下载合集 .md',
      vaultClearSession: '清空此会话',
      vaultClose: '关闭',
      vaultCopiedToast: '已复制 {sessions} 个会话的脱敏书签合集',
      vaultDownloadedToast: '已下载档案库合集：{file}',
      vaultMdTitle: 'Antigravity 跨会话书签档案库导出',
      radarAll: '全部',
      radarRunning: '运行中',
      radarAwaiting: '待确认',
      radarNotifyAwaitingTitle: 'Antigravity 有会话等待你的确认',
      radarNotifyDoneTitle: 'Antigravity 会话已完成',
      radarNotifyStallTitle: 'Antigravity 当前回合疑似卡死',
      cfgModules: '扩展模块',
      cfgModDraftGuard: '草稿防丢',
      cfgModBookmarks: '对话书签',
      cfgModRadar: '对话筛选与提醒',
      cfgModWatchdog: '响应卡顿提醒',
      cfgRadarNotify: '后台桌面提醒',
      cfgNotifyOff: '关闭',
      cfgNotifyAwaiting: '仅待确认',
      cfgNotifyAll: '待确认与完成',
      pillStallElapsed: '· 本轮已运行 {min} 分 {sec} 秒',
      btnSnoozeStall: '5 分钟后再提醒',
      btnSnoozeStallTitle: '推迟 5 分钟再检查，适合运行长任务或测试',
      toastStallSnoozed: '已延后卡死预警 {min} 分钟，若仍无进展将再次提醒',
      btnCopyHandoff: '新会话交接',
      btnCopyHandoffTitle: '复制可直接贴给新会话的脱敏续接摘要',
      toastHandoffCopied: '已复制新会话交接摘要（含 {n} 条核心锚点）',
      handoffHeader: '【新会话任务交接】请基于以下前序 Antigravity 会话的关键上下文继续推进：',
      handoffGoalLabel: '任务目标',
      handoffDecisionsLabel: '关键决策与标星锚点',
      handoffLatestLabel: '最新进展',
      handoffInstruction: '请确认已接收以上上下文，直接从最新进展继续，无需重复已完成工作。',
      draftFoundMsg: '检测到未发送草稿（{chars} 字）：“{preview}”',
      draftRestoreBtn: '恢复草稿',
      draftDiscardBtn: '删除草稿',
      brandShort: 'agy-Sag',
      pillEntryTitle: 'agy-Sag · 会话状态与快捷设置',
      cardContextLabel: '上下文',
      cardBookmarksLabel: '本会话书签',
      setDescThreshold: '达到该比例且本轮空闲时自动压缩；也可在输入框敲 /clear 开全新 0% 会话并带入纯文本要点',
      setDescMode: '静默自动：不弹窗直接压缩；手动确认：弹出 1 行轻提示条由你点击触发',
      setDescModules: '每项均可单独开关，鼠标悬停或看下方说明了解用途',
      modDescDraftGuard: '自动暂存输入框未发出的长文字，意外刷新或切页后可一键找回（保留 7 天）',
      modDescBookmarks: '在消息下方「复制 / 撤回」旁加书签图标，用于长对话快速回跳、压缩后留重点及快捷键查收藏',
      modDescWatchdog: 'AI 回复长时间无输出（默认 3 分钟）时轻提醒你检查，可一键再等 5 分钟',
      modDescRadar: '在左侧会话列表顶部增加「运行中 / 待确认」筛选，窗口切后台时支持桌面提醒',
      clearKeepTip: '开同项目全新 0% 会话并带入纯文本要点（清空历史图片与工具日志，也可输入 /clear）',
      setQuickActions: '快捷工具',
      btnClearBlank: '清空重开',
      btnClearKeep: '轻量重开',
      pvAutoCompactTitle: '自动压缩',
      clearBriefHeader: '【全新会话轻续接】以下为精简纯文本要点（已清空历史图片与工具日志）：',
      clearBriefGoal: '目标',
      clearBriefKey: '关键进展',
      clearBriefNext: '接下来',
      cardOpenSettingsBtn: '完整设置 →',
      hudStallShort: '无输出 {time}',
      hudQueueShort: '队列 {n}',
      hudAutoAcceptShort: '自动审批',
      hudAutoAcceptDryRun: '审批演练',
      hudNovTitle: 'agy-NOV 已连接',
    },
    'zh-TW': {
      brand: 'agy-Sag',
      pillReached: '上下文已達 {pct}%（{used} / {max}）· 建議提前壓縮',
      pillOverflow: '上下文已超限 {pct}%（{used} / {max}）· 強烈建議立即壓縮',
      pillStreaming: '上下文已達 {pct}% · 本輪生成結束後可確認壓縮',
      pillCountdown: '上下文 {pct}% · {sec}s 後自動送出 /compact',
      pillStallAlert: '已 {min} 分 {sec} 秒未見新輸出',
      btnCompactNow: '確認壓縮 /compact',
      btnFillOnly: '僅填入',
      btnExportMd: '先匯出 MD',
      btnDownloadMd: '↓ .md',
      btnDownloadMdTitle: '下載脫敏 Markdown 復盤檔案 (.md)',
      btnCancelCountdown: '取消自動',
      btnDismiss: '本輪忽略',
      btnSettings: '壓縮閾值設定',
      toastSent: '已送出 {cmd}',
      toastFilled: '已填入 {cmd}，請按 Enter 送出',
      toastExported: '已複製脫敏復盤 Markdown（{turns} 輪）',
      toastDownloaded: '已下載脫敏復盤檔案：{file}（{turns} 輪）',
      toastExportEmpty: '目前未偵測到可匯出的對話輪次',
      toastDraftProtected: '偵測到輸入框有未送出草稿，已中止自動填入以防覆蓋',
      toastStreamingBlocked: '目前回合正在生成中，請待回覆結束後再壓縮',
      cfgTitle: 'agy-Sag 快捷設定',
      cfgThreshold: '自動壓縮',
      cfgThresholdOff: '關閉',
      cfgMode: '到達閾值時',
      cfgModeConfirm: '浮條確認',
      cfgModeFill: '僅填入',
      cfgModeSilent: '靜默自動',
      cfgModeCountdown: '倒數自動',
      cfgFocus: '壓縮時優先保留',
      cfgFocusDefault: '預設',
      cfgFocusCode: '程式碼與報錯',
      cfgFocusBookmarks: '★ 書籤決策',
      cfgFocusCustom: '自訂',
      cfgFocusCustomPlaceholder: '輸入壓縮保留要求，如：保留修改檔案與架構約束',
      compactFocusCodePrompt: '保留已修改的檔案清單、未解決報錯堆疊、關鍵指令與待辦事項',
      compactFocusBookmarksPrefix: '重點保留以下已標星的關鍵決策與約束：',
      compactFocusBookmarksFallback: '保留本會話達成的關鍵架構決策、約束條件與未完成事項',
      cfgStall: '回應卡頓提醒',
      cfgStallOff: '關閉',
      cfgHint: '生成中不打斷、有草稿絕不覆蓋；壓縮完成或回落 10% 後自動重設。',
      recoveryMsg: '壓縮已完成 · 已靜默保留壓縮前 {n} 條關鍵錨點',
      recoveryFillBtn: '填入續接提示',
      recoveryCopyBtn: '複製錨點',
      recoveryDismissBtn: '關閉',
      recoveryPromptHeader: '【壓縮後關鍵約束續接】請基於以下壓縮前保留的核心決策與未竟事項繼續推進：',
      recoveryFilledToast: '已將壓縮前關鍵錨點填入輸入框，確認後按 Enter 送出',
      recoveryCopiedToast: '已複製壓縮前關鍵錨點提示詞',
      mdTitle: 'Antigravity 會話復盤匯出',
      mdExportedAt: '匯出時間',
      mdContext: '上下文占用',
      mdConversation: '會話 ID',
      mdTurn: '第 {n} 輪',
      mdUser: '使用者提問',
      mdAssistant: '助手回覆',
      mdBookmarkedTag: '★ 書籤',
      bmStarTitle: '收藏本輪（便於長對話快速回跳）',
      bmUnstarTitle: '取消收藏本輪',
      bmFilterTitle: '僅看書籤輪次',
      bmChipTitle: '檢視並跳轉本會話已標星輪次',
      bmDrawerTitle: '本會話書籤（{n}）',
      bmJumpEmpty: '點擊任意提問氣泡旁的 ☆ 即可收藏關鍵輪次',
      bmTurnPrefix: '第 {n} 輪',
      bmCopyStars: '複製書籤內容',
      bmDownloadStars: '匯出書籤檔案',
      bmOpenVaultBtn: '全部檔案庫',
      btnExportBmMd: '僅匯出 ★ ({n})',
      vaultTitle: '跨會話書籤檔案庫',
      vaultSearchPlaceholder: '搜尋任意會話標題、提問或結論關鍵字…',
      vaultEmpty: '本地暫無已收藏的跨會話書籤',
      vaultNoMatch: '沒有符合該關鍵字的書籤紀錄',
      vaultStats: '{sessions} 個會話 · {items} 條書籤',
      vaultCopyAll: '複製合集 MD',
      vaultDownloadAll: '下載合集 .md',
      vaultClearSession: '清空此會話',
      vaultClose: '關閉',
      vaultCopiedToast: '已複製 {sessions} 個會話的脫敏書籤合集',
      vaultDownloadedToast: '已下載檔案庫合集：{file}',
      vaultMdTitle: 'Antigravity 跨會話書籤檔案庫匯出',
      radarAll: '全部',
      radarRunning: '執行中',
      radarAwaiting: '待確認',
      radarNotifyAwaitingTitle: 'Antigravity 有會話等待您的確認',
      radarNotifyDoneTitle: 'Antigravity 會話已完成',
      radarNotifyStallTitle: 'Antigravity 目前回合疑似卡死',
      cfgModules: '擴充模組',
      cfgModDraftGuard: '草稿防丟',
      cfgModBookmarks: '對話書籤',
      cfgModRadar: '對話篩選與提醒',
      cfgModWatchdog: '回應卡頓提醒',
      cfgRadarNotify: '背景桌面提醒',
      cfgNotifyOff: '關閉',
      cfgNotifyAwaiting: '僅待確認',
      cfgNotifyAll: '待確認與完成',
      pillStallElapsed: '· 本輪已執行 {min} 分 {sec} 秒',
      btnSnoozeStall: '5 分鐘後再提醒',
      btnSnoozeStallTitle: '延後 5 分鐘再檢查，適合執行長任務或測試',
      toastStallSnoozed: '已延後卡死預警 {min} 分鐘，若仍無進展將再次提醒',
      btnCopyHandoff: '新會話交接',
      btnCopyHandoffTitle: '複製可直接貼給新會話的脫敏續接摘要',
      toastHandoffCopied: '已複製新會話交接摘要（含 {n} 條核心錨點）',
      handoffHeader: '【新會話任務交接】請基於以下前序 Antigravity 會話的關鍵上下文繼續推進：',
      handoffGoalLabel: '任務目標',
      handoffDecisionsLabel: '關鍵決策與標星錨點',
      handoffLatestLabel: '最新進展',
      handoffInstruction: '請確認已接收以上上下文，直接從最新進展繼續，無需重複已完成工作。',
      draftFoundMsg: '偵測到未送出草稿（{chars} 字）：「{preview}」',
      draftRestoreBtn: '恢復草稿',
      draftDiscardBtn: '刪除草稿',
      brandShort: 'agy-Sag',
      pillEntryTitle: 'agy-Sag · 會話狀態與快捷設定',
      cardContextLabel: '上下文',
      cardBookmarksLabel: '本會話書籤',
      setDescThreshold: '達到該比例且本輪空閒時自動壓縮；也可在輸入框輸入 /clear 開全新 0% 會話並帶入純文字要點',
      setDescMode: '靜默自動：不彈窗直接壓縮；手動確認：彈出 1 行輕提示條由你點擊觸發',
      setDescModules: '每項皆可獨立開關，以下為各功能用途說明',
      modDescDraftGuard: '自動暫存輸入框未送出的長文字，意外重新整理或切頁後可一鍵找回（保留 7 天）',
      modDescBookmarks: '在訊息下方「複製 / 撤回」旁加書籤圖示，用於長對話快速回跳、壓縮後留重點與快捷鍵查收藏',
      modDescWatchdog: 'AI 回覆長時間無輸出（預設 3 分鐘）時輕提醒檢查，可一鍵再等 5 分鐘',
      modDescRadar: '在左側會話列表頂部增加「執行中 / 待確認」篩選，視窗切背景時支援桌面提醒',
      clearKeepTip: '開同專案全新 0% 會話並帶入純文字要點（清空歷史圖片與工具日誌，也可輸入 /clear）',
      setQuickActions: '快捷工具',
      btnClearBlank: '清空重開',
      btnClearKeep: '輕量重開',
      pvAutoCompactTitle: '自動壓縮',
      clearBriefHeader: '【全新會話輕續接】以下為精簡純文字要點（已清空歷史圖片與工具日誌）：',
      clearBriefGoal: '目標',
      clearBriefKey: '關鍵進展',
      clearBriefNext: '接下來',
      cardOpenSettingsBtn: '完整設定 →',
      hudStallShort: '無輸出 {time}',
      hudQueueShort: '佇列 {n}',
      hudAutoAcceptShort: '自動核准',
      hudAutoAcceptDryRun: '核准演練',
      hudNovTitle: 'agy-NOV 已連線',
    },
    yue: {
      brand: 'agy-Sag',
      pillReached: '上下文已經去到 {pct}%（{used} / {max}）· 建議提早壓縮',
      pillOverflow: '上下文超標 {pct}%（{used} / {max}）· 強烈建議即刻壓縮',
      pillStreaming: '上下文已達 {pct}% · 等呢輪出完回覆就可以確認壓縮',
      pillCountdown: '上下文 {pct}% · {sec}s 後自動送出 /compact',
      pillStallAlert: '已經 {min} 分 {sec} 秒未見新輸出',
      btnCompactNow: '確認壓縮 /compact',
      btnFillOnly: '淨係填入',
      btnExportMd: '先匯出 MD',
      btnDownloadMd: '↓ .md',
      btnDownloadMdTitle: '下載脫敏 Markdown 復盤檔案 (.md)',
      btnCancelCountdown: '取消自動',
      btnDismiss: '呢輪忽略',
      btnSettings: '壓縮閾值設定',
      toastSent: '已經送出 {cmd}',
      toastFilled: '已填入 {cmd}，撳 Enter 就可以送出',
      toastExported: '已複製脫敏復盤 Markdown（{turns} 輪）',
      toastDownloaded: '已下載脫敏復盤檔案：{file}（{turns} 輪）',
      toastExportEmpty: '暫時搵唔到可以匯出嘅對話輪次',
      toastDraftProtected: '見到輸入框仲有草稿，已經停咗自動填入以免覆蓋',
      toastStreamingBlocked: '仲生成緊回覆，等佢完咗先至壓縮啦',
      cfgTitle: 'agy-Sag 快捷設定',
      cfgThreshold: '自動壓縮',
      cfgThresholdOff: '關閉',
      cfgMode: '到達閾值時',
      cfgModeConfirm: '浮條確認',
      cfgModeFill: '淨係填入',
      cfgModeSilent: '靜默自動',
      cfgModeCountdown: '自動壓縮（3s）',
      cfgFocus: '壓縮時優先保留',
      cfgFocusDefault: '預設',
      cfgFocusCode: '代碼同報錯',
      cfgFocusBookmarks: '★ 書籤決策',
      cfgFocusCustom: '自訂',
      cfgFocusCustomPlaceholder: '輸入壓縮保留要求，例如：保留改動檔案同架構約束',
      compactFocusCodePrompt: '保留改動過嘅檔案清單、未解決嘅報錯堆疊、關鍵指令同待辦事項',
      compactFocusBookmarksPrefix: '重點保留以下標星咗嘅關鍵決策同約束：',
      compactFocusBookmarksFallback: '保留本對話達成嘅關鍵架構決策、約束條件同未完成事項',
      cfgStall: '回應卡頓提醒',
      cfgStallOff: '關閉',
      cfgHint: '生成緊唔會打斷、有草稿絕唔覆蓋；壓縮完或者跌返 10% 會自動重設。',
      recoveryMsg: '壓縮完成咗 · 已經靜默留低壓縮前 {n} 條關鍵錨點',
      recoveryFillBtn: '填入續接提示',
      recoveryCopyBtn: '複製錨點',
      recoveryDismissBtn: '關閉',
      recoveryPromptHeader: '【壓縮後關鍵約束續接】請跟住以下壓縮前留低嘅核心決策同未完事項繼續推進：',
      recoveryFilledToast: '已將壓縮前關鍵錨點填入輸入框，確認冇問題就撳 Enter 送出',
      recoveryCopiedToast: '已經複製壓縮前關鍵錨點提示詞',
      mdTitle: 'Antigravity 對話復盤匯出',
      mdExportedAt: '匯出時間',
      mdContext: '上下文占用',
      mdConversation: '對話 ID',
      mdTurn: '第 {n} 輪',
      mdUser: '用戶提問',
      mdAssistant: '助手回覆',
      mdBookmarkedTag: '★ 書籤',
      bmStarTitle: '收藏本輪（便於長對話快速回跳）',
      bmUnstarTitle: '取消收藏本輪',
      bmFilterTitle: '僅看書籤輪次',
      bmChipTitle: '睇下並跳去本對話已標星輪次',
      bmDrawerTitle: '本對話書籤（{n}）',
      bmJumpEmpty: '撳任意提問氣泡隔離嘅 ☆ 就可以收藏關鍵輪次',
      bmTurnPrefix: '第 {n} 輪',
      bmCopyStars: '複製書籤內容',
      bmDownloadStars: '匯出書籤檔案',
      bmOpenVaultBtn: '全部檔案庫',
      btnExportBmMd: '僅匯出 ★ ({n})',
      vaultTitle: '跨對話書籤檔案庫',
      vaultSearchPlaceholder: '搜尋任意對話標題、提問或結論關鍵詞…',
      vaultEmpty: '本地暫時未有跨對話書籤',
      vaultNoMatch: '搵唔到符合呢個關鍵詞嘅書籤紀錄',
      vaultStats: '{sessions} 個對話 · {items} 條書籤',
      vaultCopyAll: '複製合集 MD',
      vaultDownloadAll: '下載合集 .md',
      vaultClearSession: '清空呢個對話',
      vaultClose: '關閉',
      vaultCopiedToast: '已複製 {sessions} 個對話嘅脫敏書籤合集',
      vaultDownloadedToast: '已下載檔案庫合集：{file}',
      vaultMdTitle: 'Antigravity 跨對話書籤檔案庫匯出',
      radarAll: '全部',
      radarRunning: '執行中',
      radarAwaiting: '待確認',
      radarNotifyAwaitingTitle: 'Antigravity 有會話等待您的確認',
      radarNotifyDoneTitle: 'Antigravity 會話已完成',
      radarNotifyStallTitle: 'Antigravity 當前回合疑似卡死',
      cfgModules: '擴充模組',
      cfgModDraftGuard: '草稿防唔見',
      cfgModBookmarks: '對話書籤',
      cfgModRadar: '對話篩選同提醒',
      cfgModWatchdog: '回應卡頓提醒',
      cfgRadarNotify: '背景桌面提醒',
      cfgNotifyOff: '關閉',
      cfgNotifyAwaiting: '僅待確認',
      cfgNotifyAll: '待確認與完成',
      pillStallElapsed: '· 呢輪行咗 {min} 分 {sec} 秒',
      btnSnoozeStall: '5 分鐘後先再提醒',
      btnSnoozeStallTitle: '延後 5 分鐘先再檢查，適合跑長任務或測試',
      toastStallSnoozed: '已經延後卡死預警 {min} 分鐘，仲冇進展就會再提你',
      btnCopyHandoff: '新對話交接',
      btnCopyHandoffTitle: '複製可以直接貼去新對話嘅脫敏續接摘要',
      toastHandoffCopied: '已複製新對話交接摘要（含 {n} 條核心錨點）',
      handoffHeader: '【新對話任務交接】請跟住以下前一個 Antigravity 對話嘅關鍵上下文繼續推進：',
      handoffGoalLabel: '任務目標',
      handoffDecisionsLabel: '關鍵決策同標星錨點',
      handoffLatestLabel: '最新進展',
      handoffInstruction: '請確認收到以上上下文，直接由最新進展繼續做，唔使重複做過嘅嘢。',
      draftFoundMsg: '搵到未送出嘅草稿（{chars} 字）：「{preview}」',
      draftRestoreBtn: '恢復草稿',
      draftDiscardBtn: '刪除草稿',
      brandShort: 'agy-Sag',
      pillEntryTitle: 'agy-Sag · 對話狀態同快捷設定',
      cardContextLabel: '上下文',
      cardBookmarksLabel: '本對話書籤',
      setDescThreshold: '去到呢個比例兼本輪空閒時自動壓縮；亦可以喺輸入框打 /clear 開全新 0% 對話並帶入純文字要點',
      setDescMode: '靜默自動：唔彈窗直接壓縮；手動確認：彈 1 行輕提示條由你撳觸發',
      setDescModules: '每項都可以獨立開關，下面列明各項用途',
      modDescDraftGuard: '自動暫存輸入框未發出嘅長文字，意外刷新或轉頁後可以一鍵拎返（保留 7 日）',
      modDescBookmarks: '喺訊息下面「複製 / 撤回」隔離加書籤圖示，方便長對話快速跳返、壓縮後留重點同查收藏',
      modDescWatchdog: 'AI 回覆長時間冇輸出（預設 3 分鐘）時輕提醒檢查，可一鍵再等 5 分鐘',
      modDescRadar: '喺左邊對話列表頂部加「執行中 / 待確認」篩選，切去背景時支援桌面通知',
      clearKeepTip: '開同項目全新 0% 對話並帶入純文字要點（清空舊圖片同工具日誌，亦可以打 /clear）',
      setQuickActions: '快捷工具',
      btnClearBlank: '清空重開',
      btnClearKeep: '輕量重開',
      pvAutoCompactTitle: '自動壓縮',
      clearBriefHeader: '【全新對話輕續接】以下係精簡純文字重點（已經清走舊圖同工具日誌）：',
      clearBriefGoal: '目標',
      clearBriefKey: '關鍵進展',
      clearBriefNext: '跟住做',
      cardOpenSettingsBtn: '完整設定 →',
      hudStallShort: '冇輸出 {time}',
      hudQueueShort: '隊列 {n}',
      hudAutoAcceptShort: '自動批核',
      hudAutoAcceptDryRun: '批核演練',
      hudNovTitle: 'agy-NOV 已連接',
    },
    en: {
      brand: 'agy-Sag',
      pillReached: 'Context at {pct}%',
      pillOverflow: 'Context exceeded {pct}%',
      pillStreaming: 'Context at {pct}%',
      pillCountdown: 'Context {pct}% · Auto-compacting in {sec}s',
      pillStallAlert: 'No new output for {min}m {sec}s',
      btnCompactNow: 'Compact',
      btnFillOnly: 'Insert /compact',
      btnExportMd: 'Export MD',
      btnDownloadMd: '↓ .md',
      btnDownloadMdTitle: 'Download redacted Markdown recap (.md)',
      btnCancelCountdown: 'Cancel',
      btnDismiss: 'Dismiss',
      btnSettings: 'Compact Guard Settings',
      toastSent: 'Sent {cmd}',
      toastFilled: 'Inserted {cmd} into composer',
      toastExported: 'Copied redacted Markdown summary ({turns} turns)',
      toastDownloaded: 'Downloaded redacted recap: {file} ({turns} turns)',
      toastExportEmpty: 'No conversation turns detected to export',
      toastDraftProtected: 'Composer has unsent draft text; skipped auto-fill to protect your draft',
      toastStreamingBlocked: 'Turn is still streaming; wait for completion before compacting',
      cfgTitle: 'agy-Sag Settings',
      cfgThreshold: 'Automatic compaction',
      cfgThresholdOff: 'Off',
      cfgMode: 'When Reached',
      cfgModeConfirm: 'Confirm Bar',
      cfgModeFill: 'Insert Only',
      cfgModeSilent: 'Silent Auto',
      cfgModeCountdown: 'Auto (3s)',
      cfgFocus: 'Prioritize when compacting',
      cfgFocusDefault: 'Default',
      cfgFocusCode: 'Code & Errors',
      cfgFocusBookmarks: '★ Bookmarks',
      cfgFocusCustom: 'Custom',
      cfgFocusCustomPlaceholder: 'Focus instructions, e.g. preserve edited files & constraints',
      compactFocusCodePrompt: 'preserve modified files, unresolved errors, key commands, and open todos',
      compactFocusBookmarksPrefix: 'preserve these bookmarked decisions and constraints: ',
      compactFocusBookmarksFallback: 'preserve key architectural decisions, hard constraints, and remaining tasks',
      cfgStall: 'Stall Watchdog',
      cfgStallOff: 'Off',
      cfgHint: 'Never interrupts streaming turns or overwrites draft text; resets automatically after compaction.',
      recoveryMsg: 'Compaction finished · {n} pre-compact anchors preserved locally',
      recoveryFillBtn: 'Insert Recovery Prompt',
      recoveryCopyBtn: 'Copy Anchors',
      recoveryDismissBtn: 'Dismiss',
      recoveryPromptHeader: '[Post-Compact Context Anchors] Continue from these preserved pre-compact decisions and constraints:',
      recoveryFilledToast: 'Inserted pre-compact anchors into composer; review and press Enter',
      recoveryCopiedToast: 'Copied pre-compact recovery prompt',
      mdTitle: 'Antigravity Session Recap',
      mdExportedAt: 'Exported At',
      mdContext: 'Context Usage',
      mdConversation: 'Conversation ID',
      mdTurn: 'Turn {n}',
      mdUser: 'User',
      mdAssistant: 'Assistant',
      mdBookmarkedTag: '★ Bookmarked',
      bmStarTitle: 'Bookmark this turn for quick jump',
      bmUnstarTitle: 'Remove bookmark',
      bmFilterTitle: 'Show bookmarked turns only',
      bmChipTitle: 'View & jump to bookmarked turns in this session',
      bmDrawerTitle: 'Session Bookmarks ({n})',
      bmJumpEmpty: 'Click ☆ next to any prompt bubble to bookmark key turns',
      bmTurnPrefix: 'Turn {n}',
      bmCopyStars: 'Copy bookmarks',
      bmDownloadStars: 'Export bookmarks',
      bmOpenVaultBtn: 'All Vault',
      btnExportBmMd: 'Export ★ ({n})',
      vaultTitle: 'Cross-Session Bookmark Vault',
      vaultSearchPlaceholder: 'Search conversation titles, prompts, or answers…',
      vaultEmpty: 'No bookmarked turns saved locally yet',
      vaultNoMatch: 'No bookmarks matched your query',
      vaultStats: '{sessions} sessions · {items} bookmarks',
      vaultCopyAll: 'Copy Combined MD',
      vaultDownloadAll: 'Download .md',
      vaultClearSession: 'Clear Session',
      vaultClose: 'Close',
      vaultCopiedToast: 'Copied redacted bookmark vault ({sessions} sessions)',
      vaultDownloadedToast: 'Downloaded bookmark vault: {file}',
      vaultMdTitle: 'Antigravity Cross-Session Bookmark Vault',
      radarAll: 'All',
      radarRunning: 'Running',
      radarAwaiting: 'Awaiting',
      radarNotifyAwaitingTitle: 'Antigravity session awaits your approval',
      radarNotifyDoneTitle: 'Antigravity session completed',
      radarNotifyStallTitle: 'Antigravity turn appears stalled',
      cfgModules: 'Modules',
      cfgModDraftGuard: 'Draft Vault',
      cfgModBookmarks: 'Turn Bookmarks',
      cfgModRadar: 'Session Radar',
      cfgModWatchdog: 'Stall & Burn-Rate',
      cfgRadarNotify: 'Blurred OS Alerts',
      cfgNotifyOff: 'Off',
      cfgNotifyAwaiting: 'Awaiting Only',
      cfgNotifyAll: 'Awaiting & Done',
      pillStallElapsed: '· elapsed {min}m {sec}s',
      btnSnoozeStall: 'Remind in 5 min',
      btnSnoozeStallTitle: 'Check again in 5 minutes (handy for long builds or tests)',
      toastStallSnoozed: 'Snoozed stall alert for {min}m; will re-alert if still idle',
      btnCopyHandoff: 'New chat handoff',
      btnCopyHandoffTitle: 'Copy a redacted summary ready to paste into a new chat',
      toastHandoffCopied: 'Copied new-chat handoff summary ({n} anchors)',
      handoffHeader: '[New Session Handoff] Continue the previous Antigravity session using these preserved facts:',
      handoffGoalLabel: 'Session Goal',
      handoffDecisionsLabel: 'Key Decisions & Starred Anchors',
      handoffLatestLabel: 'Latest Progress',
      handoffInstruction: 'Please confirm you received this context and continue from the latest step without repeating completed work.',
      draftFoundMsg: 'Unsent draft recovered ({chars} chars): "{preview}"',
      draftRestoreBtn: 'Restore Draft',
      draftDiscardBtn: 'Delete draft',
      brandShort: 'agy-Sag',
      pillEntryTitle: 'agy-Sag · Status & Quick Settings',
      cardContextLabel: 'Context',
      cardBookmarksLabel: 'Bookmarks',
      setDescThreshold: 'Auto-compacts when idle at this threshold; type /clear anytime to start a fresh 0% session with a plain-text brief',
      setDescMode: 'Silent Auto: compacts with zero popup when idle; Confirm: shows a 1-line strip first',
      setDescModules: 'Toggle each helper on or off — see what each one does below',
      modDescDraftGuard: 'Auto-saves long unsent composer drafts for 7 days so reloads or tab switches never lose your text',
      modDescBookmarks: 'Adds a bookmark icon beside Copy/Undo to jump back in long chats, keep key notes after compact & search via Ctrl/Cmd+Shift+B',
      modDescWatchdog: 'Quietly alerts if AI stops replying with no output (default 3 min), with a 5-minute reminder option',
      modDescRadar: 'Adds Running / Awaiting filters above the sidebar list and optional background desktop alerts',
      clearKeepTip: 'Start a fresh 0% same-project conversation carrying only a concise plain-text brief (or type /clear)',
      setQuickActions: 'Quick Tools',
      btnClearBlank: 'Clear',
      btnClearKeep: 'Clean Restart',
      pvAutoCompactTitle: 'Auto-Compact',
      clearBriefHeader: '[Clean Context Continue] Fresh session carrying minimal text only (no prior images or tool logs):',
      clearBriefGoal: 'Goal',
      clearBriefKey: 'Key Context',
      clearBriefNext: 'Next Focus',
      cardOpenSettingsBtn: 'Full Settings →',
      hudStallShort: 'No output {time}',
      hudQueueShort: 'Queue {n}',
      hudAutoAcceptShort: 'Auto-OK',
      hudAutoAcceptDryRun: 'Dry-run',
      hudNovTitle: 'agy-NOV connected',
    },
    ja: {
      brand: 'agy-Sag',
      pillReached: 'コンテキスト {pct}%（{used} / {max}）· 早めの圧縮を推奨',
      pillOverflow: 'コンテキスト上限超過 {pct}%（{used} / {max}）· 今すぐ圧縮を推奨',
      pillStreaming: 'コンテキスト {pct}% · 応答完了後に圧縮を確認できます',
      pillCountdown: 'コンテキスト {pct}% · {sec}秒後に /compact を自動送信',
      pillStallAlert: '{min}分{sec}秒間、新しい出力がありません',
      btnCompactNow: '今すぐ圧縮',
      btnFillOnly: '入力のみ',
      btnExportMd: '先に MD 出力',
      btnDownloadMd: '↓ .md',
      btnDownloadMdTitle: '機密マスキング済 Markdown ファイルを保存 (.md)',
      btnCancelCountdown: '自動中止',
      btnDismiss: '今回無視',
      btnSettings: '圧縮しきい値設定',
      toastSent: '{cmd} を送信しました',
      toastFilled: '{cmd} を入力欄に挿入しました',
      toastExported: '機密マスキング済 Markdown をコピーしました（{turns} ターン）',
      toastDownloaded: '振り返りファイルを保存しました：{file}（{turns} ターン）',
      toastExportEmpty: 'エクスポート可能な会話ターンが見つかりません',
      toastDraftProtected: '入力中の下書きを保護するため自動挿入を中止しました',
      toastStreamingBlocked: '応答生成中のため完了後に圧縮してください',
      cfgTitle: 'agy-Sag 設定',
      cfgThreshold: '警告しきい値',
      cfgThresholdOff: 'オフ',
      cfgMode: '到達時の動作',
      cfgModeConfirm: '確認バー',
      cfgModeFill: '入力のみ',
      cfgModeSilent: 'サイレント自動',
      cfgModeCountdown: '自動圧縮（3秒）',
      cfgFocus: '圧縮保持フォーカス（/compact 指示）',
      cfgFocusDefault: '標準',
      cfgFocusCode: '変更とエラー',
      cfgFocusBookmarks: '★ 栞の決定事項',
      cfgFocusCustom: 'カスタム',
      cfgFocusCustomPlaceholder: '保持したい内容を入力（例：変更ファイルと制約）',
      compactFocusCodePrompt: '変更済みファイル一覧、未解決エラー、主要コマンド、残タスクを保持',
      compactFocusBookmarksPrefix: '以下のブックマーク済の決定事項と制約を優先保持：',
      compactFocusBookmarksFallback: 'この会話で合意した設計決定、制約条件、残タスクを保持',
      cfgStall: '停滞検知ウォッチドッグ',
      cfgStallOff: 'オフ',
      cfgHint: '生成中は中断せず下書きも上書きしません。圧縮完了または 10% 低下で自動リセットされます。',
      recoveryMsg: '圧縮完了 · 圧縮前の重要アンカー {n} 件をローカル保持済',
      recoveryFillBtn: '引き継ぎ文を挿入',
      recoveryCopyBtn: 'アンカーをコピー',
      recoveryDismissBtn: '閉じる',
      recoveryPromptHeader: '【圧縮後コンテキスト引き継ぎ】以下の圧縮前の決定事項と制約を前提に続行してください：',
      recoveryFilledToast: '重要アンカーを入力欄に挿入しました（確認後 Enter で送信）',
      recoveryCopiedToast: '重要アンカープロンプトをコピーしました',
      mdTitle: 'Antigravity セッション振り返り',
      mdExportedAt: '出力日時',
      mdContext: 'コンテキスト使用率',
      mdConversation: '会話 ID',
      mdTurn: 'ターン {n}',
      mdUser: 'ユーザー',
      mdAssistant: 'アシスタント',
      mdBookmarkedTag: '★ ブックマーク',
      bmStarTitle: 'このターンをブックマーク（素早くジャンプ）',
      bmUnstarTitle: 'ブックマーク解除',
      bmFilterTitle: 'ブックマークのみ表示',
      bmChipTitle: 'ブックマーク済ターン一覧を表示してジャンプ',
      bmDrawerTitle: 'この会話の栞（{n}）',
      bmJumpEmpty: '質問バブル横の ☆ を押して重要ターンを保存できます',
      bmTurnPrefix: '#{n}',
      bmCopyStars: 'ブックマークをコピー',
      bmDownloadStars: 'ブックマークを書き出す',
      bmOpenVaultBtn: '全履歴ライブラリ',
      btnExportBmMd: '★ のみ出力 ({n})',
      vaultTitle: 'クロスセッション栞ライブラリ',
      vaultSearchPlaceholder: '会話タイトル・質問・回答のキーワードで検索…',
      vaultEmpty: '保存済みのブックマークはまだありません',
      vaultNoMatch: '一致するブックマークが見つかりません',
      vaultStats: '{sessions} 会話 · {items} 件の栞',
      vaultCopyAll: 'まとめて MD コピー',
      vaultDownloadAll: 'まとめて .md 保存',
      vaultClearSession: 'この会話を削除',
      vaultClose: '閉じる',
      vaultCopiedToast: '{sessions} 会話分の脱敏ブックマークをコピーしました',
      vaultDownloadedToast: 'ライブラリを保存しました：{file}',
      vaultMdTitle: 'Antigravity クロスセッション栞ライブラリ',
      radarAll: 'すべて',
      radarRunning: '実行中',
      radarAwaiting: '承認待ち',
      radarNotifyAwaitingTitle: 'Antigravity が確認を待っています',
      radarNotifyDoneTitle: 'Antigravity のセッションが完了しました',
      radarNotifyStallTitle: 'Antigravity の応答が停滞しています',
      cfgModules: 'モジュール',
      cfgModDraftGuard: '下書き保護',
      cfgModBookmarks: 'ターン栞',
      cfgModRadar: 'サイドバー集光',
      cfgModWatchdog: '停滞・消費予測',
      cfgRadarNotify: '非フォーカス通知',
      cfgNotifyOff: 'オフ',
      cfgNotifyAwaiting: '承認待ちのみ',
      cfgNotifyAll: '承認待ちと完了',
      pillStallElapsed: '· 経過 {min}分{sec}秒',
      btnSnoozeStall: '5分後に再通知',
      btnSnoozeStallTitle: '5分後に再確認します（長いビルド・テスト向け）',
      toastStallSnoozed: '停滞アラートを {min} 分間スヌーズしました（進捗がなければ再通知）',
      btnCopyHandoff: '新しい会話へ引継ぎ',
      btnCopyHandoffTitle: '新しい会話にそのまま貼れる機密マスキング済の引き継ぎ文をコピー',
      toastHandoffCopied: '新しい会話への引き継ぎ文をコピーしました（アンカー {n} 件）',
      handoffHeader: '【新セッション引き継ぎ】前の Antigravity 会話から以下の重要コンテキストを引き継いで続行してください：',
      handoffGoalLabel: 'セッション目標',
      handoffDecisionsLabel: '重要な決定事項・栞アンカー',
      handoffLatestLabel: '最新の進捗',
      handoffInstruction: '上記の文脈を把握したことを確認し、完了済み作業を繰り返さず最新ステップから続行してください。',
      draftFoundMsg: '未送信の下書きを復元可能（{chars} 文字）：「{preview}」',
      draftRestoreBtn: '下書きを復元',
      draftDiscardBtn: '破棄',
      brandShort: 'agy-Sag',
      pillEntryTitle: 'agy-Sag · 状態とクイック設定',
      cardContextLabel: 'コンテキスト',
      cardBookmarksLabel: '栞',
      setDescThreshold: 'この使用率で待機中になると自動圧縮します。/clear と入力すると要点だけ引き継いで 0% から再開できます',
      setDescMode: 'サイレント自動：ポップアップなしで圧縮／手動確認：1 行バーで確認してから実行',
      setDescModules: '各機能は個別にオン・オフできます（下の説明を参照）',
      modDescDraftGuard: '未送信の下書きを 7 日間自動保存し、再読み込みや切替後もワンクリックで復元します',
      modDescBookmarks: 'メッセージ下のコピー／元に戻す横にブックマークを追加し、長い会話のジャンプや圧縮後の要点保持に使えます',
      modDescWatchdog: 'AI の出力が長時間（既定 3 分）止まった時に通知し、ワンクリックで 5 分延長できます',
      modDescRadar: 'サイドバー上部に「実行中／確認待ち」フィルタと背面時のデスクトップ通知を追加します',
      clearKeepTip: '同じプロジェクトで 0% の新規会話を要点テキストのみで開始（/clear でも実行可能）',
      setQuickActions: 'クイックツール',
      btnClearBlank: 'クリア',
      btnClearKeep: '軽量リスタート',
      pvAutoCompactTitle: '自動圧縮',
      clearBriefHeader: '【クリーン再開始】画像・ツールログを除いた最小テキスト要点のみを引き継ぎます：',
      clearBriefGoal: '目標',
      clearBriefKey: '要点',
      clearBriefNext: '次の作業',
      cardOpenSettingsBtn: '詳細設定 →',
      hudStallShort: '出力なし {time}',
      hudQueueShort: 'キュー {n}',
      hudAutoAcceptShort: '自動承認',
      hudAutoAcceptDryRun: '承認リハーサル',
      hudNovTitle: 'agy-NOV 接続中',
    },
    ko: {
      brand: 'agy-Sag',
      pillReached: '컨텍스트 {pct}% ({used} / {max}) · 조기 압축 권장',
      pillOverflow: '컨텍스트 초과 {pct}% ({used} / {max}) · 즉시 압축 권장',
      pillStreaming: '컨텍스트 {pct}% · 현재 응답 완료 후 압축 가능',
      pillCountdown: '컨텍스트 {pct}% · {sec}초 후 /compact 자동 전송',
      pillStallAlert: '{min}분 {sec}초 동안 새 출력이 없습니다',
      btnCompactNow: '지금 압축',
      btnFillOnly: '입력만',
      btnExportMd: 'MD 내보내기',
      btnDownloadMd: '↓ .md',
      btnDownloadMdTitle: '민감정보 마스킹 Markdown 저장 (.md)',
      btnCancelCountdown: '자동 취소',
      btnDismiss: '이번 턴 무시',
      btnSettings: '압축 가드 설정',
      toastSent: '{cmd} 전송 완료',
      toastFilled: '입력창에 {cmd} 삽입됨',
      toastExported: '마스킹된 Markdown 요약 복사됨 ({turns}턴)',
      toastDownloaded: '요약 파일 저장됨: {file} ({turns}턴)',
      toastExportEmpty: '내보낼 대화 턴이 없습니다',
      toastDraftProtected: '작성 중인 초안을 보호하기 위해 자동 입력을 중단했습니다',
      toastStreamingBlocked: '응답 생성 중입니다. 완료 후 압축해 주세요',
      cfgTitle: 'agy-Sag 설정',
      cfgThreshold: '경고 임계값',
      cfgThresholdOff: '끄기',
      cfgMode: '도달 시 동작',
      cfgModeConfirm: '확인 바',
      cfgModeFill: '입력만',
      cfgModeSilent: '자동 (무팝업)',
      cfgModeCountdown: '자동 압축 (3초)',
      cfgFocus: '압축 보존 초점 (/compact 지시)',
      cfgFocusDefault: '기본',
      cfgFocusCode: '코드·오류',
      cfgFocusBookmarks: '★ 북마크 결정',
      cfgFocusCustom: '사용자 지정',
      cfgFocusCustomPlaceholder: '보존할 항목 입력 (예: 수정된 파일 및 제약사항)',
      compactFocusCodePrompt: '수정된 파일 목록, 미해결 오류, 주요 명령어 및 남은 작업 보존',
      compactFocusBookmarksPrefix: '다음 북마크된 핵심 결정과 제약사항을 우선 보존: ',
      compactFocusBookmarksFallback: '이 세션의 핵심 아키텍처 결정, 제약사항 및 남은 작업 보존',
      cfgStall: '정체 감지 워치독',
      cfgStallOff: '끄기',
      cfgHint: '생성 중 중단하지 않으며 초안을 덮어쓰지 않습니다. 압축 후 자동 초기화됩니다.',
      recoveryMsg: '압축 완료 · 압축 전 핵심 앵커 {n}개 로컬 보존됨',
      recoveryFillBtn: '복구 프롬프트 입력',
      recoveryCopyBtn: '앵커 복사',
      recoveryDismissBtn: '닫기',
      recoveryPromptHeader: '[압축 후 컨텍스트 복구] 아래 보존된 핵심 결정과 제약사항을 바탕으로 이어서 진행해 주세요:',
      recoveryFilledToast: '핵심 앵커를 입력창에 삽입했습니다. 확인 후 Enter로 전송하세요',
      recoveryCopiedToast: '압축 전 복구 프롬프트를 복사했습니다',
      mdTitle: 'Antigravity 세션 요약',
      mdExportedAt: '내보낸 시각',
      mdContext: '컨텍스트 사용량',
      mdConversation: '대화 ID',
      mdTurn: '턴 {n}',
      mdUser: '사용자',
      mdAssistant: '어시스턴트',
      mdBookmarkedTag: '★ 북마크',
      bmStarTitle: '이 턴 북마크 (빠른 이동)',
      bmUnstarTitle: '북마크 해제',
      bmFilterTitle: '북마크된 턴만 보기',
      bmChipTitle: '북마크된 턴 목록 보기 및 이동',
      bmDrawerTitle: '세션 북마크 ({n})',
      bmJumpEmpty: '질문 말풍선 옆 ☆를 눌러 핵심 턴을 저장하세요',
      bmTurnPrefix: '턴 {n}',
      bmCopyStars: '북마크 복사',
      bmDownloadStars: '북마크 내보내기',
      bmOpenVaultBtn: '전체 보관함',
      btnExportBmMd: '★ 내보내기 ({n})',
      vaultTitle: '전체 세션 북마크 보관함',
      vaultSearchPlaceholder: '대화 제목, 질문 또는 답변 키워드 검색…',
      vaultEmpty: '로컬에 저장된 북마크가 아직 없습니다',
      vaultNoMatch: '검색어와 일치하는 북마크가 없습니다',
      vaultStats: '{sessions}개 세션 · {items}개 북마크',
      vaultCopyAll: '통합 MD 복사',
      vaultDownloadAll: '통합 .md 저장',
      vaultClearSession: '세션 비우기',
      vaultClose: '닫기',
      vaultCopiedToast: '{sessions}개 세션의 마스킹 북마크를 복사했습니다',
      vaultDownloadedToast: '보관함 파일 저장됨: {file}',
      vaultMdTitle: 'Antigravity 전체 세션 북마크 보관함',
      radarAll: '전체',
      radarRunning: '실행 중',
      radarAwaiting: '승인 대기',
      radarNotifyAwaitingTitle: 'Antigravity 세션이 승인을 기다리고 있습니다',
      radarNotifyDoneTitle: 'Antigravity 세션이 완료되었습니다',
      radarNotifyStallTitle: 'Antigravity 응답이 정체된 것으로 보입니다',
      cfgModules: '모듈',
      cfgModDraftGuard: '초안 보호',
      cfgModBookmarks: '턴 북마크',
      cfgModRadar: '사이드바 레이더',
      cfgModWatchdog: '정체·소모 예측',
      cfgRadarNotify: '비활성 데스크톱 알림',
      cfgNotifyOff: '끄기',
      cfgNotifyAwaiting: '대기만',
      cfgNotifyAll: '대기 및 완료',
      pillStallElapsed: '· 총 경과 {min}분 {sec}초',
      btnSnoozeStall: '5분 뒤 다시 알림',
      btnSnoozeStallTitle: '5분 후에 다시 확인합니다(긴 빌드·테스트에 유용)',
      toastStallSnoozed: '정체 알림을 {min}분 유예했습니다 (계속 정체 시 다시 알림)',
      btnCopyHandoff: '새 대화로 인계',
      btnCopyHandoffTitle: '새 세션에 바로 붙여넣을 마스킹된 인수인계 요약을 복사',
      toastHandoffCopied: '새 대화 인수인계 요약 복사됨 (핵심 앵커 {n}개)',
      handoffHeader: '[새 세션 인수인계] 이전 Antigravity 세션의 핵심 맥락을 바탕으로 작업을 이어가 주세요:',
      handoffGoalLabel: '세션 목표',
      handoffDecisionsLabel: '핵심 결정 및 북마크 앵커',
      handoffLatestLabel: '최신 진행 상황',
      handoffInstruction: '위 맥락을 확인하고 완료된 작업을 반복하지 말고 최신 단계부터 이어서 진행해 주세요.',
      draftFoundMsg: '미전송 초안 감지됨 ({chars}자): "{preview}"',
      draftRestoreBtn: '초안 복원',
      draftDiscardBtn: '삭제',
      brandShort: 'agy-Sag',
      pillEntryTitle: 'agy-Sag · 상태 및 빠른 설정',
      cardContextLabel: '컨텍스트',
      cardBookmarksLabel: '북마크',
      setDescThreshold: '설정 비율에 도달해 유휴 상태가 되면 자동 압축합니다. /clear 입력 시 핵심 요약만 들고 0% 새 대화로 시작합니다',
      setDescMode: '자동 (무팝업): 팝업 없이 바로 압축 / 수동 확인: 1줄 안내 바에서 클릭해 실행',
      setDescModules: '각 보조 기능을 개별적으로 켜고 끌 수 있습니다',
      modDescDraftGuard: '전송하지 않은 긴 초안을 7일간 자동 저장해 새로고침이나 탭 전환 후에도 복원합니다',
      modDescBookmarks: '메시지 아래 복사/되돌리기 옆에 북마크 아이콘을 추가해 긴 대화 이동·압축 후 핵심 유지에 사용합니다',
      modDescWatchdog: 'AI 응답이 오래(기본 3분) 멈출 때 가볍게 알려주며 5분 다시 알림을 지원합니다',
      modDescRadar: '사이드바 상단에 실행 중/확인 대기 필터와 백그라운드 데스크톱 알림을 추가합니다',
      clearKeepTip: '같은 프로젝트에서 핵심 텍스트만 담아 0% 새 대화로 시작 (/clear 입력 가능)',
      setQuickActions: '빠른 도구',
      btnClearBlank: '초기화',
      btnClearKeep: '깔끔하게 이어가기',
      pvAutoCompactTitle: '자동 압축',
      clearBriefHeader: '[클린 재시작] 이전 이미지·도구 로그 없이 핵심 텍스트만 이어서 진행합니다:',
      clearBriefGoal: '목표',
      clearBriefKey: '핵심 내용',
      clearBriefNext: '다음 작업',
      cardOpenSettingsBtn: '전체 설정 →',
      hudStallShort: '출력 없음 {time}',
      hudQueueShort: '대기열 {n}',
      hudAutoAcceptShort: '자동 승인',
      hudAutoAcceptDryRun: '승인 리허설',
      hudNovTitle: 'agy-NOV 연결됨',
    },
    es: {
      brand: 'agy-Sag',
      pillReached: 'Contexto al {pct}% ({used} / {max}) · Listo para compactar',
      pillOverflow: 'Contexto excedido {pct}% ({used} / {max}) · Compactación recomendada ahora',
      pillStreaming: 'Contexto al {pct}% · Esperando a que termine el turno actual',
      pillCountdown: 'Contexto {pct}% · Enviando /compact en {sec}s',
      pillStallAlert: 'Sin salida nueva durante {min}m {sec}s',
      btnCompactNow: 'Compactar ahora',
      btnFillOnly: 'Solo insertar',
      btnExportMd: 'Exportar MD',
      btnDownloadMd: '↓ .md',
      btnDownloadMdTitle: 'Descargar resumen Markdown redactado (.md)',
      btnCancelCountdown: 'Cancelar',
      btnDismiss: 'Omitir',
      btnSettings: 'Ajustes de agy-Sag',
      toastSent: '{cmd} enviado',
      toastFilled: '{cmd} insertado en el editor',
      toastExported: 'Resumen Markdown redactado copiado ({turns} turnos)',
      toastDownloaded: 'Resumen descargado: {file} ({turns} turnos)',
      toastExportEmpty: 'No se detectaron turnos para exportar',
      toastDraftProtected: 'Hay texto sin enviar; se omitió el autorrelleno para proteger tu borrador',
      toastStreamingBlocked: 'El turno sigue generando; espera a que termine antes de compactar',
      cfgTitle: 'Ajustes de agy-Sag',
      cfgThreshold: 'Umbral de alerta',
      cfgThresholdOff: 'Desactivado',
      cfgMode: 'Al alcanzar el umbral',
      cfgModeConfirm: 'Barra de confirmación',
      cfgModeFill: 'Solo insertar',
      cfgModeSilent: 'Auto silencioso',
      cfgModeCountdown: 'Auto (3s)',
      cfgFocus: 'Enfoque de compactación (/compact)',
      cfgFocusDefault: 'Predeterminado',
      cfgFocusCode: 'Código y errores',
      cfgFocusBookmarks: '★ Marcadores',
      cfgFocusCustom: 'Personalizado',
      cfgFocusCustomPlaceholder: 'Instrucciones, ej.: conservar archivos editados y restricciones',
      compactFocusCodePrompt: 'conservar archivos modificados, errores pendientes, comandos clave y tareas abiertas',
      compactFocusBookmarksPrefix: 'conservar estas decisiones y restricciones marcadas: ',
      compactFocusBookmarksFallback: 'conservar decisiones arquitectónicas clave, restricciones y tareas pendientes',
      cfgStall: 'Detector de bloqueo',
      cfgStallOff: 'Desactivado',
      cfgHint: 'Nunca interrumpe turnos en curso ni sobrescribe borradores; se reinicia tras compactar.',
      recoveryMsg: 'Compactación lista · {n} anclas previas conservadas localmente',
      recoveryFillBtn: 'Insertar recuperación',
      recoveryCopyBtn: 'Copiar anclas',
      recoveryDismissBtn: 'Cerrar',
      recoveryPromptHeader: '[Anclas post-compactación] Continúa respetando estas decisiones y restricciones previas:',
      recoveryFilledToast: 'Anclas insertadas en el editor; revisa y pulsa Enter',
      recoveryCopiedToast: 'Prompt de recuperación copiado',
      mdTitle: 'Resumen de sesión Antigravity',
      mdExportedAt: 'Exportado el',
      mdContext: 'Uso de contexto',
      mdConversation: 'ID de conversación',
      mdTurn: 'Turno {n}',
      mdUser: 'Usuario',
      mdAssistant: 'Asistente',
      mdBookmarkedTag: '★ Marcado',
      bmStarTitle: 'Guardar este turno para volver rápido',
      bmUnstarTitle: 'Quitar marcador',
      bmFilterTitle: 'Mostrar solo turnos marcados',
      bmChipTitle: 'Ver y saltar a turnos marcados',
      bmDrawerTitle: 'Marcadores de sesión ({n})',
      bmJumpEmpty: 'Pulsa ☆ junto a cualquier mensaje para marcar turnos clave',
      bmTurnPrefix: 'Turno {n}',
      bmCopyStars: 'Copiar marcadores',
      bmDownloadStars: 'Exportar marcadores',
      bmOpenVaultBtn: 'Bóveda',
      btnExportBmMd: 'Exportar ★ ({n})',
      vaultTitle: 'Bóveda de marcadores entre sesiones',
      vaultSearchPlaceholder: 'Buscar títulos, preguntas o respuestas…',
      vaultEmpty: 'Aún no hay marcadores guardados localmente',
      vaultNoMatch: 'No hay marcadores que coincidan con tu búsqueda',
      vaultStats: '{sessions} sesiones · {items} marcadores',
      vaultCopyAll: 'Copiar MD combinado',
      vaultDownloadAll: 'Descargar .md',
      vaultClearSession: 'Limpiar sesión',
      vaultClose: 'Cerrar',
      vaultCopiedToast: 'Bóveda redactada copiada ({sessions} sesiones)',
      vaultDownloadedToast: 'Bóveda descargada: {file}',
      vaultMdTitle: 'Bóveda de marcadores de Antigravity',
      radarAll: 'Todos',
      radarRunning: 'Activos',
      radarAwaiting: 'En espera',
      radarNotifyAwaitingTitle: 'Una sesión de Antigravity espera tu aprobación',
      radarNotifyDoneTitle: 'Sesión de Antigravity completada',
      radarNotifyStallTitle: 'El turno de Antigravity parece estancado',
      cfgModules: 'Módulos',
      cfgModDraftGuard: 'Borradores',
      cfgModBookmarks: 'Marcadores',
      cfgModRadar: 'Radar lateral',
      cfgModWatchdog: 'Bloqueo y consumo',
      cfgRadarNotify: 'Alertas en segundo plano',
      cfgNotifyOff: 'Desactivado',
      cfgNotifyAwaiting: 'Solo en espera',
      cfgNotifyAll: 'Espera y finalizados',
      pillStallElapsed: '· total {min}m {sec}s',
      btnSnoozeStall: 'Recordar en 5 min',
      btnSnoozeStallTitle: 'Volver a comprobar en 5 minutos (útil en compilaciones o pruebas largas)',
      toastStallSnoozed: 'Alerta de bloqueo pospuesta {min}m; avisará de nuevo si sigue inactivo',
      btnCopyHandoff: 'Relevo a nuevo chat',
      btnCopyHandoffTitle: 'Copiar resumen redactado listo para pegar en un chat nuevo',
      toastHandoffCopied: 'Resumen de relevo copiado ({n} anclas clave)',
      handoffHeader: '[Relevo a nueva sesión] Continúa la sesión anterior de Antigravity con este contexto preservado:',
      handoffGoalLabel: 'Objetivo de la sesión',
      handoffDecisionsLabel: 'Decisiones clave y marcadores',
      handoffLatestLabel: 'Último progreso',
      handoffInstruction: 'Confirma que tienes este contexto y continúa desde el último paso sin repetir trabajo ya hecho.',
      draftFoundMsg: 'Borrador sin enviar recuperado ({chars} caracteres): "{preview}"',
      draftRestoreBtn: 'Restaurar borrador',
      draftDiscardBtn: 'Descartar',
      brandShort: 'agy-Sag',
      pillEntryTitle: 'agy-Sag · Estado y ajustes rápidos',
      cardContextLabel: 'Contexto',
      cardBookmarksLabel: 'Marcadores',
      setDescThreshold: 'Compacta automáticamente en reposo al llegar al umbral; escribe /clear para reiniciar en 0% con un resumen breve',
      setDescMode: 'Auto silencioso: compacta sin ventanas emergentes; Confirmar: muestra una barra de 1 línea',
      setDescModules: 'Activa o desactiva cada función — consulta abajo qué hace cada una',
      modDescDraftGuard: 'Guarda borradores largos sin enviar durante 7 días para recuperarlos tras recargas o cambios de pestaña',
      modDescBookmarks: 'Añade un marcador junto a Copiar/Deshacer para saltar en chats largos y conservar puntos clave tras compactar',
      modDescWatchdog: 'Avisa discretamente si la respuesta se detiene sin salida (3 min por defecto), con aviso en 5 min',
      modDescRadar: 'Añade filtros En curso / Pendiente en la barra lateral y alertas opcionales en segundo plano',
      clearKeepTip: 'Abre una nueva conversación al 0% en el mismo proyecto solo con un resumen de texto plano (o escribe /clear)',
      setQuickActions: 'Herramientas rápidas',
      btnClearBlank: 'Limpiar',
      btnClearKeep: 'Reinicio limpio',
      pvAutoCompactTitle: 'Autocompactar',
      clearBriefHeader: '[Reinicio limpio] Nueva sesión solo con texto mínimo (sin imágenes ni logs previos):',
      clearBriefGoal: 'Objetivo',
      clearBriefKey: 'Contexto clave',
      clearBriefNext: 'Siguiente paso',
      cardOpenSettingsBtn: 'Ajustes completos →',
      hudStallShort: 'Sin salida {time}',
      hudQueueShort: 'Cola {n}',
      hudAutoAcceptShort: 'Auto-OK',
      hudAutoAcceptDryRun: 'Simulación',
      hudNovTitle: 'agy-NOV conectado',
    },
    fr: {
      brand: 'agy-Sag',
      pillReached: 'Contexte à {pct}% ({used} / {max}) · Prêt à compacter',
      pillOverflow: 'Contexte dépassé {pct}% ({used} / {max}) · Compactage recommandé',
      pillStreaming: 'Contexte à {pct}% · En attente de fin de réponse',
      pillCountdown: 'Contexte {pct}% · Envoi auto de /compact dans {sec}s',
      pillStallAlert: 'Aucune nouvelle sortie depuis {min}m {sec}s',
      btnCompactNow: 'Compacter',
      btnFillOnly: 'Insérer',
      btnExportMd: 'Exporter MD',
      btnDownloadMd: '↓ .md',
      btnDownloadMdTitle: 'Télécharger le récapitulatif Markdown masqué (.md)',
      btnCancelCountdown: 'Annuler',
      btnDismiss: 'Ignorer',
      btnSettings: 'Paramètres agy-Sag',
      toastSent: '{cmd} envoyé',
      toastFilled: '{cmd} inséré dans la zone de saisie',
      toastExported: 'Résumé Markdown masqué copié ({turns} tours)',
      toastDownloaded: 'Résumé téléchargé : {file} ({turns} tours)',
      toastExportEmpty: 'Aucun tour de conversation détecté à exporter',
      toastDraftProtected: 'Brouillon détecté ; insertion annulée pour protéger votre texte',
      toastStreamingBlocked: 'Génération en cours ; attendez la fin avant de compacter',
      cfgTitle: 'Paramètres agy-Sag',
      cfgThreshold: 'Seuil d’alerte',
      cfgThresholdOff: 'Désactivé',
      cfgMode: 'Action au seuil',
      cfgModeConfirm: 'Barre de confirmation',
      cfgModeFill: 'Insérer seulement',
      cfgModeSilent: 'Auto silencieux',
      cfgModeCountdown: 'Auto (3s)',
      cfgFocus: 'Focus de compactage (/compact)',
      cfgFocusDefault: 'Par défaut',
      cfgFocusCode: 'Code & erreurs',
      cfgFocusBookmarks: '★ Favoris',
      cfgFocusCustom: 'Personnalisé',
      cfgFocusCustomPlaceholder: 'Ex. : conserver fichiers modifiés et contraintes',
      compactFocusCodePrompt: 'conserver les fichiers modifiés, erreurs non résolues, commandes clés et tâches restantes',
      compactFocusBookmarksPrefix: 'conserver en priorité ces décisions et contraintes marquées : ',
      compactFocusBookmarksFallback: 'conserver les décisions d’architecture, contraintes et tâches restantes',
      cfgStall: 'Détecteur de blocage',
      cfgStallOff: 'Désactivé',
      cfgHint: 'N’interrompt jamais un tour actif et n’écrase aucun brouillon ; réinitialisé après compactage.',
      recoveryMsg: 'Compactage terminé · {n} ancres conservées localement',
      recoveryFillBtn: 'Insérer la reprise',
      recoveryCopyBtn: 'Copier les ancres',
      recoveryDismissBtn: 'Fermer',
      recoveryPromptHeader: '[Ancres post-compactage] Poursuis en respectant ces décisions et contraintes conservées :',
      recoveryFilledToast: 'Ancres insérées ; vérifiez puis appuyez sur Entrée',
      recoveryCopiedToast: 'Prompt de reprise copié',
      mdTitle: 'Récapitulatif de session Antigravity',
      mdExportedAt: 'Exporté le',
      mdContext: 'Utilisation du contexte',
      mdConversation: 'ID de conversation',
      mdTurn: 'Tour {n}',
      mdUser: 'Utilisateur',
      mdAssistant: 'Assistant',
      mdBookmarkedTag: '★ Favori',
      bmStarTitle: 'Mettre ce tour en favori (accès rapide)',
      bmUnstarTitle: 'Retirer le favori',
      bmFilterTitle: 'Afficher uniquement les favoris',
      bmChipTitle: 'Voir et accéder aux tours favoris',
      bmDrawerTitle: 'Favoris de session ({n})',
      bmJumpEmpty: 'Cliquez sur ☆ à côté d’un message pour enregistrer les tours clés',
      bmTurnPrefix: 'Tour {n}',
      bmCopyStars: 'Copier les favoris',
      bmDownloadStars: 'Exporter les favoris',
      bmOpenVaultBtn: 'Coffre',
      btnExportBmMd: 'Exporter ★ ({n})',
      vaultTitle: 'Coffre des favoris multi-sessions',
      vaultSearchPlaceholder: 'Rechercher un titre, une question ou une réponse…',
      vaultEmpty: 'Aucun favori enregistré localement',
      vaultNoMatch: 'Aucun favori ne correspond à votre recherche',
      vaultStats: '{sessions} sessions · {items} favoris',
      vaultCopyAll: 'Copier MD combiné',
      vaultDownloadAll: 'Télécharger .md',
      vaultClearSession: 'Vider la session',
      vaultClose: 'Fermer',
      vaultCopiedToast: 'Coffre masqué copié ({sessions} sessions)',
      vaultDownloadedToast: 'Coffre téléchargé : {file}',
      vaultMdTitle: 'Coffre des favoris Antigravity',
      radarAll: 'Tous',
      radarRunning: 'En cours',
      radarAwaiting: 'En attente',
      radarNotifyAwaitingTitle: 'Une session Antigravity attend votre validation',
      radarNotifyDoneTitle: 'Session Antigravity terminée',
      radarNotifyStallTitle: 'Le tour Antigravity semble bloqué',
      cfgModules: 'Modules',
      cfgModDraftGuard: 'Brouillons',
      cfgModBookmarks: 'Favoris',
      cfgModRadar: 'Radar latéral',
      cfgModWatchdog: 'Blocage & rythme',
      cfgRadarNotify: 'Alertes en arrière-plan',
      cfgNotifyOff: 'Désactivé',
      cfgNotifyAwaiting: 'Attente seule',
      cfgNotifyAll: 'Attente et fin',
      pillStallElapsed: '· total {min}m {sec}s',
      btnSnoozeStall: 'Rappel dans 5 min',
      btnSnoozeStallTitle: 'Revérifier dans 5 minutes (utile pour les compilations ou tests longs)',
      toastStallSnoozed: 'Alerte reportée de {min} min ; réalertera si toujours inactif',
      btnCopyHandoff: 'Relais nouveau chat',
      btnCopyHandoffTitle: 'Copier un résumé masqué prêt à coller dans une nouvelle discussion',
      toastHandoffCopied: 'Résumé de relais copié ({n} ancres clés)',
      handoffHeader: '[Relais nouvelle session] Poursuis la session Antigravity précédente avec ce contexte préservé :',
      handoffGoalLabel: 'Objectif de la session',
      handoffDecisionsLabel: 'Décisions clés & favoris',
      handoffLatestLabel: 'Dernière avancée',
      handoffInstruction: 'Confirme la prise en compte de ce contexte et poursuis depuis la dernière étape sans refaire le travail déjà terminé.',
      draftFoundMsg: 'Brouillon non envoyé retrouvé ({chars} car.) : « {preview} »',
      draftRestoreBtn: 'Restaurer',
      draftDiscardBtn: 'Effacer',
      brandShort: 'agy-Sag',
      pillEntryTitle: 'agy-Sag · État et réglages rapides',
      cardContextLabel: 'Contexte',
      cardBookmarksLabel: 'Favoris',
      setDescThreshold: 'Compacte automatiquement au repos dès ce seuil ; tapez /clear pour repartir à 0% avec un bref résumé texte',
      setDescMode: 'Auto silencieux : compacte sans bannière ; Confirmer : affiche une barre compacte d’une ligne',
      setDescModules: 'Activez ou désactivez chaque outil — voyez son rôle ci-dessous',
      modDescDraftGuard: 'Enregistre vos brouillons non envoyés pendant 7 jours pour éviter toute perte après un rechargement',
      modDescBookmarks: 'Ajoute un signet près de Copier/Annuler pour revenir vite aux tours clés et les garder après compactage',
      modDescWatchdog: 'Signale discrètement si la génération se fige sans sortie (3 min par défaut), avec rappel à 5 min',
      modDescRadar: 'Ajoute des filtres En cours / En attente dans la barre latérale et des alertes en arrière-plan',
      clearKeepTip: 'Démarre une session neuve à 0% dans le même projet avec un résumé texte court (ou tapez /clear)',
      setQuickActions: 'Outils rapides',
      btnClearBlank: 'Effacer',
      btnClearKeep: 'Reprise propre',
      pvAutoCompactTitle: 'Auto-compact',
      clearBriefHeader: '[Reprise propre] Nouvelle session avec texte minimal uniquement (sans images ni journaux) :',
      clearBriefGoal: 'Objectif',
      clearBriefKey: 'Points clés',
      clearBriefNext: 'Suite',
      cardOpenSettingsBtn: 'Paramètres complets →',
      hudStallShort: 'Inactif {time}',
      hudQueueShort: 'File {n}',
      hudAutoAcceptShort: 'Auto-OK',
      hudAutoAcceptDryRun: 'Simulation',
      hudNovTitle: 'agy-NOV connecté',
    },
    de: {
      brand: 'agy-Sag',
      pillReached: 'Kontext bei {pct}% ({used} / {max}) · Bereit zum Komprimieren',
      pillOverflow: 'Kontext überschritten {pct}% ({used} / {max}) · Jetzt komprimieren',
      pillStreaming: 'Kontext bei {pct}% · Warte auf Abschluss der Antwort',
      pillCountdown: 'Kontext {pct}% · Autom. /compact in {sec}s',
      pillStallAlert: 'Seit {min}m {sec}s keine neue Ausgabe',
      btnCompactNow: 'Jetzt komprimieren',
      btnFillOnly: 'Nur einfügen',
      btnExportMd: 'MD exportieren',
      btnDownloadMd: '↓ .md',
      btnDownloadMdTitle: 'Bereinigte Markdown-Zusammenfassung laden (.md)',
      btnCancelCountdown: 'Abbrechen',
      btnDismiss: 'Ignorieren',
      btnSettings: 'agy-Sag-Einstellungen',
      toastSent: '{cmd} gesendet',
      toastFilled: '{cmd} ins Eingabefeld eingefügt',
      toastExported: 'Bereinigte Markdown-Zusammenfassung kopiert ({turns} Züge)',
      toastDownloaded: 'Zusammenfassung geladen: {file} ({turns} Züge)',
      toastExportEmpty: 'Keine Gesprächszüge zum Exportieren gefunden',
      toastDraftProtected: 'Entwurf erkannt; automatisches Einfügen zum Schutz abgebrochen',
      toastStreamingBlocked: 'Antwort wird noch generiert; bitte Abschluss abwarten',
      cfgTitle: 'agy-Sag-Einstellungen',
      cfgThreshold: 'Warnschwelle',
      cfgThresholdOff: 'Aus',
      cfgMode: 'Bei Schwellwert',
      cfgModeConfirm: 'Bestätigungsleiste',
      cfgModeFill: 'Nur einfügen',
      cfgModeSilent: 'Lautlos auto',
      cfgModeCountdown: 'Auto (3s)',
      cfgFocus: 'Komprimierungsfokus (/compact)',
      cfgFocusDefault: 'Standard',
      cfgFocusCode: 'Code & Fehler',
      cfgFocusBookmarks: '★ Lesezeichen',
      cfgFocusCustom: 'Eigener Fokus',
      cfgFocusCustomPlaceholder: 'z. B. geänderte Dateien & Vorgaben behalten',
      compactFocusCodePrompt: 'geänderte Dateien, offene Fehler, zentrale Befehle und Restaufgaben bewahren',
      compactFocusBookmarksPrefix: 'diese markierten Entscheidungen und Vorgaben priorisieren: ',
      compactFocusBookmarksFallback: 'zentrale Architekturentscheidungen, Vorgaben und offene Aufgaben bewahren',
      cfgStall: 'Stillstands-Wächter',
      cfgStallOff: 'Aus',
      cfgHint: 'Unterbricht keine laufenden Antworten und überschreibt keinen Entwurf; Reset nach Komprimierung.',
      recoveryMsg: 'Komprimierung fertig · {n} Anker lokal gesichert',
      recoveryFillBtn: 'Anker einfügen',
      recoveryCopyBtn: 'Anker kopieren',
      recoveryDismissBtn: 'Schließen',
      recoveryPromptHeader: '[Kontext-Anker nach Komprimierung] Bitte auf Basis dieser gesicherten Entscheidungen fortfahren:',
      recoveryFilledToast: 'Anker ins Eingabefeld eingefügt; prüfen und Enter drücken',
      recoveryCopiedToast: 'Wiederherstellungs-Prompt kopiert',
      mdTitle: 'Antigravity Sitzungsrückblick',
      mdExportedAt: 'Exportiert am',
      mdContext: 'Kontextauslastung',
      mdConversation: 'Konversations-ID',
      mdTurn: 'Zug {n}',
      mdUser: 'Nutzer',
      mdAssistant: 'Assistent',
      mdBookmarkedTag: '★ Gemerkt',
      bmStarTitle: 'Zug merken (Schnellsprung)',
      bmUnstarTitle: 'Lesezeichen entfernen',
      bmFilterTitle: 'Nur gemerkte Züge anzeigen',
      bmChipTitle: 'Gemerkte Züge anzeigen & anspringen',
      bmDrawerTitle: 'Sitzungs-Lesezeichen ({n})',
      bmJumpEmpty: 'Klicke auf ☆ neben einer Nachricht, um wichtige Züge zu merken',
      bmTurnPrefix: 'Zug {n}',
      bmCopyStars: 'Lesezeichen kopieren',
      bmDownloadStars: 'Lesezeichen exportieren',
      bmOpenVaultBtn: 'Archiv',
      btnExportBmMd: '★ Export ({n})',
      vaultTitle: 'Sitzungsübergreifendes Lesezeichen-Archiv',
      vaultSearchPlaceholder: 'Titel, Fragen oder Antworten durchsuchen…',
      vaultEmpty: 'Noch keine Lesezeichen lokal gespeichert',
      vaultNoMatch: 'Keine passenden Lesezeichen gefunden',
      vaultStats: '{sessions} Sitzungen · {items} Lesezeichen',
      vaultCopyAll: 'Gesamt-MD kopieren',
      vaultDownloadAll: 'Gesamt-.md laden',
      vaultClearSession: 'Sitzung leeren',
      vaultClose: 'Schließen',
      vaultCopiedToast: 'Bereinigtes Archiv kopiert ({sessions} Sitzungen)',
      vaultDownloadedToast: 'Archiv geladen: {file}',
      vaultMdTitle: 'Antigravity Lesezeichen-Archiv',
      radarAll: 'Alle',
      radarRunning: 'Aktiv',
      radarAwaiting: 'Wartet',
      radarNotifyAwaitingTitle: 'Antigravity-Sitzung wartet auf Freigabe',
      radarNotifyDoneTitle: 'Antigravity-Sitzung abgeschlossen',
      radarNotifyStallTitle: 'Antigravity-Antwort scheint festzuhängen',
      cfgModules: 'Module',
      cfgModDraftGuard: 'Entwurfsschutz',
      cfgModBookmarks: 'Lesezeichen',
      cfgModRadar: 'Seitenleisten-Radar',
      cfgModWatchdog: 'Stillstand & Verbrauch',
      cfgRadarNotify: 'Hintergrund-Hinweise',
      cfgNotifyOff: 'Aus',
      cfgNotifyAwaiting: 'Nur Wartend',
      cfgNotifyAll: 'Wartend & Fertig',
      pillStallElapsed: '· gesamt {min}m {sec}s',
      btnSnoozeStall: 'In 5 Min. erinnern',
      btnSnoozeStallTitle: 'In 5 Minuten erneut prüfen (ideal für lange Builds oder Tests)',
      toastStallSnoozed: 'Stillstands-Warnung um {min}m verschoben; warnt erneut falls weiterhin inaktiv',
      btnCopyHandoff: 'Übergabe-Kurztext',
      btnCopyHandoffTitle: 'Bereinigte Kurzfassung zum Einfügen in einen neuen Chat kopieren',
      toastHandoffCopied: 'Übergabe für neuen Chat kopiert ({n} Anker)',
      handoffHeader: '[Übergabe an neue Sitzung] Bitte führe die vorherige Antigravity-Sitzung mit diesen gesicherten Fakten fort:',
      handoffGoalLabel: 'Sitzungsziel',
      handoffDecisionsLabel: 'Kernentscheidungen & Lesezeichen',
      handoffLatestLabel: 'Letzter Stand',
      handoffInstruction: 'Bitte bestätige diesen Kontext und mache direkt am letzten Schritt weiter, ohne erledigte Arbeit zu wiederholen.',
      draftFoundMsg: 'Ungesendeter Entwurf gefunden ({chars} Zeichen): „{preview}“',
      draftRestoreBtn: 'Wiederherstellen',
      draftDiscardBtn: 'Verwerfen',
      brandShort: 'agy-Sag',
      pillEntryTitle: 'agy-Sag · Status & Schnelleinstellungen',
      cardContextLabel: 'Kontext',
      cardBookmarksLabel: 'Lesezeichen',
      setDescThreshold: 'Komprimiert im Leerlauf ab dieser Schwelle automatisch; /clear startet einen frischen 0%-Chat mit Kurzfassung',
      setDescMode: 'Lautlos auto: ohne Popup komprimieren; Bestätigen: zeigt zuerst eine einzeilige Leiste',
      setDescModules: 'Jede Funktion einzeln schaltbar — Beschreibung jeweils darunter',
      modDescDraftGuard: 'Speichert lange ungesendete Entwürfe 7 Tage lang zur Wiederherstellung nach Neuladen oder Tab-Wechsel',
      modDescBookmarks: 'Fügt neben Kopieren/Rückgängig ein Lesezeichen zum schnellen Springen und Merken wichtiger Züge hinzu',
      modDescWatchdog: 'Meldet dezent, wenn keine neue Ausgabe erscheint (Standard 3 Min.), mit 5-Min.-Erinnerung',
      modDescRadar: 'Fügt Filter Aktiv / Wartend über der Seitenleiste sowie optionale Hintergrund-Benachrichtigungen hinzu',
      clearKeepTip: 'Neuen 0%-Chat im selben Projekt nur mit kurzer Klartext-Zusammenfassung starten (oder /clear tippen)',
      setQuickActions: 'Schnellaktionen',
      btnClearBlank: 'Leeren',
      btnClearKeep: 'Sauber neu starten',
      pvAutoCompactTitle: 'Auto-Komprimieren',
      clearBriefHeader: '[Sauberer Neustart] Neue Sitzung nur mit minimalem Textkontext (ohne alte Bilder/Logs):',
      clearBriefGoal: 'Ziel',
      clearBriefKey: 'Kernkontext',
      clearBriefNext: 'Nächster Schritt',
      cardOpenSettingsBtn: 'Vollständige Einstellungen →',
      hudStallShort: 'Keine Ausgabe {time}',
      hudQueueShort: 'Queue {n}',
      hudAutoAcceptShort: 'Auto-OK',
      hudAutoAcceptDryRun: 'Probelauf',
      hudNovTitle: 'agy-NOV verbunden',
    },
  };

  const SAG_UI_PACKS = {
    'zh-CN': {
      foldBrand: 'agy-Sag',
      tabOverview: '概览',
      tabUi: '界面',
      tabConversation: '对话',
      tabGuard: '守护',
      tabNov: 'agy-NOV',
      tabAdvanced: '高级',
      searchPlaceholder: '搜索设置…',
      searchEmpty: '未找到匹配的设置项',
      searchClear: '清空',
      presetLabel: "预设",
      presetDesc: '快速切换常用功能组合（保留您自选或关闭的外观主题）',
      presetEssential: "推荐设置",
      presetI18nOnly: "仅翻译界面",
      presetPower: "更多功能",
      presetFullAuto: "全部功能（含自动确认）",
      presetCustomTag: '自定义',
      drawerTitle: 'agy-Sag 设置',
      drawerClose: '关闭',
      groupUi: "外观与语言",
      groupConversation: '对话',
      groupGuard: "提醒与自动确认",
      goToSettings: '设置 →',
      hostI18nLabel: "界面语言",
      hostI18nAuto: '自动检测',
      hostI18nOrig: '英语（原版）',
      customPackLabel: "自定义译词",
      customPackDesc: '导入或编辑 JSON 词库覆盖扩展（≤256KB / 2000 词条 / 50 句式）',
      customPackImportBtn: '导入 JSON',
      customPackEditBtn: '编辑 JSON',
      customPackHideBtn: '收起编辑',
      customPackApplyBtn: '应用',
      customPackExportBtn: '导出当前自定义包',
      customPackMissingBtn: '导出缺失词条模板',
      customPackMissingTip: '需先开启“收集缺失词条”',
      customPackCollectBtn: '收集缺失词条',
      customPackClearBtn: '清除自定义包',
      customPackPlaceholder: '{"locale":"zh-CN","exact":{"Settings":"系统设置"},"patterns":[]}',
      customPackApplied: '已导入 {exact} 条 / {patterns} 个句式（{locale}）',
      customPackCleared: '已清除所有自定义语言包',
      customPackEmpty: '当前暂无可导出的自定义语言包',
      customPackExported: '已导出自定义语言包（{locale}）并复制到剪贴板',
      customPackMissingExported: '已导出缺失词条模板（{count} 条）并复制到剪贴板',
      modHostI18n: '界面语言翻译',
      modPromptQueue: '提示词排队',
      modPromptLibrary: '提示词库',
      modSafeAutoAccept: '自动确认安全操作',
      modThemeStudio: '外观与主题',
      modReadingNav: '阅读导航',
      modQuotaPulse: '额度与限流显示',
      modCompactGuard: '自动压缩保护',
      modPrecompactExport: '压缩前导出',
      modDescHostI18n: '实时翻译 10 种界面语言，自动跳过代码块与对话内容',
      modDescPromptQueue: 'AI 回复时可将下一条消息先排入队列，结束后自动发送',
      modDescPromptLibrary: '按 Ctrl/Cmd+Alt+P 快速插入常用指令或自定义提示词模板',
      modDescReadingNav: '长代码块自动折叠并带复制按钮，支持 Alt+↑/↓ 跳转上下轮次',
      uiReadingCollapseLabel: '长代码块自动折叠阈值',
      uiReadingCollapseDesc: '超过指定行数的对话代码块自动折叠并显示吸顶操作条',
      plTriggerBtn: '⌘ 模板',
      plTriggerTitle: '打开提示词库命令面板 (Ctrl/Cmd+Alt+P)',
      plBackBtn: '← 返回',
      plInsertBtn: '填入输入框',
      plModeAppend: '模式：追加到草稿后',
      plModeReplace: '模式：替换草稿',
      plNewSnippetTitle: '新建自定义片段',
      plEditSnippetTitle: '编辑自定义片段',
      plTitlePlaceholder: '片段标题（必填，≤80 字符）',
      plDescPlaceholder: '简短说明（可选）',
      plTagsPlaceholder: '标签，用逗号分隔（如 review, debug）',
      plBodyPlaceholder: '提示词正文，支持 {{变量名=默认值}} 语法',
      plSaveBtn: '保存片段',
      plEditBtn: '编辑',
      plDeleteBtn: '删除',
      plBadgeSlash: '斜杠',
      plBadgeBuiltin: '模板',
      plBadgeUser: '自定义',
      convPlAdvSummary: "提示词库",
      convPlOpenBtn: "打开提示词库",
      convPlExportBtn: '导出片段 JSON',
      convPlImportBtn: '校验并导入片段',
      convPlImportPlaceholder: '{"snippets":[{"title":"代码复盘","body":"请审阅 {{target}}"}]}',
      convPlExportDone: '已导出并复制自定义片段 JSON（{n} 条）',
      convPlImportOk: '已导入 {count} 条片段（当前共 {total} 条）',
      convPlImportErr: '片段 JSON 校验失败',
      convPlCountBadge: '{user} 自定义 · {nov} 来自 NOV',
      modDescSafeAutoAccept: '自动确认只读或安全范围内操作，高危命令始终需要手动确认',
      modDescThemeStudio: '15 套深浅与风格配色、排版密度、字体与动效设置',
      modDescQuotaPulse: '在状态栏与弹窗中显示 5 小时及每周剩余配额，并提示限流重置时间',
      modDescCompactGuard: '上下文接近上限时自动执行 /compact 压缩，并保留恢复提示',
      modDescPrecompactExport: '将当前对话导出为隐藏敏感信息的 Markdown 文件',
      themeCompactSidebarLabel: '紧凑侧栏',
      themeCompactSidebarDesc: '收窄会话列表行距，展示更多近期对话',
      themeWideReadableLabel: '宽屏阅读排版',
      themeWideReadableDesc: '放宽对话正文容器宽度，减少长代码折行',
      themeCustomCssLabel: "自定义样式",
      themeCustomCssPlaceholder: '/* 输入自定义 CSS（最多 8192 字符，不支持外链资源） */',
      themeCustomCssApply: '应用 CSS',
      themeCustomCssClear: '清空 CSS',
      themeCustomCssApplied: '自定义 CSS 已校验应用',
      customPackAdvSummary: '自定义词库与补充翻译',
      cfgModeCountdown: '倒计时自动',
      convDraftCount: '{n} 份草稿',
      convThresholdsDesc: '设置自动压缩的百分比阈值、触发方式与保留内容',
      convQueueLabel: '提示词排队状态',
      convQueueDesc: '生成回复期间可先把下一条排入队列，空闲后自动依次发送',
      convBookmarksLabel: '对话书签与收藏夹',
      convBookmarksDesc: '按 Ctrl/Cmd+Shift+B 可跨会话搜索与导出已收藏内容',
      convOpenVaultBtn: '打开书签收藏夹',
      convDraftDesc: '自动暂存未发送草稿 7 天，切换会话或重载后可一键恢复',
      guardWatchdogDesc: 'AI 长时间无响应时自动提醒',
      guardRadarDesc: '选择哪些对话状态需要提醒。',
      guardAudioLabel: '提示音与语音播报',
      guardAudioDesc: '仅在窗口不在前台时使用本机声音或语音提醒',
      guardAudioOff: '关闭',
      guardAudioChime: '提示音',
      guardAudioTts: '语音播报',
      guardAudioBoth: '提示音 + 语音',
      guardAudioTestBtn: '试听',
      guardQuietPlaceholder: '免打扰时段，如 22:00-08:00（留空不限制）',
      guardQuietClear: '清空',
      guardAutoAcceptAdvSummary: '自定义允许规则（高危操作始终拦截）',
      guardAutoAcceptCustomLabel: '允许匹配的命令（每行一条正则）',
      guardAutoAcceptCustomApply: '保存规则',
      guardAutoAcceptCustomSaved: '已保存 {n} 条规则',
      guardQuotaAdvSummary: '本地用量提示阈值',
      guardQuota5hLabel: '5 小时提示阈值',
      guardQuota7dLabel: '每周提示阈值',
      advExportLabel: '导出配置',
      advExportDesc: '下载并复制当前的全部设置',
      advExportBtn: '导出配置',
      advExportDone: '已导出并复制配置',
      advImportLabel: '导入配置',
      advImportDesc: '粘贴或选择配置文件，校验后立即生效',
      advImportApplyBtn: '导入并应用',
      advImportPlaceholder: '{"compactThreshold":80,"modules":{"hostI18n":true}}',
      advImportOk: '已应用导入的配置',
      advImportErr: '配置格式无效，未做修改',
      advResetLabel: '恢复默认设置',
      advResetDesc: '恢复到初始推荐设置（保留已存书签与自定义词库）',
      advResetBtn: '恢复默认',
      advResetConfirmBtn: '确认恢复？',
      advResetCancelBtn: '取消',
      advResetDone: '已恢复默认设置',
      advDiagLabel: '状态摘要',
      advDiagDesc: '查看当前插件语言、模块开关与运行状态',
      advDiagCopyBtn: '复制状态信息',
      advDiagCopied: '已复制状态信息',
      advDiagModeDrawer: '侧边抽屉',
      advDiagModeNative: '设置面板',
      advDiagModePrism: '内嵌面板',
      advDiagModeNone: '后台运行',
      advStorageLabel: "本地数据检查",
      advStorageDesc: '只读查看本地会话缓存占用大小与数量',
      advStorageAuditBtn: '开始检查',
      advStorageScanning: '检查中…',
      advStorageCopyCmdBtn: '复制备份命令',
      advStorageCopiedCmd: '已复制命令',
      advStorageOffline: '后台服务未连接，无法在界面内检查',
      advStorageIdleHint: '点击“开始检查”查看本地缓存占用（只读）',
      advStorageSummary: '总计 {total}（{files} 文件）· 会话记录 {sessions} · 对话 {convs} · 数据库 {wal} · 残留项 {orphans}',
      hudNovSpecLock: '规划写锁中',
      hudNovVerifyBlocked: '校验已拦截',
      hudNovVerifyFail: '校验未通过',
      hudNovMemDrift: '记忆待核对 {n}',
      hudNovAwaiting: '待确认 {n}',
      hudNovGuardBlocked: '护盾拦截 {n}',
      hudNovGuardConfirm: '需确认 {n}',
      hudNovHealth: '健康分 {n}',
      advStorageWalSafe: '空闲',
      advStorageWalActive: '读写中',
      cardExportMdBtn: '导出',
      cardQuotaHealthy: '充裕',
      cardQuotaTight: '余量偏紧',
      cardQuotaLow: '额度偏低',
      convExportChatLabel: '导出当前对话',
      convExportChatDesc: '下载脱敏后的当前会话 Markdown 存档。',
      cardChipQueue: '排队 {n}',
      plSelQuoteBtn: '引用追问',
      plSelTplBtn: '套用模板',
      plCtxCopySel: '复制选区',
      plCtxQuoteSel: '引用到输入框',
      plCtxUseTpl: '送入提示词模板…',
      plCtxCompactFocus: '填充 /compact 聚焦此段',
      plCtxBtw: '/btw 侧边快问',
      plCtxPlan: '/plan 切入规划模式',
      plCtxOpenPalette: '打开提示词库…',
      plCtxDraftBusy: '输入框已有草稿，请先发送或清空',
      plCtxCopyPath: '复制文件路径',
      plCtxInsertAt: '插入 @路径引用',
      rewindBtnTitle: '轮次恢复选项（压缩 / 交接 / 回滚）',
      rewindNovFiles: '回滚文件到此轮前（agy-NOV）',
      rewindCompactFocus: '填充 /compact 聚焦此轮',
      rewindCopyHandoff: '复制截至此轮的新会话交接稿',
      scSettingsDrawer: '打开/关闭全局设置抽屉',
      scShortcutSheet: '打开/关闭快捷键速查浮层',
      scPromptPalette: '打开提示词库与命令面板',
      scSlashSlash: '空输入框输入 // 速唤提示词库',
      scSlashSlashKey: '// (空输入框)',
      scTurnJump: '上一轮 / 下一轮对话跳转',
      scOutlineSearch: '本会话大纲实时搜索',
      scBookmarkVault: '打开跨会话书签档案库',
      scSentHistory: '空框翻阅最近已发提示词历史',
      autoAcceptLabel: "自动确认",
      autoAcceptDesc: '开启后自动放行安全范围的操作，删除或系统级高危命令一律需要手动确认',
      autoAcceptReadonly: '只读安全',
      autoAcceptDevFlow: '研发日常',
      autoAcceptDryRun: "试运行",
      autoAcceptOffHint: '当前已关闭',
      themeLabel: "主题",
      themeDesc: '选择深色、浅色或风格皮肤，切换后立即生效',
      themeLookLabel: "外观方案",
      themeLookDesc: '一键切换整套配色、气泡质感、圆角与动效',
      themePairActiveHint: '已自动配对：{name}',
      themeNativeRestore: "恢复应用默认主题",
      lookPrismObsidian: '黑曜光学',
      lookClaudeWarm: '暖炭书房',
      lookDaylightStudio: '白昼晶透',
      lookMatchaNote: '抹茶手帐',
      lookPhantomPop: '怪盗波普',
      lookDoodleInk: '线稿手绘',
      lookPixelGeek: '复古像素',
      lookAuroraLiquid: '极光液态',
      themeNative: '原生',
      themeObsidianPrism: '黑曜深空',
      themeWarmBasalt: '暖炭玄岩',
      themeMidnight: '午夜墨蓝',
      themeNord: '北欧冰霜',
      themeOled: '纯黑 OLED',
      themeTokyoNight: '东京之夜',
      themeCatppuccin: '摩卡可可',
      themeCrystalDay: '白昼冷晶',
      themeWarmPaper: '暖白画册',
      themeRoseDawn: '玫瑰晨曦',
      themeMatchaJournal: '抹茶手帐',
      themePhantomCrimson: '怪盗猩红',
      themeDoodleSketch: '线稿素描',
      themePixelTerminal: '像素终端',
      themeAuroraGlass: '极光玻璃',
      themeAccentLabel: '按钮与高亮色',
      themeAccentDesc: '全局主按钮、链接与聚焦高光色（自动适配深浅对比度）',
      accentFollow: '跟随主题',
      accentCobalt: '钴蓝',
      accentIris: '鸢尾紫',
      accentAmber: '琥珀金',
      accentEmerald: '翡翠绿',
      accentRose: '玫瑰红',
      accentMono: '银钛单色',
      themeSurfaceLabel: '卡片质感、圆角与间距',
      themeSurfaceDesc: '调整对话卡片样式、边角圆度与阅读行距',
      themeSubSurface: '卡片质感',
      themeSubCorners: '边角圆度',
      themeSubDensity: '对话间距',
      surfaceClean: '清爽原态',
      surfaceSmoked: '黑曜切面',
      surfacePaper: '纸墨手帐',
      surfaceGlass: '极光轻玻璃',
      cornerSharp: '锐利',
      cornerBalanced: '均衡',
      cornerSoft: '柔和',
      cornerPill: '圆润',
      themeFontMotionLabel: '字体与阅读动效',
      themeFontMotionDesc: '代码与正文字体、回复文字渐显、光标平滑与底部微光',
      themeSubCodeFont: '代码字体',
      themeSubChatFont: '聊天字体',
      chatFontDefault: '默认正文',
      chatFontSystem: '系统无衬线',
      chatFontPingfang: '苹方/雅黑',
      chatFontNoto: '思源黑体',
      chatFontSerif: '优雅衬线',
      themeSubMotion: '辅助效果',
      themeSubGlow: '底部微光',
      codeFontDefault: '默认等宽',
      codeFontJetbrains: 'JetBrains',
      codeFontCascadia: 'Cascadia',
      codeFontFira: 'Fira Code',
      codeFontSfmono: 'SF Mono',
      codeFontSarasa: '更纱黑体',
      themeLigatures: '代码连字',
      themeStreamFade: '回复文字渐显',
      themeSmoothCaret: '平滑光标',
      themeGlowOff: '关',
      themeGlowSubtle: '柔和',
      themeGlowVivid: '明显',
      themeConflictPolicyLabel: '外部主题冲突处理',
      themeCjk: '中文字体优化',
      densityCompact: '紧凑',
      densityBalanced: '均衡',
      densityComfortable: '舒展',
      quotaLabel: "额度显示与提醒",
      quotaDesc: '统计 5 小时与每周剩余额度，限流时给出提醒',
      quotaOffHint: '当前已关闭',
      novConnectedMeta: 'v{ver} · 预设 {preset}',
      novRefreshBtn: '刷新',
      novPresetLabel: 'agy-NOV 场景预设',
      novPresetDesc: '一键切换常用能力组合',
      novModulesLabel: '功能开关',
      novModulesDesc: '直接开关 agy-NOV 各项能力',
      novPrivacyOffline: '本地',
      novPrivacyNetwork: '按需联网',
      novToolsBadge: '{n} 工具',
      novSynergyTitle: '联动建议',
      novSynergyEmpty: '当前搭配协调，暂无补充建议',
      novPromoTitle: '推荐搭配 agy-NOV',
      novPromoDesc: "安装 agy-NOV 后，可使用改动审阅、文件快照和工作区用量。",
      novPromoCopyBtn: '复制命令',
      novPromoCopiedBtn: '已复制 ✓',
      modThoughtTranslate: '思考过程与标题翻译',
      modDescThoughtTranslate: '按需开启，支持机器翻译、本地模型或自定义大模型接口',
      thoughtAdvSummary: "思考过程与标题翻译",
      thoughtPrivacyHint: '默认关闭；仅本地转发待译文本，密钥仅存在本机，不随配置导出。',
      thoughtEngineLabel: "翻译方式",
      thoughtEngineMt: "机器翻译",
      thoughtEngineOpenai: 'OpenAI 兼容',
      thoughtEngineAnthropic: 'Anthropic',
      thoughtEngineGemini: 'Gemini',
      thoughtEngineOllama: '本地 Ollama',
      thoughtTriggerLabel: '触发与展示',
      thoughtTriggerAuto: '自动翻译',
      thoughtTriggerManual: "点击时翻译",
      thoughtViewBilingual: "原文与译文",
      thoughtViewTranslated: "只显示译文",
      thoughtTitlesToggle: '翻译侧栏标题',
      thoughtProviderLabel: '模型与接口设置',
      thoughtToolsLabel: '连接与缓存',
      thoughtBaseUrlPh: '自定义接口地址（留空用默认）',
      thoughtModelPh: '模型名（如 gpt-4o-mini / deepseek-chat / qwen2.5:7b）',
      thoughtApiKeyPh: '输入 API Key（留空保持已存密钥）',
      thoughtKeyStored: "已保存密钥。",
      thoughtSaveBtn: "保存",
      thoughtClearKeyBtn: "移除密钥",
      thoughtTestBtn: '测试连接',
      thoughtStyleLabel: '译文风格',
      thoughtStyleTech: "保留技术细节",
      thoughtStyleConcise: "简洁",
      thoughtClearCacheBtn: "清除翻译缓存",
      thoughtCacheCleared: '已清空翻译缓存',
      thoughtSavedOk: '已保存翻译设置',
      thoughtOfflineErr: '后台服务未就绪，请安装或重启插件后再试',
    },
    'zh-TW': {
      foldBrand: 'agy-Sag',
      tabOverview: '概覽',
      tabUi: '介面',
      tabConversation: '對話',
      tabGuard: '守護',
      tabNov: 'agy-NOV',
      tabAdvanced: '進階',
      searchPlaceholder: '搜尋設定…',
      searchEmpty: '未找到符合的設定項目',
      searchClear: '清除',
      presetLabel: "預設",
      presetDesc: '快速切換常用功能組合（保留您自選或關閉的外觀主題）',
      presetEssential: "推薦設定",
      presetI18nOnly: "僅翻譯介面",
      presetPower: "更多功能",
      presetFullAuto: "全部功能（含自動確認）",
      presetCustomTag: '自訂',
      drawerTitle: 'agy-Sag 設定',
      drawerClose: '關閉',
      groupUi: "外觀與語言",
      groupConversation: '對話',
      groupGuard: "提醒與自動確認",
      goToSettings: '設定 →',
      hostI18nLabel: "介面語言",
      hostI18nAuto: '自動偵測',
      hostI18nOrig: '英語（原版）',
      customPackLabel: "自訂譯詞",
      customPackDesc: '匯入或編輯 JSON 詞庫覆蓋擴充（≤256KB / 2000 詞條 / 50 句式）',
      customPackImportBtn: '匯入 JSON',
      customPackEditBtn: '編輯 JSON',
      customPackHideBtn: '收合編輯',
      customPackApplyBtn: '套用',
      customPackExportBtn: '匯出目前自訂包',
      customPackMissingBtn: '匯出缺失詞條範本',
      customPackMissingTip: '需先開啟「收集缺失詞條」',
      customPackCollectBtn: '收集缺失詞條',
      customPackClearBtn: '清除自訂包',
      customPackPlaceholder: '{"locale":"zh-TW","exact":{"Settings":"系統設定"},"patterns":[]}',
      customPackApplied: '已匯入 {exact} 條 / {patterns} 個句式（{locale}）',
      customPackCleared: '已清除所有自訂語言包',
      customPackEmpty: '目前暫無可匯出的自訂語言包',
      customPackExported: '已匯出自訂語言包（{locale}）並複製到剪貼簿',
      customPackMissingExported: '已匯出缺失詞條範本（{count} 條）並複製到剪貼簿',
      modHostI18n: '介面語言翻譯',
      modPromptQueue: '提示詞排隊',
      modPromptLibrary: '提示詞庫',
      modSafeAutoAccept: '自動確認安全操作',
      modThemeStudio: '外觀與主題',
      modReadingNav: '閱讀導覽',
      modQuotaPulse: '額度與限流顯示',
      modCompactGuard: '自動壓縮保護',
      modPrecompactExport: '壓縮前匯出',
      modDescHostI18n: '即時翻譯 10 種介面語言，自動跳過程式碼區塊與對話內容',
      modDescPromptQueue: 'AI 回覆時可將下一條訊息排入佇列，結束後自動送出',
      modDescPromptLibrary: '按 Ctrl/Cmd+Alt+P 快速插入常用指令或自訂提示詞範本',
      modDescReadingNav: '長程式碼區塊自動摺疊並附複製按鈕，支援 Alt+↑/↓ 切換輪次',
      uiReadingCollapseLabel: '長程式碼自動摺疊閾值',
      uiReadingCollapseDesc: '超過指定行數的對話程式碼區塊自動摺疊並顯示吸頂操作列',
      plTriggerBtn: '⌘ 範本',
      plTriggerTitle: '開啟提示詞庫命令面板 (Ctrl/Cmd+Alt+P)',
      plBackBtn: '← 返回',
      plInsertBtn: '填入輸入框',
      plModeAppend: '模式：附加到草稿後',
      plModeReplace: '模式：取代草稿',
      plNewSnippetTitle: '新增自訂片段',
      plEditSnippetTitle: '編輯自訂片段',
      plTitlePlaceholder: '片段標題（必填，≤80 字元）',
      plDescPlaceholder: '簡短說明（選填）',
      plTagsPlaceholder: '標籤，以逗號分隔（如 review, debug）',
      plBodyPlaceholder: '提示詞正文，支援 {{變數名=預設值}} 語法',
      plSaveBtn: '儲存片段',
      plEditBtn: '編輯',
      plDeleteBtn: '刪除',
      plBadgeSlash: '斜線',
      plBadgeBuiltin: '範本',
      plBadgeUser: '自訂',
      convPlAdvSummary: "提示詞庫",
      convPlOpenBtn: "開啟提示詞庫",
      convPlExportBtn: '匯出片段 JSON',
      convPlImportBtn: '校驗並匯入片段',
      convPlImportPlaceholder: '{"snippets":[{"title":"程式碼復盤","body":"請審閱 {{target}}"}]}',
      convPlExportDone: '已匯出並複製自訂片段 JSON（{n} 條）',
      convPlImportOk: '已匯入 {count} 條片段（目前共 {total} 條）',
      convPlImportErr: '片段 JSON 校驗失敗',
      convPlCountBadge: '{user} 自訂 · {nov} 來自 NOV',
      modDescSafeAutoAccept: '自動確認唯讀或安全範圍操作，高危指令一律需手動確認',
      modDescThemeStudio: '15 套深淺與風格配色、排版密度、字型與動效設定',
      modDescQuotaPulse: '在狀態列與彈窗中顯示 5 小時及每週剩餘配額，並提示限流重置時間',
      modDescCompactGuard: '上下文接近上限時自動執行 /compact 壓縮，並保留恢復提示',
      modDescPrecompactExport: '將目前對話匯出為隱藏敏感資訊的 Markdown 檔案',
      themeCompactSidebarLabel: '緊湊側欄',
      themeCompactSidebarDesc: '收窄對話列表行距，顯示更多近期對話',
      themeWideReadableLabel: '寬螢幕閱讀排版',
      themeWideReadableDesc: '放寬對話正文容器寬度，減少長程式碼換行',
      themeCustomCssLabel: "自訂樣式",
      themeCustomCssPlaceholder: '/* 輸入自訂 CSS（最多 8192 字元，不支援外部資源） */',
      themeCustomCssApply: '套用 CSS',
      themeCustomCssClear: '清除 CSS',
      themeCustomCssApplied: '自訂 CSS 已校驗套用',
      customPackAdvSummary: '自訂詞庫與補充翻譯',
      cfgModeCountdown: '倒數自動',
      convDraftCount: '{n} 份草稿',
      convThresholdsDesc: '設定自動壓縮的百分比閾值、觸發方式與保留內容',
      convQueueLabel: '提示詞排隊狀態',
      convQueueDesc: '生成回覆期間可先把下一條排入佇列，空閒後自動依序送出',
      convBookmarksLabel: '對話書籤與收藏夾',
      convBookmarksDesc: '按 Ctrl/Cmd+Shift+B 可跨會話搜尋與匯出已收藏內容',
      convOpenVaultBtn: '開啟書籤收藏夾',
      convDraftDesc: '自動暫存未送出草稿 7 天，切換對話或重載後可一鍵恢復',
      guardWatchdogDesc: 'AI 長時間無回應時自動提醒',
      guardRadarDesc: '選擇需要提醒的對話狀態。',
      guardAudioLabel: '提示音與語音通知',
      guardAudioDesc: '僅在視窗不在前景時使用本機聲音或語音提醒',
      guardAudioOff: '關閉',
      guardAudioChime: '提示音',
      guardAudioTts: '語音播報',
      guardAudioBoth: '提示音 + 語音',
      guardAudioTestBtn: '試聽',
      guardQuietPlaceholder: '免打擾時段，如 22:00-08:00（留空不限制）',
      guardQuietClear: '清除',
      guardAutoAcceptAdvSummary: '自訂允許規則（高危操作一律攔截）',
      guardAutoAcceptCustomLabel: '允許符合的指令（每行一條正則）',
      guardAutoAcceptCustomApply: '儲存規則',
      guardAutoAcceptCustomSaved: '已儲存 {n} 條規則',
      guardQuotaAdvSummary: '本機用量提示閾值',
      guardQuota5hLabel: '5 小時提示閾值',
      guardQuota7dLabel: '每週提示閾值',
      advExportLabel: '匯出設定',
      advExportDesc: '下載並複製目前的全部設定',
      advExportBtn: '匯出設定',
      advExportDone: '已匯出並複製設定',
      advImportLabel: '匯入設定',
      advImportDesc: '貼上或選擇設定檔，校驗後立即生效',
      advImportApplyBtn: '匯入並套用',
      advImportPlaceholder: '{"compactThreshold":80,"modules":{"hostI18n":true}}',
      advImportOk: '已套用匯入的設定',
      advImportErr: '設定格式無效，未做修改',
      advResetLabel: '恢復預設設定',
      advResetDesc: '恢復到初始推薦設定（保留已存書籤與自訂詞庫）',
      advResetBtn: '恢復預設',
      advResetConfirmBtn: '確認恢復？',
      advResetCancelBtn: '取消',
      advResetDone: '已恢復預設設定',
      advDiagLabel: '狀態摘要',
      advDiagDesc: '檢視目前外掛語言、模組開關與執行狀態',
      advDiagCopyBtn: '複製狀態資訊',
      advDiagCopied: '已複製狀態資訊',
      advDiagModeDrawer: '側邊抽屜',
      advDiagModeNative: '設定面板',
      advDiagModePrism: '內嵌面板',
      advDiagModeNone: '背景執行',
      advStorageLabel: "本機資料檢查",
      advStorageDesc: '唯讀檢視本機會話快取佔用大小與數量',
      advStorageAuditBtn: '開始檢查',
      advStorageScanning: '檢查中…',
      advStorageCopyCmdBtn: '複製備份指令',
      advStorageCopiedCmd: '已複製指令',
      advStorageOffline: '背景服務未連線，無法在介面內檢查',
      advStorageIdleHint: '點擊「開始檢查」檢視本機快取佔用（唯讀）',
      advStorageSummary: '總計 {total}（{files} 檔案）· 會話紀錄 {sessions} · 對話 {convs} · 資料庫 {wal} · 殘留項 {orphans}',
      hudNovSpecLock: '規劃寫鎖中',
      hudNovVerifyBlocked: '校驗已攔截',
      hudNovVerifyFail: '校驗未通過',
      hudNovMemDrift: '記憶待核對 {n}',
      hudNovAwaiting: '待確認 {n}',
      hudNovGuardBlocked: '護盾攔截 {n}',
      hudNovGuardConfirm: '需確認 {n}',
      hudNovHealth: '健康分 {n}',
      advStorageWalSafe: '閒置',
      advStorageWalActive: '讀寫中',
      cardExportMdBtn: '匯出',
      cardQuotaHealthy: '充裕',
      cardQuotaTight: '餘量偏緊',
      cardQuotaLow: '額度偏低',
      convExportChatLabel: '匯出目前對話',
      convExportChatDesc: '下載脫敏後的目前會話 Markdown 存檔。',
      cardChipQueue: '排隊 {n}',
      plSelQuoteBtn: '引用追問',
      plSelTplBtn: '套用範本',
      plCtxCopySel: '複製選取文字',
      plCtxQuoteSel: '引用至輸入框',
      plCtxUseTpl: '送入提示詞範本…',
      plCtxCompactFocus: '填入 /compact 聚焦此段',
      plCtxBtw: '/btw 側邊快問',
      plCtxPlan: '/plan 切入規劃模式',
      plCtxOpenPalette: '開啟提示詞庫…',
      plCtxDraftBusy: '輸入框已有草稿，請先送出或清空',
      plCtxCopyPath: '複製檔案路徑',
      plCtxInsertAt: '插入 @路徑引用',
      rewindBtnTitle: '輪次恢復選項（壓縮 / 交接 / 回滾）',
      rewindNovFiles: '回滾檔案至此輪前（agy-NOV）',
      rewindCompactFocus: '填入 /compact 聚焦此輪',
      rewindCopyHandoff: '複製截至此輪的新會話交接稿',
      scSettingsDrawer: '開啟/關閉全域設定抽屜',
      scShortcutSheet: '開啟/關閉快速鍵速查浮層',
      scPromptPalette: '開啟提示詞庫與指令面板',
      scSlashSlash: '空輸入框輸入 // 速喚提示詞庫',
      scSlashSlashKey: '// (空輸入框)',
      scTurnJump: '上一輪 / 下一輪對話跳轉',
      scOutlineSearch: '本會話大綱即時搜尋',
      scBookmarkVault: '開啟跨會話書籤檔案庫',
      scSentHistory: '空框翻閱最近已發提示詞歷史',
      autoAcceptLabel: "自動確認",
      autoAcceptDesc: '開啟後自動放行安全範圍的操作，刪除或系統級高危指令一律需手動確認',
      autoAcceptReadonly: '唯讀安全',
      autoAcceptDevFlow: '研發日常',
      autoAcceptDryRun: "試執行",
      autoAcceptOffHint: '目前已關閉',
      themeLabel: "主題",
      themeDesc: '選擇深色、淺色或風格皮膚，切換後立即生效',
      themeLookLabel: "外觀方案",
      themeLookDesc: '一鍵切換整套配色、氣泡質感、圓角與動效',
      themePairActiveHint: '已自動配對：{name}',
      themeNativeRestore: "恢復應用程式預設主題",
      lookPrismObsidian: '黑曜光學',
      lookClaudeWarm: '暖炭書房',
      lookDaylightStudio: '白晝晶透',
      lookMatchaNote: '抹茶手帳',
      lookPhantomPop: '怪盜波普',
      lookDoodleInk: '線稿手繪',
      lookPixelGeek: '復古像素',
      lookAuroraLiquid: '極光液態',
      themeNative: '原生',
      themeObsidianPrism: '黑曜深空',
      themeWarmBasalt: '暖炭玄岩',
      themeMidnight: '午夜墨藍',
      themeNord: '北歐冰霜',
      themeOled: '純黑 OLED',
      themeTokyoNight: '東京之夜',
      themeCatppuccin: '摩卡可可',
      themeCrystalDay: '白晝冷晶',
      themeWarmPaper: '暖白畫冊',
      themeRoseDawn: '玫瑰晨曦',
      themeMatchaJournal: '抹茶手帳',
      themePhantomCrimson: '怪盜猩紅',
      themeDoodleSketch: '線稿素描',
      themePixelTerminal: '像素終端',
      themeAuroraGlass: '極光玻璃',
      themeAccentLabel: '按鈕與高光色',
      themeAccentDesc: '全域主按鈕、連結與聚焦高光色（自動適配深淺對比度）',
      accentFollow: '跟隨主題',
      accentCobalt: '鈷藍',
      accentIris: '鳶尾紫',
      accentAmber: '琥珀金',
      accentEmerald: '翡翠綠',
      accentRose: '玫瑰紅',
      accentMono: '銀鈦單色',
      themeSurfaceLabel: '卡片質感、圓角與間距',
      themeSurfaceDesc: '調整對話卡片樣式、邊角圓度與閱讀行距',
      themeSubSurface: '卡片質感',
      themeSubCorners: '邊角圓度',
      themeSubDensity: '對話間距',
      surfaceClean: '清爽原態',
      surfaceSmoked: '黑曜切面',
      surfacePaper: '紙墨手帳',
      surfaceGlass: '極光輕玻璃',
      cornerSharp: '銳利',
      cornerBalanced: '均衡',
      cornerSoft: '柔和',
      cornerPill: '圓潤',
      themeFontMotionLabel: '字型與閱讀動效',
      themeFontMotionDesc: '程式碼與正文字型、回覆文字漸顯、游標平滑與底部微光',
      themeSubCodeFont: '程式碼字型',
      themeSubChatFont: '聊天字型',
      chatFontDefault: '預設正文',
      chatFontSystem: '系統無襯線',
      chatFontPingfang: '蘋方/正黑',
      chatFontNoto: '思源黑體',
      chatFontSerif: '優雅襯線',
      themeSubMotion: '輔助效果',
      themeSubGlow: '底部微光',
      codeFontDefault: '預設等寬',
      codeFontJetbrains: 'JetBrains',
      codeFontCascadia: 'Cascadia',
      codeFontFira: 'Fira Code',
      codeFontSfmono: 'SF Mono',
      codeFontSarasa: '更紗黑體',
      themeLigatures: '程式碼連字',
      themeStreamFade: '回覆文字漸顯',
      themeSmoothCaret: '平滑游標',
      themeGlowOff: '關',
      themeGlowSubtle: '柔和',
      themeGlowVivid: '明顯',
      themeConflictPolicyLabel: '外部主題衝突處理',
      themeCjk: '中文字型最佳化',
      densityCompact: '緊湊',
      densityBalanced: '均衡',
      densityComfortable: '舒展',
      quotaLabel: "額度顯示與提醒",
      quotaDesc: '統計 5 小時與每週剩餘額度，限流時給出提醒',
      quotaOffHint: '目前已關閉',
      novConnectedMeta: 'v{ver} · 預設 {preset}',
      novRefreshBtn: '重新整理',
      novPresetLabel: 'agy-NOV 場景預設',
      novPresetDesc: '一鍵切換常用能力組合',
      novModulesLabel: '功能開關',
      novModulesDesc: '直接開關 agy-NOV 各項能力',
      novPrivacyOffline: '本機',
      novPrivacyNetwork: '按需連網',
      novToolsBadge: '{n} 工具',
      novSynergyTitle: '聯動建議',
      novSynergyEmpty: '目前搭配協調，暫無補充建議',
      novPromoTitle: '推薦搭配 agy-NOV',
      novPromoDesc: "安裝 agy-NOV 後，可使用變更審查、檔案快照和工作區用量。",
      novPromoCopyBtn: '複製指令',
      novPromoCopiedBtn: '已複製 ✓',
      modThoughtTranslate: '思考過程與標題翻譯',
      modDescThoughtTranslate: '按需開啟，支援機器翻譯、本機模型或自訂大模型介面',
      thoughtAdvSummary: "思考過程與標題翻譯",
      thoughtPrivacyHint: '預設關閉；僅本機轉發待譯文字，金鑰僅存於本機，不會隨設定匯出。',
      thoughtEngineLabel: "翻譯方式",
      thoughtEngineMt: "機器翻譯",
      thoughtEngineOpenai: 'OpenAI 相容',
      thoughtEngineAnthropic: 'Anthropic',
      thoughtEngineGemini: 'Gemini',
      thoughtEngineOllama: '本機 Ollama',
      thoughtTriggerLabel: '觸發與顯示',
      thoughtTriggerAuto: '自動翻譯',
      thoughtTriggerManual: "點擊時翻譯",
      thoughtViewBilingual: "原文與譯文",
      thoughtViewTranslated: "只顯示譯文",
      thoughtTitlesToggle: '翻譯側欄標題',
      thoughtProviderLabel: '模型與端點設定',
      thoughtToolsLabel: '連線與快取',
      thoughtBaseUrlPh: '自訂端點網址（留空用預設）',
      thoughtModelPh: '模型名稱（如 gpt-4o-mini / deepseek-chat / qwen2.5:7b）',
      thoughtApiKeyPh: '輸入 API Key（留空保持已存金鑰）',
      thoughtKeyStored: "已儲存金鑰。",
      thoughtSaveBtn: "儲存",
      thoughtClearKeyBtn: "移除金鑰",
      thoughtTestBtn: '測試連線',
      thoughtStyleLabel: '譯文風格',
      thoughtStyleTech: "保留技術細節",
      thoughtStyleConcise: "簡潔",
      thoughtClearCacheBtn: "清除翻譯快取",
      thoughtCacheCleared: '已清空翻譯快取',
      thoughtSavedOk: '已儲存翻譯設定',
      thoughtOfflineErr: '背景服務未就緒，請安裝或重啟外掛後再試',
    },
    en: {
      foldBrand: 'agy-Sag',
      tabOverview: 'Overview',
      tabUi: 'UI',
      tabConversation: 'Chat',
      tabGuard: 'Guard',
      tabNov: 'agy-NOV',
      tabAdvanced: 'Advanced',
      searchPlaceholder: 'Search settings…',
      searchEmpty: 'No matching settings found',
      searchClear: 'Clear',
      presetLabel: "Presets",
      presetDesc: 'Switch common feature sets while keeping your chosen or disabled theme',
      presetEssential: "Recommended",
      presetI18nOnly: "Interface translation only",
      presetPower: "More features",
      presetFullAuto: "All features, including auto-approval",
      presetCustomTag: 'Custom',
      drawerTitle: 'agy-Sag Settings',
      drawerClose: 'Close',
      groupUi: "Appearance and language",
      groupConversation: 'Conversation',
      groupGuard: "Alerts and approvals",
      goToSettings: 'Settings →',
      hostI18nLabel: "Interface language",
      hostI18nAuto: 'Auto Detect',
      hostI18nOrig: 'English (Original)',
      customPackLabel: "Custom translations",
      customPackDesc: 'Import or edit JSON dictionary overrides (≤256KB / 2000 exact / 50 patterns)',
      customPackImportBtn: 'Import JSON',
      customPackEditBtn: 'Edit JSON',
      customPackHideBtn: 'Hide Editor',
      customPackApplyBtn: 'Apply',
      customPackExportBtn: 'Export Custom Pack',
      customPackMissingBtn: 'Export Missing Template',
      customPackMissingTip: 'Enable "Collect Missing" first',
      customPackCollectBtn: 'Collect Missing',
      customPackClearBtn: 'Clear Custom Packs',
      customPackPlaceholder: '{"locale":"zh-CN","exact":{"Settings":"Custom Settings"},"patterns":[]}',
      customPackApplied: 'Imported {exact} exact / {patterns} patterns ({locale})',
      customPackCleared: 'Cleared all custom language packs',
      customPackEmpty: 'No custom language pack to export',
      customPackExported: 'Exported custom pack ({locale}) and copied to clipboard',
      customPackMissingExported: 'Exported missing phrases template ({count}) and copied to clipboard',
      modHostI18n: 'Native UI Translation',
      modPromptQueue: 'Prompt Queue',
      modPromptLibrary: 'Prompt Library',
      modSafeAutoAccept: 'Safe Auto-Accept',
      modThemeStudio: 'Theme & Typography',
      modReadingNav: 'Reading Navigation',
      modQuotaPulse: 'Quota Pulse',
      modCompactGuard: 'Auto-Compact Guard',
      modPrecompactExport: 'Pre-Compact Export',
      modDescHostI18n: '10-language live host UI translation skipping code blocks, slash commands & chat text',
      modDescPromptQueue: 'Queue follow-up prompts while streaming and dispatch smoothly when idle',
      modDescPromptLibrary: 'Ctrl/Cmd+Alt+P command palette for slash shortcuts, {{var}} snippets & read-only agy-NOV templates',
      modDescReadingNav: 'Auto-fold long code blocks with sticky copy bar, Alt+↑/↓ turn jumps & mini turn rail',
      uiReadingCollapseLabel: 'Code Fold Threshold',
      uiReadingCollapseDesc: 'Automatically fold conversation code blocks longer than this many lines',
      plTriggerBtn: '⌘ Prompts',
      plTriggerTitle: 'Open Prompt Library (Ctrl/Cmd+Alt+P)',
      plBackBtn: '← Back',
      plInsertBtn: 'Insert into Composer',
      plModeAppend: 'Mode: Append to Draft',
      plModeReplace: 'Mode: Replace Draft',
      plNewSnippetTitle: 'New Custom Snippet',
      plEditSnippetTitle: 'Edit Custom Snippet',
      plTitlePlaceholder: 'Snippet title (required, ≤80 chars)',
      plDescPlaceholder: 'Short description (optional)',
      plTagsPlaceholder: 'Comma-separated tags (e.g. review, debug)',
      plBodyPlaceholder: 'Prompt body with optional {{variable=default}} placeholders',
      plSaveBtn: 'Save Snippet',
      plEditBtn: 'Edit',
      plDeleteBtn: 'Delete',
      plBadgeSlash: 'Slash',
      plBadgeBuiltin: 'Template',
      plBadgeUser: 'Custom',
      convPlAdvSummary: "Prompt library",
      convPlOpenBtn: "Open prompt library",
      convPlExportBtn: 'Export Snippets JSON',
      convPlImportBtn: 'Validate & Import Snippets',
      convPlImportPlaceholder: '{"snippets":[{"title":"Review","body":"Review {{target}}"}]}',
      convPlExportDone: 'Exported & copied custom snippets JSON ({n})',
      convPlImportOk: 'Imported {count} snippet(s) ({total} total)',
      convPlImportErr: 'Invalid snippets JSON',
      convPlCountBadge: '{user} custom · {nov} from NOV',
      modDescSafeAutoAccept: 'Auto-approve safe read-only steps while always blocking high-risk commands',
      modDescThemeStudio: '15 dark/light/stylized skins, layout spacing, fonts & motion',
      modDescQuotaPulse: 'Show remaining 5h & weekly quota and rate-limit countdowns',
      modDescCompactGuard: 'Automatically run /compact before hitting context limits with recovery bar',
      modDescPrecompactExport: 'Export the conversation as a redacted Markdown file',
      themeCompactSidebarLabel: 'Compact Sidebar',
      themeCompactSidebarDesc: 'Tighter sidebar rows to show more conversations',
      themeWideReadableLabel: 'Wide Readable Layout',
      themeWideReadableDesc: 'Widen chat reading container for long code & diffs',
      themeCustomCssLabel: "Custom styles",
      themeCustomCssPlaceholder: '/* Enter custom CSS (max 8192 chars, external links blocked) */',
      themeCustomCssApply: 'Apply CSS',
      themeCustomCssClear: 'Clear CSS',
      themeCustomCssApplied: 'Sanitized custom CSS applied',
      customPackAdvSummary: 'Custom Packs & Missing Phrase Collector',
      cfgModeCountdown: 'Auto (3s)',
      convDraftCount: '{n} drafts',
      convThresholdsDesc: 'Configure /compact threshold, trigger mode & focus directives',
      convQueueLabel: 'Prompt Queue Status',
      convQueueDesc: 'Queue follow-up prompts while streaming; dispatches smoothly when idle',
      convBookmarksLabel: 'Turn Bookmarks & Vault',
      convBookmarksDesc: 'Press Ctrl/Cmd+Shift+B to search & export starred turns across sessions',
      convOpenVaultBtn: 'Open Bookmark Vault',
      convDraftDesc: 'Protects unsent drafts for 7 days across reloads and tab switches',
      guardWatchdogDesc: 'Alerts when AI response stalls for too long',
      guardRadarDesc: 'Choose which chat states send a notification.',
      guardAudioLabel: 'Chime and spoken alerts',
      guardAudioDesc: 'Plays locally only when the window is in the background, with zero network calls',
      guardAudioOff: 'Off',
      guardAudioChime: 'Chime',
      guardAudioTts: 'Local TTS',
      guardAudioBoth: 'Chime + TTS',
      guardAudioTestBtn: 'Test',
      guardQuietPlaceholder: 'Quiet hours, e.g. 22:00-08:00 (blank to disable)',
      guardQuietClear: 'Clear',
      guardAutoAcceptAdvSummary: 'Custom Allow Rules (high-risk commands stay blocked)',
      guardAutoAcceptCustomLabel: 'Custom Allow Regex (1 per line)',
      guardAutoAcceptCustomApply: 'Save Rules',
      guardAutoAcceptCustomSaved: 'Saved {n} custom allow pattern(s)',
      guardQuotaAdvSummary: 'Local Usage Alert Thresholds',
      guardQuota5hLabel: '5h Alert Threshold',
      guardQuota7dLabel: 'Weekly Alert Threshold',
      advExportLabel: 'Export Config',
      advExportDesc: 'Download & copy your current agy-Sag settings',
      advExportBtn: 'Export Settings',
      advExportDone: 'Exported & copied settings',
      advImportLabel: 'Import Config',
      advImportDesc: 'Paste or pick config file; applied immediately after validation',
      advImportApplyBtn: 'Validate & Import',
      advImportPlaceholder: '{"compactThreshold":80,"modules":{"hostI18n":true}}',
      advImportOk: 'Imported configuration applied',
      advImportErr: 'Invalid configuration JSON',
      advResetLabel: 'Reset to Defaults',
      advResetDesc: 'Restore factory recommended defaults (preserves bookmarks & custom packs)',
      advResetBtn: 'Reset Defaults',
      advResetConfirmBtn: 'Confirm Reset?',
      advResetCancelBtn: 'Cancel',
      advResetDone: 'Restored default settings',
      advDiagLabel: 'Status Summary',
      advDiagDesc: 'View current language, active features & connection status',
      advDiagCopyBtn: 'Copy Status Info',
      advDiagCopied: 'Copied status info',
      advDiagModeDrawer: 'Drawer',
      advDiagModeNative: 'Settings Panel',
      advDiagModePrism: 'Embedded',
      advDiagModeNone: 'Background',
      advStorageLabel: "Local data check",
      advStorageDesc: 'Read-only check of local conversation storage usage and counts.',
      advStorageAuditBtn: 'Audit Storage',
      advStorageScanning: 'Scanning…',
      advStorageCopyCmdBtn: 'Copy Backup Command',
      advStorageCopiedCmd: 'Command Copied',
      advStorageOffline: 'Background service unavailable — unable to scan in UI',
      advStorageIdleHint: 'Click "Audit Storage" to inspect local cache usage (read-only)',
      advStorageSummary: 'Total {total} ({files} files) · {sessions} sessions · {convs} chats · DB {wal} · {orphans} leftover',
      hudNovSpecLock: 'Spec Lock',
      hudNovVerifyBlocked: 'Verify blocked',
      hudNovVerifyFail: 'Verify fail',
      hudNovMemDrift: 'Mem drift {n}',
      hudNovAwaiting: 'Awaiting {n}',
      hudNovGuardBlocked: 'Guard blocked {n}',
      hudNovGuardConfirm: 'Guard confirm {n}',
      hudNovHealth: 'Health {n}',
      advStorageWalSafe: 'Idle',
      advStorageWalActive: 'In Use',
      cardExportMdBtn: 'Export',
      cardQuotaHealthy: 'Healthy',
      cardQuotaTight: 'Running Low',
      cardQuotaLow: 'Low Quota',
      convExportChatLabel: 'Export Current Chat',
      convExportChatDesc: 'Download a redacted Markdown copy of this conversation.',
      cardChipQueue: '{n} queued',
      plSelQuoteBtn: 'Quote',
      plSelTplBtn: 'Use Template',
      plCtxCopySel: 'Copy selection',
      plCtxQuoteSel: 'Quote into composer',
      plCtxUseTpl: 'Fill into Prompt Template…',
      plCtxCompactFocus: 'Fill /compact focusing on this',
      plCtxBtw: '/btw Ask side question',
      plCtxPlan: '/plan Switch to planning',
      plCtxOpenPalette: 'Open Prompt Library…',
      plCtxDraftBusy: 'Composer has an unsent draft; send or clear it first',
      plCtxCopyPath: 'Copy file path',
      plCtxInsertAt: 'Insert @file reference',
      rewindBtnTitle: 'Turn recovery options (Compact / Handoff / Rollback)',
      rewindNovFiles: 'Rollback files before this turn (agy-NOV)',
      rewindCompactFocus: 'Fill /compact focusing on this turn',
      rewindCopyHandoff: 'Copy handoff brief up to this turn',
      scSettingsDrawer: 'Toggle Settings Drawer',
      scShortcutSheet: 'Toggle Keyboard Shortcuts Sheet',
      scPromptPalette: 'Open Prompt Library & Command Palette',
      scSlashSlash: 'Quick-open Prompt Library from empty composer',
      scSlashSlashKey: '// (empty composer)',
      scTurnJump: 'Jump to previous / next user turn',
      scOutlineSearch: 'Search turns in current conversation outline',
      scBookmarkVault: 'Open Cross-Session Bookmark Vault',
      scSentHistory: 'Cycle recent sent prompts in empty composer',
      autoAcceptLabel: "Auto-approval",
      autoAcceptDesc: 'Automatically approves safe steps while requiring confirmation for destructive actions',
      autoAcceptReadonly: 'Read-only Safe',
      autoAcceptDevFlow: 'Dev Flow',
      autoAcceptDryRun: "Test mode",
      autoAcceptOffHint: 'Currently OFF',
      themeLabel: "Themes",
      themeDesc: 'Choose a dark, light, or stylized skin — applies immediately',
      themeLookLabel: "Appearance presets",
      themeLookDesc: 'Apply matching skin, surface, corners, accent & motion together',
      themePairActiveHint: 'Auto-paired: {name}',
      themeNativeRestore: "Restore the app theme",
      lookPrismObsidian: 'Obsidian Optics',
      lookClaudeWarm: 'Warm Study',
      lookDaylightStudio: 'Daylight Crystal',
      lookMatchaNote: 'Matcha Journal',
      lookPhantomPop: 'Phantom Pop',
      lookDoodleInk: 'Doodle Ink',
      lookPixelGeek: 'Pixel Terminal',
      lookAuroraLiquid: 'Aurora Liquid',
      themeNative: 'Native',
      themeObsidianPrism: 'Obsidian Dark',
      themeWarmBasalt: 'Warm Basalt',
      themeMidnight: 'Midnight Ink',
      themeNord: 'Nord Frost',
      themeOled: 'OLED Pure',
      themeTokyoNight: 'Tokyo Night',
      themeCatppuccin: 'Catppuccin Mocha',
      themeCrystalDay: 'Crystal Day',
      themeWarmPaper: 'Warm Paper',
      themeRoseDawn: 'Rosé Dawn',
      themeMatchaJournal: 'Matcha Journal',
      themePhantomCrimson: 'Phantom Crimson',
      themeDoodleSketch: 'Doodle Sketch',
      themePixelTerminal: 'Pixel Terminal',
      themeAuroraGlass: 'Aurora Glass',
      themeAccentLabel: 'Buttons & Highlight Color',
      themeAccentDesc: 'Primary buttons, links & focus rings (auto-tuned for dark/light contrast)',
      accentFollow: 'Theme Default',
      accentCobalt: 'Cobalt',
      accentIris: 'Iris',
      accentAmber: 'Amber',
      accentEmerald: 'Emerald',
      accentRose: 'Rose',
      accentMono: 'Titanium Mono',
      themeSurfaceLabel: 'Card Style, Corners & Spacing',
      themeSurfaceDesc: 'Message bubble style, corner roundness & reading line spacing',
      themeSubSurface: 'Card style',
      themeSubCorners: 'Corners',
      themeSubDensity: 'Spacing',
      surfaceClean: 'Clean Native',
      surfaceSmoked: 'Smoked Facets',
      surfacePaper: 'Paper & Ink',
      surfaceGlass: 'Aurora Glass',
      cornerSharp: 'Sharp',
      cornerBalanced: 'Balanced',
      cornerSoft: 'Soft',
      cornerPill: 'Pill',
      themeFontMotionLabel: 'Fonts & Motion',
      themeFontMotionDesc: 'Code & chat fonts, smooth reply reveal, caret & edge glow',
      themeSubCodeFont: 'Code Font',
      themeSubChatFont: 'Chat Font',
      chatFontDefault: 'Default',
      chatFontSystem: 'System Sans',
      chatFontPingfang: 'PingFang/CJK',
      chatFontNoto: 'Noto Sans',
      chatFontSerif: 'Serif',
      themeSubMotion: 'Motion Toggles',
      themeSubGlow: 'Bottom Glow',
      codeFontDefault: 'Default Mono',
      codeFontJetbrains: 'JetBrains',
      codeFontCascadia: 'Cascadia',
      codeFontFira: 'Fira Code',
      codeFontSfmono: 'SF Mono',
      codeFontSarasa: 'Sarasa SC',
      themeLigatures: 'Ligatures',
      themeStreamFade: 'Smooth reply reveal',
      themeSmoothCaret: 'Smooth Caret',
      themeGlowOff: 'Off',
      themeGlowSubtle: 'Subtle',
      themeGlowVivid: 'Vivid',
      themeConflictPolicyLabel: 'External Theme Policy',
      themeCjk: 'CJK Font Tuning',
      densityCompact: 'Compact',
      densityBalanced: 'Balanced',
      densityComfortable: 'Comfortable',
      quotaLabel: "Quota and alerts",
      quotaDesc: 'Show 5h/weekly remaining quota and rate-limit warnings',
      quotaOffHint: 'Currently OFF',
      novConnectedMeta: 'v{ver} · preset {preset}',
      novRefreshBtn: 'Refresh',
      novPresetLabel: 'agy-NOV Presets',
      novPresetDesc: 'Switch agy-NOV tool sets in one click',
      novModulesLabel: 'Feature Switches',
      novModulesDesc: 'Toggle agy-NOV modules on demand',
      novPrivacyOffline: 'Local',
      novPrivacyNetwork: 'On-Demand',
      novToolsBadge: '{n} tools',
      novSynergyTitle: 'Synergy Suggestions',
      novSynergyEmpty: 'Active features are well paired with no extra suggestions',
      novPromoTitle: 'Pair with agy-NOV',
      novPromoDesc: "Install agy-NOV for change review, file snapshots, and workspace usage.",
      novPromoCopyBtn: 'Copy Command',
      novPromoCopiedBtn: 'Copied ✓',
      modThoughtTranslate: 'Thought & Title Translation',
      modDescThoughtTranslate: 'Optional: translate thinking blocks and sidebar titles via MT, Ollama, or custom model API',
      thoughtAdvSummary: "Translate thinking and titles",
      thoughtPrivacyHint: 'Off by default. API keys are stored locally only and excluded from config exports.',
      thoughtEngineLabel: "Translation method",
      thoughtEngineMt: "Machine translation",
      thoughtEngineOpenai: 'OpenAI-Compatible',
      thoughtEngineAnthropic: 'Anthropic',
      thoughtEngineGemini: 'Gemini',
      thoughtEngineOllama: 'Local Ollama',
      thoughtTriggerLabel: 'Trigger & Display Mode',
      thoughtTriggerAuto: 'Auto Translate',
      thoughtTriggerManual: "Translate on click",
      thoughtViewBilingual: "Original and translation",
      thoughtViewTranslated: "Translation only",
      thoughtTitlesToggle: 'Translate Sidebar Titles',
      thoughtProviderLabel: 'Model & Endpoint Settings',
      thoughtToolsLabel: 'Connection & Cache',
      thoughtBaseUrlPh: 'Custom Base URL / Endpoint (leave blank for default)',
      thoughtModelPh: 'Model ID (e.g. gpt-4o-mini / deepseek-chat / qwen2.5:7b)',
      thoughtApiKeyPh: 'API Key (leave blank to keep stored key)',
      thoughtKeyStored: "A key is saved.",
      thoughtSaveBtn: "Save",
      thoughtClearKeyBtn: "Remove key",
      thoughtTestBtn: 'Test Connection',
      thoughtStyleLabel: 'Style Preset',
      thoughtStyleTech: "Preserve technical detail",
      thoughtStyleConcise: "Concise",
      thoughtClearCacheBtn: "Clear translation cache",
      thoughtCacheCleared: 'Local translation cache cleared',
      thoughtSavedOk: 'Settings saved locally',
      thoughtOfflineErr: 'Background service unavailable — restart plugin and retry',
    },
  };

  const STATUS_KEYS = 'title five week remain reset unknown limited waiting context auto details compact restart keep append cancel draft attachments failed follow estimate user reply tools updated observed local activity elapsed settings contextName saved bookmarks stale'.split(' ');
  const STATUS_COPY = {
    "zh-CN": "额度与上下文|5 小时额度|每周额度|剩余 {pct}%|{time}后重置|暂无数据|已达限额|等待更新|上下文已用 {pct}%|达到 {pct}% 时压缩|用量详情|压缩对话|带摘要开启新对话|保留草稿|附上草稿文字|取消|当前输入框有草稿。|请先处理输入框中的附件。|操作未完成，请检查当前对话。|跟随当前模型|预计还能进行约 {n} 轮|提问|回复|代码与工具|更新于 {time}|来自界面提示|本机用量估算|{sessions} 个对话，{steps} 步|上次回复耗时 {time}|设置|上下文|已保存草稿|书签|已过期",
    "zh-TW": "額度與上下文|5 小時額度|每週額度|剩餘 {pct}%|{time}後重設|暫無資料|已達上限|等待更新|上下文已用 {pct}%|達到 {pct}% 時壓縮|用量詳情|壓縮對話|帶摘要開啟新對話|保留草稿|附上草稿文字|取消|目前輸入框有草稿。|請先處理輸入框中的附件。|操作未完成，請檢查目前的對話。|跟隨目前模型|預計還能進行約 {n} 輪|提問|回覆|程式碼與工具|更新於 {time}|來自介面提示|本機用量估算|{sessions} 個對話，{steps} 步|上次回覆耗時 {time}|設定|上下文|已儲存草稿|書籤|已過期",
    "en": "Quota and context|5-hour quota|Weekly quota|{pct}% remaining|Resets in {time}|No data|Limit reached|Waiting for update|Context {pct}% used|Compact at {pct}%|Usage details|Compact chat|New chat with summary|Keep draft|Carry draft text|Cancel|There’s a draft in this chat.|Handle the attachments in the input box first.|Couldn’t complete the action. Check this chat.|Follow current model|About {n} turns left|Prompts|Replies|Code and tools|Updated {time}|From an app notice|Local usage estimate|{sessions} chats, {steps} steps|Last reply took {time}|Settings|Context|Draft saved|Bookmarks|Stale",
    "ja": "利用枠とコンテキスト|5 時間の利用枠|週間利用枠|残り {pct}%|{time}後にリセット|データなし|上限に達しました|更新待ち|コンテキスト使用率 {pct}%|{pct}% で圧縮|使用状況の詳細|会話を圧縮|要約付きで新しい会話|下書きを残す|下書きを引き継ぐ|キャンセル|入力欄に下書きがあります。|入力欄の添付ファイルを先に確認してください。|操作を完了できませんでした。会話を確認してください。|現在のモデルに従う|残り約 {n} ターン|質問|回答|コードとツール|更新 {time}|アプリの通知から|端末での使用量の推定|{sessions} 件の会話、{steps} ステップ|前回の応答時間 {time}|設定|コンテキスト|下書きを保存済み|ブックマーク|古いデータ",
    "ko": "할당량 및 컨텍스트|5시간 할당량|주간 할당량|{pct}% 남음|{time} 후 초기화|데이터 없음|한도에 도달함|업데이트 대기 중|컨텍스트 {pct}% 사용|{pct}%에서 압축|사용량 상세 정보|대화 압축|요약과 함께 새 대화|초안 유지|초안 텍스트 가져가기|취소|입력란에 초안이 있습니다.|입력란의 첨부 파일을 먼저 확인하세요.|작업을 완료하지 못했습니다. 대화를 확인하세요.|현재 모델 따르기|약 {n}회 남음|질문|응답|코드 및 도구|{time}에 업데이트됨|앱 알림 기준|기기 내 사용량 추정|대화 {sessions}개, {steps}단계|마지막 응답에 {time} 소요|설정|컨텍스트|초안 저장됨|북마크|오래됨",
    "es": "Cuota y contexto|Cuota de 5 horas|Cuota semanal|Queda el {pct}%|Se restablece en {time}|Sin datos|Límite alcanzado|Esperando actualización|Contexto usado: {pct}%|Compactar al {pct}%|Detalles de uso|Compactar conversación|Nueva conversación con resumen|Conservar borrador|Llevar el texto del borrador|Cancelar|Hay un borrador en esta conversación.|Revisa primero los archivos adjuntos.|No se pudo completar la acción. Revisa la conversación.|Seguir el modelo actual|Quedan unos {n} turnos|Preguntas|Respuestas|Código y herramientas|Actualizado a las {time}|Según un aviso de la aplicación|Estimación de uso local|{sessions} chats, {steps} pasos|La última respuesta tardó {time}|Ajustes|Contexto|Borrador guardado|Marcadores|Desactualizado",
    "fr": "Quota et contexte|Quota de 5 heures|Quota hebdomadaire|{pct}% restant|Réinitialisation dans {time}|Aucune donnée|Limite atteinte|En attente de mise à jour|Contexte utilisé à {pct}%|Compacter à {pct}%|Détails d’utilisation|Compacter la conversation|Nouvelle conversation avec résumé|Conserver le brouillon|Emporter le texte du brouillon|Annuler|Cette conversation contient un brouillon.|Vérifiez d’abord les pièces jointes.|Action impossible. Vérifiez la conversation.|Suivre le modèle actuel|Environ {n} tours restants|Questions|Réponses|Code et outils|Mis à jour à {time}|D’après un avis de l’application|Estimation d’utilisation locale|{sessions} échanges, {steps} étapes|Dernière réponse en {time}|Paramètres|Contexte|Brouillon enregistré|Favoris|Obsolète",
    "de": "Kontingent und Kontext|5-Stunden-Kontingent|Wochenkontingent|{pct}% verbleibend|Zurücksetzung in {time}|Keine Daten|Limit erreicht|Warten auf Aktualisierung|Kontext zu {pct}% belegt|Bei {pct}% komprimieren|Nutzungsdetails|Chat komprimieren|Neuer Chat mit Zusammenfassung|Entwurf behalten|Entwurfstext übernehmen|Abbrechen|In diesem Chat gibt es einen Entwurf.|Prüfe zuerst die Anhänge.|Aktion fehlgeschlagen. Prüfe den Chat.|Aktuelles Modell verwenden|Noch etwa {n} Runden|Fragen|Antworten|Code und Werkzeuge|Aktualisiert um {time}|Aus einem App-Hinweis|Lokale Nutzungsschätzung|{sessions} Chats, {steps} Schritte|Letzte Antwort dauerte {time}|Einstellungen|Kontext|Entwurf gespeichert|Lesezeichen|Veraltet",
    "ru": "Квота и контекст|Квота на 5 часов|Недельная квота|Осталось {pct}%|Сброс через {time}|Нет данных|Лимит достигнут|Ожидание обновления|Использовано {pct}% контекста|Сжимать при {pct}%|Сведения об использовании|Сжать чат|Новый чат с кратким итогом|Сохранить черновик|Перенести текст черновика|Отмена|В этом чате есть черновик.|Сначала проверьте вложения.|Действие не выполнено. Проверьте чат.|Текущая модель|Осталось около {n} ходов|Вопросы|Ответы|Код и инструменты|Обновлено в {time}|Из уведомления приложения|Локальная оценка использования|Чатов: {sessions}, шагов: {steps}|Последний ответ занял {time}|Настройки|Контекст|Черновик сохранён|Закладки|Устарело",
    "pt-BR": "Cota e contexto|Cota de 5 horas|Cota semanal|Restam {pct}%|Reinicia em {time}|Sem dados|Limite atingido|Aguardando atualização|Contexto: {pct}% usado|Compactar em {pct}%|Detalhes de uso|Compactar conversa|Nova conversa com resumo|Manter rascunho|Levar o texto do rascunho|Cancelar|Há um rascunho nesta conversa.|Verifique primeiro os anexos.|Não foi possível concluir a ação. Verifique a conversa.|Seguir o modelo atual|Restam cerca de {n} turnos|Perguntas|Respostas|Código e ferramentas|Atualizado às {time}|De um aviso do aplicativo|Estimativa de uso local|{sessions} conversas, {steps} etapas|A última resposta levou {time}|Configurações|Contexto|Rascunho salvo|Favoritos|Desatualizado",
  };
  const STATUS_EXTRA_KEYS = 'closeBtn compactSettings noQuotaData windowEmpty localQuotaTurns lensHint turnShareChip autoOff autoConfirm autoFill autoCountdown'.split(' ');
  const STATUS_EXTRA_COPY = {
    en: 'Close|Compact settings|Model quota not reported yet; counting turns locally|Not reported|Local record · 5h: {t5h}/{l5h} turns · 7d: {t7d}/{l7d} turns|Page character share (separate from model context limit)|Turn {n} · ~{pct}% of page|Auto-compact is off|Confirm prompt at {pct}%|Prefill /compact at {pct}%|3s countdown at {pct}%',
    'zh-CN': '关闭|压缩设置|暂未读到模型额度（当前按本地轮次统计）|暂未提供|本机记录 · 5 小时 {t5h}/{l5h} 轮 · 7 天 {t7d}/{l7d} 轮|本页文字分布（按字符估算，不同于模型容量）|第 {n} 轮 · 约 {pct}%|自动压缩已关闭|达到 {pct}% 时出条确认|达到 {pct}% 时仅填入 /compact|达到 {pct}% 时 3 秒倒计时压缩',
    'zh-TW': '關閉|壓縮設定|暫未讀到模型額度（目前依本機輪次統計）|暫未提供|本機記錄 · 5 小時 {t5h}/{l5h} 輪 · 7 天 {t7d}/{l7d} 輪|本頁文字分布（依字元估算，不同於模型容量）|第 {n} 輪 · 約 {pct}%|自動壓縮已關閉|達到 {pct}% 時出條確認|達到 {pct}% 時僅填入 /compact|達到 {pct}% 時 3 秒倒數壓縮',
    ja: '閉じる|圧縮設定|モデル利用枠は未取得（端末でターン数を記録中）|未取得|端末記録 · 5時間 {t5h}/{l5h} ターン · 7日 {t7d}/{l7d} ターン|このページの文字割合（モデル容量とは別）|ターン {n} · 約 {pct}%|自動圧縮はオフ|{pct}% で確認バー表示|{pct}% で /compact を入力|{pct}% で3秒後に圧縮',
    ko: '닫기|압축 설정|모델 할당량 정보 없음(로컬 턴 수만 기록 중)|미제공|로컬 기록 · 5시간 {t5h}/{l5h}턴 · 7일 {t7d}/{l7d}턴|페이지 글자 비중(모델 용량과는 별개)|{n}번째 턴 · 약 {pct}%|자동 압축 꺼짐|{pct}%에서 확인 표시|{pct}%에서 /compact 입력|{pct}%에서 3초 후 압축',
    es: 'Cerrar|Ajustes de compactado|Sin datos de cuota del modelo aún; contando turnos en local|No disponible|Registro local · 5h: {t5h}/{l5h} turnos · 7d: {t7d}/{l7d} turnos|Reparto de caracteres de esta página (distinto al límite del modelo)|Turno {n} · ~{pct}%|Compresión automática desactivada|Pedir confirmación al {pct}%|Rellenar /compact al {pct}%|Cuenta atrás 3 s al {pct}%',
    fr: 'Fermer|Réglages de compactage|Quota du modèle non signalé ; comptage local actif|Non fourni|Suivi local · 5 h : {t5h}/{l5h} tours · 7 j : {t7d}/{l7d} tours|Répartition des caractères de la page (distincte du contexte modèle)|Tour {n} · ~{pct}%|Compactage automatique désactivé|Confirmer à {pct}%|Préremplir /compact à {pct}%|Compte à rebours 3 s à {pct}%',
    de: 'Schließen|Komprimierungseinstellungen|Kein Modellkontingent gemeldet; Runden werden lokal gezählt|Nicht gemeldet|Lokal · 5 Std.: {t5h}/{l5h} Runden · 7 T.: {t7d}/{l7d} Runden|Zeichenanteil dieser Seite (getrennt vom Modell-Kontextlimit)|Runde {n} · ca. {pct}%|Auto-Komprimieren aus|Bei {pct}% bestätigen|Bei {pct}% /compact einfügen|Bei {pct}% in 3 s komprimieren',
    ru: 'Закрыть|Настройки сжатия|Квота модели пока не получена; считаем ходы локально|Нет данных|Локально · 5 ч: {t5h}/{l5h} ход. · 7 д: {t7d}/{l7d} ход.|Доля текста на странице (не лимит контекста модели)|Ход {n} · ~{pct}%|Автосжатие выключено|Подтверждение при {pct}%|Подставить /compact при {pct}%|Сжатие через 3 с при {pct}%',
    'pt-BR': 'Fechar|Ajustes de compactação|Cota do modelo ainda indisponível; contando turnos localmente|Não informado|Local · 5h: {t5h}/{l5h} turnos · 7d: {t7d}/{l7d} turnos|Distribuição de texto na página (diferente do limite do modelo)|Turno {n} · ~{pct}%|Compactação automática desligada|Pedir confirmação em {pct}%|Preencher /compact em {pct}%|Contagem de 3 s em {pct}%',
  };
  const STATUS_STRINGS = Object.fromEntries(Object.entries(STATUS_COPY).map(([lang, copy]) => [
    lang,
    {
      ...Object.fromEntries(copy.split('|').map((value, index) => [STATUS_KEYS[index], value])),
      ...Object.fromEntries((STATUS_EXTRA_COPY[lang] || STATUS_EXTRA_COPY.en).split('|').map((value, index) => [STATUS_EXTRA_KEYS[index], value])),
    },
  ]));

  function getStatusStrings(lang) {
    const norm = normalizeLang(lang);
    return STATUS_STRINGS[norm === 'yue' ? 'zh-TW' : norm] || STATUS_STRINGS.en;
  }

  const SETTINGS_KEYS = 'tabOverview tabUi tabConversation tabGuard tabAdvanced companionPlugin themeUsing themeManagedPrism themeManagedSag thoughtSendHint thoughtLocalHint thoughtBaseUrlPh thoughtModelPh thoughtApiKeyPh thoughtPrivacyHint approvalHistory approvalPause approvalResume approvalEmpty translationLanguage themeReduceMotion advCopyErr approvalPausedHint approvalDryRunHint setModeHintSilent setModeHintConfirm setModeHintFill setModeHintCountdown themeCustomCssRejected themeCustomCssTrimmed drawerTitle drawerClose searchPlaceholder searchEmpty searchClear presetLabel presetEssential presetI18nOnly presetPower presetFullAuto presetCustomTag groupUi groupConversation groupGuard goToSettings hostI18nLabel hostI18nAuto hostI18nOrig modHostI18n modPromptQueue modPromptLibrary modSafeAutoAccept modThemeStudio modReadingNav modQuotaPulse modCompactGuard modPrecompactExport themeLabel themeLookLabel themeNativeRestore autoAcceptLabel autoAcceptReadonly autoAcceptDevFlow autoAcceptDryRun autoAcceptOffHint quotaLabel quotaOffHint cardQuotaHealthy cardQuotaTight cardQuotaLow advExportLabel advExportBtn advImportLabel advImportApplyBtn advResetLabel advResetBtn advDiagLabel advStorageLabel advStorageAuditBtn'.split(' ');
  const SETTINGS_COPY = {
    "en": "Common|Appearance and language|Chat|Alerts and approvals|More|Companion plugin|Using {name}|Managed by Prism|Managed by agy-Sag|Text is sent to the selected service.|Text is sent to your Ollama service.|Service URL|Model|API key|Keys stay on this device and are excluded from exports. Leave blank to keep the saved key.|Approval history|Pause|Resume|No approvals recorded|Translation language|Reduce motion|Clipboard unavailable — expand details to copy manually|Auto-approval paused; saved rule stays ready until you resume|Test mode active; matching steps are logged without clicking|Silent auto: sends /compact without prompting once idle|Confirm bar: shows a 1-line bar above composer to click when ready|Insert only: writes /compact into composer without sending|Auto countdown: waits 3 seconds so you can cancel before sending|Not applied: contains a disallowed CSS rule such as @import|Filtered unsupported CSS rules and applied the safe remainder",
    "zh-CN": "常用|外观与语言|对话|提醒与自动确认|更多|配套插件|当前使用 {name}|由 Prism 应用|由 agy-Sag 应用|待译文字会发送到所选服务。|待译文字会发送到配置的 Ollama 服务。|服务地址|模型|API 密钥|密钥保存在本机，导出设置时会省略。留空可保留已保存的密钥。|查看确认记录|暂停|恢复|暂无确认记录|译文语言|减少动态效果|无法写入剪贴板，请展开下方内容手动复制|自动确认已暂停；恢复后将继续按当前规则运行|试运行中：仅记录匹配的确认请求，不实际点击按钮|静默自动：生成结束且输入框为空时自动压缩，不弹窗|浮条确认：在输入框上方显示单行提示条，由你点击触发|仅填入：只将压缩指令填入输入框，留给你确认并发送|倒计时自动：等待 3 秒再发送，期间随时可点击取消|未应用：包含被拦截的样式写法（如 @import）|已自动过滤不支持的写法，仅应用安全部分样式",
    "zh-TW": "常用|外觀與語言|對話|提醒與自動確認|更多|搭配的外掛|目前使用 {name}|由 Prism 套用|由 agy-Sag 套用|待譯文字會傳送到選定的服務。|待譯文字會傳送到設定的 Ollama 服務。|服務網址|模型|API 金鑰|金鑰儲存在本機，匯出設定時會省略。留空可保留已儲存的金鑰。|查看確認記錄|暫停|繼續|沒有確認記錄|譯文語言|減少動態效果|無法寫入剪貼簿，請展開下方內容手動複製|自動確認已暫停；恢復後將繼續依目前規則執行|試執行中：僅記錄符合的確認請求，不實際點擊按鈕|靜默自動：產生結束且輸入框為空時自動壓縮，不彈窗|浮條確認：在輸入框上方顯示單行提示條，由你點擊觸發|僅填入：只將壓縮指令填入輸入框，留給你確認並送出|倒數自動：等待 3 秒再送出，期間隨時可點擊取消|未套用：包含被攔截的樣式寫法（如 @import）|已自動過濾不支援的寫法，僅套用安全部分樣式",
    "ja": "よく使う設定|外観と言語|チャット|通知と自動承認|その他|連携プラグイン|{name} を使用中|Prism が適用|agy-Sag が適用|翻訳するテキストは選択したサービスに送信されます。|翻訳するテキストは設定した Ollama に送信されます。|サービス URL|モデル|API キー|キーは端末に保存され、エクスポートには含まれません。空欄にすると保存済みのキーを使います。|承認履歴|一時停止|再開|承認記録はありません|翻訳先の言語|動きを減らす|コピーできません。下の詳細を開いて手動でコピーしてください|自動承認を一時停止中です。再開すると現在のルールで動作します|テスト実行中：一致する操作を記録するだけでクリックしません|自動サイレント：待機状態になると確認なしで圧縮します|確認バー：入力欄の上部に 1 行のバーを表示して手動で実行します|入力のみ：/compact を入力欄に入れるだけで自動送信しません|カウントダウン：3 秒後に自動送信します（途中でキャンセル可能）|未適用：@import など許可されない CSS 記述があります|未対応の記述を除いてスタイルを適用しました|agy-Sag 設定|閉じる|設定を検索…|一致する設定はありません|消去|プリセット|おすすめ|UI 翻訳のみ|拡張セット|すべて有効（自動承認含む）|カスタム|外観と言語|チャット|通知と自動承認|設定 →|画面の言語|自動検出|英語（原文）|画面翻訳|送信キュー|プロンプト集|安全自動承認|テーマ設定|長文ナビ|利用枠表示|自動圧縮|圧縮前に書き出す|テーマ|雰囲気プリセット|標準に戻す|自動承認|読み取り専用のみ|開発操作|テストモード|オフ|利用枠通知|オフ|余裕あり|残りわずか|残り少ない|設定を書き出す|書き出し|設定を読み込む|検証して反映|初期設定に戻す|リセット|状態概要|ローカルデータ診断|診断開始",
    "ko": "자주 쓰는 설정|모양 및 언어|대화|알림 및 자동 승인|더 보기|연동 플러그인|{name} 사용 중|Prism에서 적용|agy-Sag에서 적용|번역할 텍스트는 선택한 서비스로 전송됩니다.|번역할 텍스트는 설정한 Ollama로 전송됩니다.|서비스 URL|모델|API 키|키는 이 기기에 저장되며 내보내기에 포함되지 않습니다. 비워 두면 저장된 키를 사용합니다.|승인 기록|일시 중지|다시 시작|승인 기록이 없습니다|번역 언어|움직임 줄이기|복사할 수 없습니다. 아래 상세 내용을 열어 직접 복사하세요|자동 승인이 일시 중지되었습니다. 재개하면 저장된 규칙으로 동작합니다|테스트 모드 실행 중: 일치하는 요청만 기록하고 클릭하지 않습니다|자동 무음: 대기 상태가 되면 알림 없이 바로 압축합니다|확인 바: 입력창 위에 한 줄 알림을 띄워 클릭해 실행합니다|입력만: /compact를 채워 두고 직접 전송하도록 둡니다|카운트다운 자동: 3초 대기 후 전송하며 취소할 수 있습니다|적용되지 않음: @import 등 차단된 CSS 규칙이 포함되어 있습니다|지원되지 않는 규칙을 제외하고 스타일을 적용했습니다|agy-Sag 설정|닫기|설정 검색…|일치하는 설정이 없습니다|지우기|프리셋|추천 설정|번역만 사용|확장 구성|전체 기능(자동 승인 포함)|사용자 지정|모양 및 언어|대화|알림 및 자동 승인|설정 →|화면 언어|자동 감지|영어(원문)|화면 번역|프롬프트 대기열|프롬프트 라이브러리|안전 자동 승인|테마 및 글꼴|읽기 탐색|할당량 알림|자동 압축|압축 전 내보내기|테마|분위기 프리셋|기본값 복원|자동 승인|읽기 전용 안전|개발 흐름|테스트 모드|꺼짐|할당량 알림|꺼짐|여유 있음|부족 주의|매우 부족|설정 내보내기|내보내기|설정 가져오기|검증 후 적용|기본값으로 초기화|초기화|상태 요약|로컬 데이터 점검|점검 시작",
    "es": "General|Apariencia e idioma|Conversación|Avisos y aprobaciones|Más|Complemento asociado|En uso: {name}|Gestionado por Prism|Gestionado por agy-Sag|El texto se envía al servicio elegido.|El texto se envía al servicio Ollama configurado.|URL del servicio|Modelo|Clave API|La clave se guarda en este dispositivo y se excluye al exportar. Deja el campo vacío para conservarla.|Historial de aprobaciones|Pausar|Reanudar|No hay aprobaciones registradas|Idioma de traducción|Reducir el movimiento|No se pudo copiar; abre los detalles abajo para copiarlo manualmente|Aprobación automática en pausa; se reanudará con la regla elegida|Modo de prueba: registra coincidencias sin pulsar botones|Automático silencioso: compacta sin avisos al quedar inactivo|Barra de confirmación: muestra una barra sobre el campo de texto|Solo insertar: escribe /compact sin enviarlo automáticamente|Cuenta atrás: espera 3 s antes de enviar y permite cancelar|No aplicado: contiene reglas CSS bloqueadas (como @import)|Se filtraron reglas no admitidas y se aplicó el resto|Ajustes de agy-Sag|Cerrar|Buscar ajustes…|Sin ajustes coincidentes|Limpiar|Preajustes|Recomendado|Solo traducción de UI|Más funciones|Todo (incluye autoaprobación)|Personalizado|Apariencia e idioma|Conversación|Avisos y aprobaciones|Ajustes →|Idioma de interfaz|Detección automática|Inglés (original)|Traducción de UI|Cola de envíos|Biblioteca de prompts|Autoaprobación segura|Tema y tipografía|Navegación de lectura|Monitor de cuota|Compresión auto|Exportar antes de comprimir|Tema|Estilos visuales|Restaurar original|Autoaprobación|Solo lectura segura|Flujo de desarrollo|Modo de prueba|Desactivado|Monitor de cuota|Desactivado|Suficiente|Bajando|Cuota baja|Exportar ajustes|Exportar|Importar ajustes|Validar e importar|Restablecer ajustes|Restablecer|Resumen de estado|Revisión de datos locales|Revisar almacenamiento",
    "fr": "Général|Apparence et langue|Discussion|Alertes et approbations|Plus|Extension associée|Thème utilisé : {name}|Géré par Prism|Géré par agy-Sag|Le texte est envoyé au service sélectionné.|Le texte est envoyé au service Ollama configuré.|URL du service|Modèle|Clé API|La clé reste sur cet appareil et est exclue des exports. Laissez le champ vide pour conserver la clé enregistrée.|Historique des approbations|Suspendre|Reprendre|Aucune approbation enregistrée|Langue de traduction|Réduire les animations|Copie impossible ; ouvrez les détails ci-dessous pour copier manuellement|Approbation automatique en pause ; reprendra avec la règle choisie|Mode test actif : journalise les correspondances sans cliquer|Auto silencieux : compacte sans fenêtre dès l’inactivité|Barre de confirmation : affiche une barre au-dessus de la saisie|Insérer uniquement : saisit /compact sans l’envoyer|Compte à rebours : attend 3 s avant envoi (annulable)|Non appliqué : contient des règles CSS bloquées (ex. @import)|Règles non prises en charge filtrées avant application|Paramètres agy-Sag|Fermer|Rechercher un réglage…|Aucun réglage trouvé|Effacer|Préréglages|Recommandé|Traduction UI seule|Plus d’outils|Tout (avec approbation auto)|Personnalisé|Apparence et langue|Discussion|Alertes et approbations|Paramètres →|Langue de l’interface|Détection auto|Anglais (original)|Traduction UI|File d’attente|Bibliothèque de prompts|Approbation sûre|Thème et typographie|Navigation de lecture|Suivi du quota|Compactage auto|Exporter avant compactage|Thème|Styles prédéfinis|Rétablir d’origine|Approbation auto|Lecture seule sûre|Flux de dev|Mode test|Désactivé|Suivi du quota|Désactivé|Confortable|En baisse|Quota bas|Exporter les réglages|Exporter|Importer des réglages|Valider et importer|Réinitialiser|Réinitialiser|Résumé d’état|Contrôle des données locales|Analyser le stockage",
    "de": "Allgemein|Darstellung und Sprache|Chat|Hinweise und Freigaben|Mehr|Zugehöriges Plugin|Aktiv: {name}|Verwaltet von Prism|Verwaltet von agy-Sag|Der Text wird an den ausgewählten Dienst gesendet.|Der Text wird an den eingerichteten Ollama-Dienst gesendet.|Dienst-URL|Modell|API-Schlüssel|Der Schlüssel bleibt auf diesem Gerät und wird beim Export ausgelassen. Leer lassen, um den gespeicherten Schlüssel zu behalten.|Freigabeverlauf|Pausieren|Fortsetzen|Keine Freigaben erfasst|Zielsprache|Bewegung reduzieren|Kopieren fehlgeschlagen – Details unten öffnen und manuell kopieren|Auto-Freigabe pausiert; läuft nach Fortsetzen mit der gewählten Regel weiter|Testmodus aktiv: erfasst Treffer ohne Klick|Lautlos auto: komprimiert im Leerlauf ohne Rückfrage|Bestätigungsleiste: zeigt eine einzeilige Leiste über dem Eingabefeld|Nur einfügen: schreibt /compact ohne Senden ins Eingabefeld|Countdown: wartet 3 Sekunden vor dem Senden (abbrechbar)|Nicht angewendet: enthält blockierte CSS-Regeln (z. B. @import)|Nicht unterstützte Regeln wurden herausgefiltert und der Rest angewendet|agy-Sag Einstellungen|Schließen|Einstellungen suchen…|Keine passenden Einstellungen|Leeren|Vorlagen|Empfohlen|Nur UI-Übersetzung|Erweitert|Alles inkl. Auto-Freigabe|Benutzerdefiniert|Darstellung und Sprache|Chat|Hinweise und Freigaben|Einstellungen →|Sprache der Oberfläche|Auto-Erkennung|Englisch (Original)|UI-Übersetzung|Warteschlange|Prompt-Bibliothek|Sichere Auto-Freigabe|Design & Schrift|Lese-Navigation|Kontingent-Monitor|Auto-Komprimieren|Vorher exportieren|Farbschema|Design-Vorlagen|Systemstandard|Auto-Freigabe|Nur sicher lesen|Entwickler-Ablauf|Testmodus|Aus|Kontingent-Monitor|Aus|Ausreichend|Wird knapp|Niedriges Kontingent|Konfiguration exportieren|Exportieren|Konfiguration importieren|Prüfen & importieren|Zurücksetzen|Standard laden|Statusübersicht|Lokale Datenprüfung|Speicher prüfen",
    "ru": "Основные|Оформление и язык|Чат|Уведомления и подтверждения|Ещё|Плагин для совместной работы|Текущая тема: {name}|Тему применяет Prism|Тему применяет agy-Sag|Текст отправляется в выбранный сервис.|Текст отправляется в настроенный сервис Ollama.|Адрес сервиса|Модель|Ключ API|Ключ хранится на устройстве и не включается в экспорт. Оставьте поле пустым, чтобы сохранить текущий ключ.|История подтверждений|Приостановить|Продолжить|Подтверждений пока нет|Язык перевода|Уменьшить анимацию|Не удалось скопировать — раскройте детали ниже и скопируйте вручную|Автоподтверждение на паузе; при возобновлении сработает выбранное правило|Тестовый режим: совпадения пишутся в журнал без нажатий|Тихий режим: сжимает без всплывающих окон в простое|Панель подтверждения: показывает строку над полем ввода|Только вставка: подставляет /compact без автоотправки|Обратный отсчёт: ждёт 3 с перед отправкой, можно отменить|Не применено: обнаружены запрещённые правила CSS (напр. @import)|Неподдерживаемые правила удалены; безопасный CSS применён|Настройки agy-Sag|Закрыть|Поиск настроек…|Ничего не найдено|Очистить|Наборы|Рекомендуемый|Только перевод UI|Расширенный|Все функции с автоподтверждением|Свой набор|Оформление и язык|Чат|Уведомления и подтверждения|Настройки →|Язык интерфейса|Автоопределение|Английский (оригинал)|Перевод интерфейса|Очередь запросов|Библиотека промптов|Безопасное автоподтверждение|Оформление и шрифты|Навигация чтения|Монитор квот|Автосжатие контекста|Экспорт до сжатия|Тема оформления|Стили оформления|Системная тема|Автоподтверждение|Только безопасное чтение|Режим разработки|Тестовый режим|Выкл.|Монитор квот|Выкл.|Достаточно|Мало|Почти исчерпано|Экспорт настроек|Экспортировать|Импорт настроек|Проверить и импортировать|Сброс настроек|Сбросить|Сводка состояния|Проверка локальных данных|Проверить диск",
    "pt-BR": "Geral|Aparência e idioma|Conversa|Alertas e aprovações|Mais|Plugin associado|Em uso: {name}|Gerenciado pelo Prism|Gerenciado pelo agy-Sag|O texto é enviado ao serviço escolhido.|O texto é enviado ao serviço Ollama configurado.|URL do serviço|Modelo|Chave de API|A chave fica neste dispositivo e não entra na exportação. Deixe em branco para manter a chave salva.|Histórico de aprovações|Pausar|Retomar|Nenhuma aprovação registrada|Idioma da tradução|Reduzir movimentos|Não foi possível copiar; abra os detalhes abaixo para copiar manualmente|Aprovação automática pausada; voltará com a regra escolhida ao retomar|Modo de teste: apenas registra correspondências sem clicar|Automático silencioso: compacta sem avisos quando livre|Barra de confirmação: exibe uma linha acima do campo de texto|Apenas inserir: coloca /compact no campo sem enviar|Contagem regressiva: aguarda 3 s antes de enviar (cancelável)|Não aplicado: contém regras CSS bloqueadas (como @import)|Regras não suportadas foram removidas; o restante foi aplicado|Configurações agy-Sag|Fechar|Buscar configurações…|Nenhum ajuste encontrado|Limpar|Predefinições|Recomendado|Apenas tradução de UI|Mais recursos|Tudo (inclui autoaprovação)|Personalizado|Aparência e idioma|Conversa|Alertas e aprovações|Ajustes →|Idioma da interface|Detecção automática|Inglês (original)|Tradução da interface|Fila de prompts|Biblioteca de prompts|Autoaprovação segura|Tema e tipografia|Navegação de leitura|Monitor de cota|Compactação auto|Exportar antes de compactar|Tema|Estilos visuais|Restaurar nativo|Autoaprovação|Somente leitura segura|Fluxo dev|Modo de teste|Desligado|Monitor de cota|Desligado|Saudável|Ficando baixa|Cota baixa|Exportar ajustes|Exportar|Importar ajustes|Validar e importar|Restaurar padrões|Restaurar|Resumo de status|Auditoria de dados locais|Verificar dados"
  };
  const SETTINGS_ACTIONS = {
    en: 'Enable|Quiet hours|Prefer Prism|Prefer agy-Sag|Accepted|Blocked|Skipped by rule',
    'zh-CN': '启用|免打扰时段|Prism 优先|agy-Sag 优先|已确认|已拦截|按规则跳过',
    'zh-TW': '啟用|免打擾時段|Prism 優先|agy-Sag 優先|已確認|已攔截|依規則略過',
    ja: '有効にする|通知を控える時間帯|Prism を優先|agy-Sag を優先|承認済み|ブロック済み|ルールによりスキップ',
    ko: '켜기|방해 금지 시간|Prism 우선|agy-Sag 우선|승인됨|차단됨|규칙에 따라 건너뜀',
    es: 'Activar|Horas de silencio|Priorizar Prism|Priorizar agy-Sag|Aprobado|Bloqueado|Omitido por regla',
    fr: 'Activer|Heures silencieuses|Privilégier Prism|Privilégier agy-Sag|Approuvé|Bloqué|Ignoré par règle',
    de: 'Aktivieren|Ruhezeiten|Prism bevorzugen|agy-Sag bevorzugen|Freigegeben|Blockiert|Nach Regel übersprungen',
    ru: 'Включить|Тихие часы|Приоритет Prism|Приоритет agy-Sag|Подтверждено|Заблокировано|Пропущено по правилу',
    'pt-BR': 'Ativar|Horário silencioso|Priorizar Prism|Priorizar agy-Sag|Aprovado|Bloqueado|Ignorado pela regra',
  };
  const ACTION_KEYS = ['approvalEnable', 'guardQuietLabel', 'conflictYield', 'conflictTakeover', 'approvalAccepted', 'approvalBlocked', 'approvalSkipped'];
  const INTERACTION_KEYS = 'translationReady translationOriginal translationHide translationRetry translationWorking translationFailed translationStopped interactionChanged fillRollback vaultAll vaultQueryHint vaultOffline vaultCopied snippetRequired translationStop'.split(' ');
  const INTERACTION_COPY = {
    "en": "Translation|Show original|Hide translation|Translate again|Translating…|Translation failed|Stopped|Conversation changed. Reopen this tool.|Fill rollback request|All conversations|Enter at least 2 characters|Search unavailable. Start agy-Sag and try again.|Snippet copied|Add a title and text.|Stop",
    "zh-CN": "译文|查看原文|隐藏译文|重新翻译|正在翻译…|翻译失败|已停止|对话已切换，请重新打开此工具。|填入回滚请求|全部会话|请输入至少 2 个字符|暂时无法搜索，请启动 agy-Sag 后重试。|已复制片段|请填写标题和正文。|停止",
    "zh-TW": "譯文|查看原文|隱藏譯文|重新翻譯|正在翻譯…|翻譯失敗|已停止|對話已切換，請重新開啟此工具。|填入回復請求|全部對話|請輸入至少 2 個字元|暫時無法搜尋，請啟動 agy-Sag 後再試。|已複製片段|請填寫標題和內文。|停止",
    "ja": "翻訳|原文を表示|翻訳を隠す|再翻訳|翻訳中…|翻訳に失敗しました|停止しました|チャットが切り替わりました。ツールを開き直してください。|復元リクエストを入力|すべてのチャット|2 文字以上入力してください|検索できません。agy-Sag を起動して再試行してください。|抜粋をコピーしました|タイトルと本文を入力してください。|停止",
    "ko": "번역문|원문 보기|번역 숨기기|다시 번역|번역 중…|번역 실패|중지됨|대화가 바뀌었습니다. 도구를 다시 여세요.|되돌리기 요청 입력|모든 대화|두 글자 이상 입력하세요|검색할 수 없습니다. agy-Sag를 시작하고 다시 시도하세요.|발췌문이 복사되었습니다|제목과 본문을 입력하세요.|중지",
    "es": "Traducción|Ver original|Ocultar traducción|Volver a traducir|Traduciendo…|Error de traducción|Detenida|Cambió la conversación. Vuelve a abrir la herramienta.|Rellenar solicitud de reversión|Todas las conversaciones|Escribe al menos 2 caracteres|Búsqueda no disponible. Inicia agy-Sag y vuelve a intentarlo.|Fragmento copiado|Añade un título y texto.|Detener",
    "fr": "Traduction|Voir le texte original|Masquer la traduction|Traduire à nouveau|Traduction en cours…|Échec de la traduction|Arrêtée|La discussion a changé. Rouvrez cet outil.|Renseigner la demande de restauration|Toutes les discussions|Saisissez au moins 2 caractères|Recherche indisponible. Lancez agy-Sag et réessayez.|Extrait copié|Ajoutez un titre et du texte.|Arrêter",
    "de": "Übersetzung|Original anzeigen|Übersetzung ausblenden|Erneut übersetzen|Wird übersetzt…|Übersetzung fehlgeschlagen|Angehalten|Der Chat wurde gewechselt. Öffne das Werkzeug erneut.|Anfrage zum Rückgängigmachen einfügen|Alle Chats|Mindestens 2 Zeichen eingeben|Suche nicht verfügbar. Starte agy-Sag und versuche es erneut.|Auszug kopiert|Gib einen Titel und Text ein.|Stoppen",
    "ru": "Перевод|Показать оригинал|Скрыть перевод|Перевести снова|Идёт перевод…|Ошибка перевода|Остановлено|Чат изменился. Откройте инструмент снова.|Вставить запрос на откат|Все чаты|Введите минимум 2 символа|Поиск недоступен. Запустите agy-Sag и повторите попытку.|Фрагмент скопирован|Введите заголовок и текст.|Остановить",
    "pt-BR": "Tradução|Ver original|Ocultar tradução|Traduzir novamente|Traduzindo…|Falha na tradução|Interrompida|A conversa mudou. Abra a ferramenta novamente.|Preencher pedido de reversão|Todas as conversas|Digite pelo menos 2 caracteres|Busca indisponível. Inicie o agy-Sag e tente novamente.|Trecho copiado|Adicione um título e texto.|Parar",
  };
  const QUEUE_COPY = {
    "en": "+ Queue|Prompt queue|Pause|Resume|Clear|Hide|Add|Type a prompt and press Enter|Up|Down|Top|Edit|Save|Cancel|Remove|Paused|Waiting for the reply|Draft in the composer|Waiting for approval|Waiting for the workspace lock|Waiting for the app’s queue|Waiting for send confirmation|Sends when idle|Waiting for IME input|Waiting for compact banner|Waiting for draft recovery action|Paused while editing|Focus input|More ▾|Undo|Close|Prompt cannot be empty; remove it instead|Exceeds 4,000 character limit|Locked while awaiting send confirmation|Save failed: storage unavailable",
    "zh-CN": "+ 排队|提示词队列|暂停|继续|清空|收起|加入|输入提示词后按回车|上移|下移|置顶|编辑|保存|取消|删除|已暂停|等待当前回复|输入框有草稿|等待确认|等待工作区解锁|等待应用队列|等待确认发送|空闲后发送|输入法选词中，等待完成|等待处理上下文压缩提示|存在待恢复草稿，暂不覆盖|编辑条目中，已暂停发送|定位输入框|更多 ▾|撤销|关闭|内容不能为空；如不再需要请在菜单中移除|已超过 4000 字上限，请精简后再保存|该条正在等待发送确认，暂不可修改|保存失败：本地存储不可用",
    "zh-TW": "+ 排隊|提示詞佇列|暫停|繼續|清空|收合|加入|輸入提示詞後按 Enter|上移|下移|置頂|編輯|儲存|取消|刪除|已暫停|等待目前回覆|輸入框有草稿|等待確認|等待工作區解鎖|等待應用程式佇列|等待確認送出|閒置後送出|輸入法選字中，等待完成|等待處理上下文壓縮提示|存在待恢復草稿，暫不覆蓋|編輯項目中，已暫停送出|定位輸入框|更多 ▾|復原|關閉|內容不能為空；如不再需要請在選單中移除|已超過 4000 字上限，請精簡後再儲存|此項目正在等待送出確認，暫不可修改|儲存失敗：本機儲存不可用",
    "ja": "+ キュー|プロンプトキュー|一時停止|再開|消去|閉じる|追加|入力して Enter|上へ|下へ|先頭へ|編集|保存|キャンセル|削除|一時停止中|応答を待っています|入力欄に下書きがあります|承認待ち|作業領域のロック解除待ち|アプリのキュー待ち|送信確認待ち|待機時に送信|変換確定を待っています|圧縮バナーの確認待ち|下書き復元バーの操作待ち|編集中のため一時停止|入力欄へ移動|その他 ▾|元に戻す|閉じる|空のまま保存できません（不要な場合は削除してください）|4,000文字を超えています。短くして保存してください|送信確認待ちのため変更できません|保存失敗：ストレージを利用できません",
    "ko": "+ 대기열|프롬프트 대기열|일시 중지|재개|비우기|접기|추가|입력 후 Enter|위로|아래로|맨 위로|편집|저장|취소|삭제|일시 중지됨|응답 대기 중|입력란에 초안이 있음|승인 대기 중|작업 공간 잠금 해제 대기|앱 대기열 처리 대기|전송 확인 대기|유휴 상태에서 전송|입력기 조합 완료 대기 중|압축 확인 배너 처리 대기 중|초안 복원 배너 대기 중|항목 편집 중 일시 정지됨|입력란 포커스|더 보기 ▾|실행 취소|닫기|빈 내용은 저장할 수 없습니다(필요 없으면 삭제하세요)|4,000자를 초과했습니다. 줄여서 저장하세요|전송 확인 대기 중이라 수정할 수 없습니다|저장 실패: 로컬 저장소 사용 불가",
    "es": "+ Cola|Cola de mensajes|Pausar|Reanudar|Vaciar|Ocultar|Añadir|Escribe y pulsa Intro|Subir|Bajar|Al inicio|Editar|Guardar|Cancelar|Eliminar|En pausa|Esperando la respuesta|Hay un borrador|Esperando aprobación|Esperando el desbloqueo del espacio|Esperando la cola de la aplicación|Esperando confirmación de envío|Envío al quedar libre|Esperando escritura IME|Esperando aviso de compresión|Esperando acción del borrador|Pausado durante la edición|Ir al campo|Más ▾|Deshacer|Cerrar|No puede quedar vacío; elimínalo si no lo necesitas|Supera el límite de 4.000 caracteres|Bloqueado esperando confirmación de envío|Error al guardar en almacenamiento",
    "fr": "+ File|File de messages|Pause|Reprendre|Vider|Masquer|Ajouter|Saisissez le texte et validez|Monter|Descendre|En tête|Modifier|Enregistrer|Annuler|Supprimer|En pause|En attente de réponse|Un brouillon est en cours|En attente d’approbation|En attente du déverrouillage|En attente de la file de l’application|En attente de confirmation d’envoi|Envoi quand disponible|Saisie IME en cours|En attente de la bannière de compression|En attente d’action sur le brouillon|En pause pendant l’édition|Aller au champ|Plus ▾|Annuler|Fermer|Contenu vide refusé ; supprimez plutôt l’élément|Dépasse la limite de 4 000 caractères|Verrouillé en attente de confirmation d’envoi|Échec de sauvegarde locale",
    "de": "+ Warteschlange|Nachrichtenwarteschlange|Pausieren|Fortsetzen|Leeren|Ausblenden|Hinzufügen|Text eingeben und Enter drücken|Hoch|Runter|Nach oben|Bearbeiten|Speichern|Abbrechen|Entfernen|Pausiert|Warte auf Antwort|Entwurf im Eingabefeld|Warte auf Freigabe|Warte auf Entsperrung|Warte auf die App-Warteschlange|Warte auf Sendebestätigung|Sendet bei Leerlauf|Warte auf IME-Eingabe|Warte auf Komprimierungsleiste|Warte auf Entwurfsaktion|Pausiert während Bearbeitung|Zum Eingabefeld|Mehr ▾|Rückgängig|Schließen|Darf nicht leer sein; stattdessen entfernen|Überschreitet das Limit von 4.000 Zeichen|Gesperrt bis Sendebestätigung|Speichern fehlgeschlagen",
    "ru": "+ Очередь|Очередь сообщений|Приостановить|Продолжить|Очистить|Свернуть|Добавить|Введите сообщение и нажмите Enter|Вверх|Вниз|В начало|Изменить|Сохранить|Отмена|Удалить|На паузе|Ожидание ответа|Есть черновик|Ожидание подтверждения|Ожидание разблокировки|Ожидание очереди приложения|Ожидание подтверждения отправки|Отправка в свободное время|Ожидание ввода IME|Ожидание панели сжатия|Ожидание восстановления черновика|Пауза при редактировании|К полю ввода|Ещё ▾|Отменить|Закрыть|Пустое сообщение не сохраняется; лучше удалите его|Превышен лимит в 4 000 знаков|Заблокировано до подтверждения отправки|Не удалось сохранить локально",
    "pt-BR": "+ Fila|Fila de mensagens|Pausar|Retomar|Limpar|Recolher|Adicionar|Digite e pressione Enter|Subir|Descer|Para o topo|Editar|Salvar|Cancelar|Remover|Em pausa|Aguardando resposta|Há um rascunho|Aguardando aprovação|Aguardando desbloqueio|Aguardando a fila do aplicativo|Aguardando confirmação de envio|Envia quando livre|Aguardando composição IME|Aguardando barra de compactação|Aguardando ação do rascunho|Pausado durante edição|Focar campo|Mais ▾|Desfazer|Fechar|Não pode ficar vazio; remova o item|Excede o limite de 4.000 caracteres|Bloqueado aguardando confirmação de envio|Falha ao salvar localmente",
  };
  const QUEUE_KEYS = 'addTrigger title pause resume clear collapse add placeholder moveUp moveDown moveTop edit save cancel remove statusPaused statusStreaming statusDraft statusApproval statusSpecLock statusNativeQueue statusSubmitUnconfirmed statusReady statusImeComposing statusCompactConfirm statusDraftRecovery statusEditing focusComposer more undo dismiss errEmpty errTooLong errLocked errPersist'.split(' ');
  const RNAV_KEYS = 'rnavLinesBadge rnavExpandBtn rnavCollapseBtn rnavCopyBtn rnavCopiedBtn rnavRailLabel rnavPrevTip rnavNextTip rnavWrapBtn rnavOutlineBtn rnavFoldAllBtn rnavOutlinePlaceholder rnavOutlineStarOnly rnavOutlineEmpty rnavMermaidZoom rnavMermaidExportSvg rnavClose rnavBottomTip rnavMermaidZoomOut rnavMermaidZoomIn rnavMermaidReset rnavMermaidResetTip rnavMermaidExportErr'.split(' ');
  const RNAV_COPY = {
    en: '{n} lines|Expand|Collapse|Copy|Copied ✓|Turn Navigation|Previous turn (Alt+↑)|Next turn (Alt+↓)|Wrap|Search Outline (Alt+F)|Toggle fold all code blocks & steps|Filter turns in this chat (Enter to jump)…|Starred|No matching turns|Zoom Mermaid Diagram|Download SVG|Close|Smooth scroll to bottom|Zoom out (-)|Zoom in (+)|Reset 100%|Reset view to 100% (0)|Export failed',
    'zh-CN': '{n} 行代码|展开代码|折叠|复制|已复制 ✓|轮次快速导航|上一轮 (Alt+↑)|下一轮 (Alt+↓)|换行|大纲搜索 (Alt+F)|一键折叠/展开全部代码块与步骤|搜索本会话提问（回车跳转）…|仅星标|无匹配轮次|放大 Mermaid 图表|下载 SVG|关闭|平滑滚到底部|缩小 (-)|放大 (+)|重置 100%|恢复 100% 原大小 (0)|导出失败',
    'zh-TW': '{n} 行程式碼|展開程式碼|摺疊|複製|已複製 ✓|輪次快速導覽|上一輪 (Alt+↑)|下一輪 (Alt+↓)|換行|大綱搜尋 (Alt+F)|一鍵折疊/展開全部程式碼與步驟|搜尋本會話提問（Enter 跳轉）…|僅星標|無符合輪次|放大 Mermaid 圖表|下載 SVG|關閉|平滑捲到底部|縮小 (-)|放大 (+)|重設 100%|恢復 100% 原大小 (0)|匯出失敗',
    "ja": "{n} 行|展開|折りたたむ|コピー|コピー済み ✓|ターンナビゲーション|前のターン (Alt+↑)|次のターン (Alt+↓)|折り返し|アウトライン検索 (Alt+F)|コードと手順を一括折りたたみ|このチャットのターンを絞り込む（Enter で移動）…|スター付き|一致するターンはありません|Mermaid 図を拡大|SVG をダウンロード|閉じる|最下部へスムーズに移動|縮小 (-)|拡大 (+)|100% に戻す|表示を 100% に戻す (0)|書き出し失敗",
    "ko": "{n}줄|펼치기|접기|복사|복사됨 ✓|턴 탐색|이전 턴 (Alt+↑)|다음 턴 (Alt+↓)|줄 바꿈|개요 검색 (Alt+F)|코드 블록 및 단계 일괄 접기|이 대화의 턴 필터링 (Enter로 이동)…|별표 표시|일치하는 턴이 없습니다|Mermaid 다이어그램 확대|SVG 다운로드|닫기|맨 아래로 부드럽게 이동|축소 (-)|확대 (+)|100% 재설정|원본 100% 크기로 재설정 (0)|내보내기 실패",
    "es": "{n} líneas|Expandir|Contraer|Copiar|Copiado ✓|Navegación por turnos|Turno anterior (Alt+↑)|Turno siguiente (Alt+↓)|Ajustar línea|Buscar esquema (Alt+F)|Alternar plegado de código y pasos|Filtrar turnos en este chat (Intro para ir)…|Destacados|Sin turnos coincidentes|Ampliar diagrama Mermaid|Descargar SVG|Cerrar|Desplazar al final suavemente|Alejar (-)|Acercar (+)|Restablecer 100%|Restablecer vista al 100% (0)|Error al exportar",
    "fr": "{n} lignes|Déplier|Replier|Copier|Copié ✓|Navigation des tours|Tour précédent (Alt+↑)|Tour suivant (Alt+↓)|Retour à la ligne|Rechercher dans le plan (Alt+F)|Tout replier/déplier (code et étapes)|Filtrer les tours de ce chat (Entrée pour aller)…|Favoris|Aucun tour correspondant|Agrandir le diagramme Mermaid|Télécharger SVG|Fermer|Défiler doucement vers le bas|Dézoomer (-)|Zoomer (+)|Réinitialiser 100%|Réinitialiser la vue à 100% (0)|Échec d’export",
    "de": "{n} Zeilen|Ausklappen|Einklappen|Kopieren|Kopiert ✓|Runden-Navigation|Vorherige Runde (Alt+↑)|Nächste Runde (Alt+↓)|Zeilenumbruch|Gliederung durchsuchen (Alt+F)|Alle Codeblöcke & Schritte umschalten|Runden in diesem Chat filtern (Enter zum Springen)…|Markiert|Keine passenden Runden|Mermaid-Diagramm vergrößern|SVG herunterladen|Schließen|Sanft nach unten scrollen|Verkleinern (-)|Vergrößern (+)|100% zurücksetzen|Ansicht auf 100% zurücksetzen (0)|Export fehlgeschlagen",
    "ru": "{n} строк|Развернуть|Свернуть|Копировать|Скопировано ✓|Навигация по ходам|Предыдущий ход (Alt+↑)|Следующий ход (Alt+↓)|Перенос строк|Поиск по структуре (Alt+F)|Свернуть/развернуть все блоки кода и шаги|Фильтр ходов в чате (Enter для перехода)…|Избранные|Подходящие ходы не найдены|Увеличить диаграмму Mermaid|Скачать SVG|Закрыть|Плавно прокрутить вниз|Уменьшить (-)|Увеличить (+)|Сброс 100%|Сбросить масштаб до 100% (0)|Ошибка экспорта",
    "pt-BR": "{n} linhas|Expandir|Recolher|Copiar|Copiado ✓|Navegação de turnos|Turno anterior (Alt+↑)|Próximo turno (Alt+↓)|Quebrar linha|Buscar no esboço (Alt+F)|Alternar dobra de código e etapas|Filtrar turnos neste chat (Enter para ir)…|Com estrela|Nenhum turno correspondente|Ampliar diagrama Mermaid|Baixar SVG|Fechar|Rolar suavemente até o fim|Diminuir (-)|Aumentar (+)|Redefinir 100%|Redefinir visão para 100% (0)|Falha ao exportar",
  };
  const PL_UI_KEYS = (
    'scSheetTitle scBtnTitle novHeaderTitle hostI18nDesc themeGroupDark themeGroupLight themeGroupStyle foldExpand foldCollapse themeAutoPairLabel themeAdvSummary novBridgeWaiting plPaletteTitle plSearchPlaceholder plTabAll plTabSlash plTabBuiltin plTabUser plNewBtn plEmptyText plFooterHint ' +
    'novCatCoreDev novCatSafety novCatObservability novCatWorkspace novCatConnectivity ' +
    'novPresetMinimal novPresetMinimalDesc novPresetCore novPresetCoreDesc novPresetPower novPresetPowerDesc novPresetLocalAll novPresetLocalAllDesc novPresetFull novPresetFullDesc ' +
    'novModReview novModGuard novModXray novModTurbo novModRadar novModVerify novModWorktree novModSpec novModStudio novModCanvas novModMem novModOps novModRemote ' +
    'novModDescReview novModDescGuard novModDescXray novModDescTurbo novModDescRadar novModDescVerify novModDescWorktree novModDescSpec novModDescStudio novModDescCanvas novModDescMem novModDescOps novModDescRemote ' +
    'novSynDualShieldVerify novSynDualShield novSynRecGuard novSynActGuard novSynCtxMemActive novSynRecMem novSynActMem novSynRadarDup novSynActDisableRadar novSynVerifyWatchdog novSynSpecQueue novSynHubReady ' +
    'novLivePrefix novFeedGuard novFeedGuardConfirm novFeedSpecLock novFeedSpecCount novFeedVerifyBlocked novFeedVerifyFail novFeedVerifyCmds novFeedHealth novFeedMemDrift novFeedMemTotal novFeedAwaiting novFeedObserved novFeedAutoRtk novRemoteSummary novRemoteRunning novRemoteStopped novRemoteBindLocal novRemoteBindLan novRemoteBindPublic novSetupNeeds novSyncStaleHint novSyncConflictErr novLockBusyErr ' +
    'plEnqueueBtn plEnqueuedOk plEnqueueTooLong plEnqueueLocked plEnqueueFull plEnqueueFailed plRebindSession plEmptyResetBtn plDraftProtectPrompt ' +
    'novSynActXray novConnectedMeta novRefreshBtn novPresetLabel novPresetDesc novModulesLabel novModulesDesc novPrivacyOffline novPrivacyNetwork novToolsBadge novSynergyTitle novSynergyEmpty novPromoTitle novPromoDesc novPromoCopyBtn novPromoCopiedBtn ' +
    'advExportDesc advExportDone advImportDesc advImportOk advImportErr advResetDesc advResetConfirmBtn advResetCancelBtn advResetDone advDiagDesc advDiagCopyBtn advDiagCopied advDiagModeDrawer advDiagModeNative advDiagModePrism advDiagModeNone advStorageDesc advStorageScanning advStorageCopyCmdBtn advStorageCopiedCmd advStorageOffline advStorageIdleHint advStorageSummary advStorageWalSafe advStorageWalActive ' +
    'rnavExpandStepsBtn rnavFoldStepsBtn modThoughtTranslate modDescThoughtTranslate thoughtAdvSummary ' +
    'plErrMissingTitle plErrMissingBody plErrLimitReached plDiscardConfirmMsg plKeepEditingBtn plConfirmDiscardBtn plModeGroupLabel plOptAppend plOptReplace plVarsNeedBadge plSlashDirectOnly plDeletedUndoMsg plUndoBtn'
  ).split(' ');
  const PL_UI_COPY = {
    en:
      'Keyboard shortcuts|Shortcuts (Ctrl/Cmd+Shift+Alt+/)|agy-NOV settings|Chat, code, and commands stay in their original language.|Dark|Light|Stylized|Expand settings|Collapse settings|Follow window appearance|Customize appearance|Installed, awaiting connection.|Prompt Library & Command Palette|Search slash commands, templates, snippets, or agy-NOV prompts…|All|Slash|Templates|Mine|+ New|No matching prompts found|↑↓ Navigate · Enter inserts only (never auto-sends) · Esc Close|' +
      'Code & Speed|Safety & Gate|Context & Radar|Spec & Memory|Remote Alerts|' +
      'Minimal|Guard only|Core|Review, guard & X-Ray|Power|Core, radar, verify & spec|Local All|All local tools (remote off)|Full|All tools + remote alerts|' +
      'Diff Review|Guard|Context X-Ray|Turbo Tools|Session Radar|Verify Gate|Worktree|Spec Flow|Workspace Studio|Visual Canvas|Memory Graph|Prompt Ops|Mobile Remote|' +
      'Line diff notes|Pre-edit snapshots & secret firewall|Token & cache view|Fast search & logs|Watch active chats|Check files before done|Isolated task branches|Plan flow & write lock|Local docs & DB|Visual HTML canvas|Code-linked memory|Prompts & budget check|Mobile & IM alerts|' +
      'Guard, Auto-Accept & Verify active|Guard & Auto-Accept active|Auto-Accept is on. Enable agy-NOV Guard for file snapshots.|Enable Guard|Compact, Memory & X-Ray synced|Enable agy-NOV Memory to keep decisions after compact.|Enable Memory|Both radars are on. Turn off agy-Sag Radar.|Turn off duplicate|Watchdog & Verify gate synced|Queue pauses while Spec lock is active|agy-NOV v{ver} ready|' +
      'Status: |Guard blocked {blocked} · snapshots {snaps}| · confirm {n}|Spec lock active (queue paused)|{n} specs|Verify blocked|Verify failed|Verify checks: {n}|Health {n}|Memory review {n}|Memories {n}|Awaiting {n}|Watched chats {n}|Token saver: Auto|Remote {state} · {bind} · {en} active ({cfg} configured)|Running|Stopped|Localhost|Local network|Public link|Setup needed|Settings changed elsewhere. Refresh to sync.|Settings changed elsewhere. Reloaded latest.|Another window is saving. Retry shortly.|' +
      '+ Queue|Added to queue|Over 4,000 chars; trim first.|Paused by spec lock.|Queue full (20 max).|Cannot queue now.|Switch to this chat|Clear filters|Input has text. Click again to replace.|' +
      'Enable X-Ray|v{ver} · preset {preset}|Refresh|agy-NOV Presets|Switch agy-NOV tool sets in one click|Feature Switches|Toggle agy-NOV modules on demand|Local|On-Demand|{n} tools|Synergy Suggestions|Active features are well paired with no extra suggestions|Pair with agy-NOV|Install agy-NOV for change review, file snapshots, and workspace usage.|Copy Command|Copied ✓|' +
      'Download & copy your current agy-Sag settings|Exported & copied settings|Paste or pick config file; applied immediately after validation|Imported configuration applied|Invalid configuration JSON|Restore factory recommended defaults (preserves bookmarks & custom packs)|Confirm Reset?|Cancel|Restored default settings|View current language, active features & connection status|Copy Status Info|Copied status info|Drawer|Settings Panel|Embedded|Background|Read-only check of local conversation storage usage and counts.|Scanning…|Copy Backup Command|Command Copied|Background service unavailable — unable to scan in UI|Click "Audit Storage" to inspect local cache usage (read-only)|Total {total} ({files} files) · {sessions} sessions · {convs} chats · DB {wal} · {orphans} leftover|Idle|In Use|' +
      '⊞ Expand Steps|⊟ Fold Steps|Thought & Title Translation|Optional: translate thinking blocks and sidebar titles via MT, Ollama, or custom model API|Translate thinking and titles|' +
      'Please enter a snippet title|Please enter a prompt body|Maximum 100 custom snippets reached|Discard unsaved snippet edits?|Keep Editing|Discard|Insert mode|Append|Replace|Need {n}|Runs directly in composer only|Snippet removed|Undo',
    'zh-CN':
      '快捷键|快捷键 (Ctrl/Cmd+Shift+Alt+/)|agy-NOV 设置|保留对话、代码和命令原文。|深色皮肤|浅色皮肤|特色风格|展开设置|收起设置|跟随窗口明暗|调整外观|已安装，等待连接|提示词库与命令面板|搜索斜杠指令、工程模板、自定义片段或 agy-NOV 模板…|全部|斜杠|内置模板|我的片段|+ 新建片段|未找到匹配的提示词模板|↑↓ 选择 · Enter 仅填入不自动发送 · Esc 关闭|' +
      '代码与极速|安全与门禁|透视与雷达|规则与记忆|远程提醒|' +
      '极简护盾|仅安全护盾|核心默认|审阅、护盾与透视|进阶常用|常用工具、雷达与校验|全本地能力|全本地开启（远程关）|全套启用|含远程提醒全部开启|' +
      '修改审阅|安全护盾|用量透视|极速检索|多会话雷达|完成校验门|工作树|规则写锁|本地文档库|视觉画布|长期记忆|模板体检|远程提醒|' +
      '行内修改批注|改前快照与密钥防护|Token 与缓存占比|批量检索与日志|汇总会话状态|收尾校验文件与指令|隔离并行任务分支|任务流程与写锁|只读看文档与库|安全渲染图表卡片|代码锚定长期记忆|模板与空间体检|手机与消息审批|' +
      '护盾、自动审批与校验门协同中|护盾与自动审批已双层保护|已开自动审批，可开启 agy-NOV 护盾做改前快照|开启护盾|防爆、记忆与透视协同中|建议开启 agy-NOV 记忆以跨压缩留存决策|开启记忆|双侧雷达同时开启，可关 agy-Sag 侧栏聚光|关闭重复|卡顿监测与校验门协同中|规划写锁生效时自动暂停排队|agy-NOV v{ver} 已就绪|' +
      '运行动态：|护盾拦截 {blocked} · 快照 {snaps}| · 待确认 {n}|写锁生效中（排队已暂停）|{n} 份规则|校验门已拦截|校验未通过|校验项 {n}|状态分 {n}|待核对记忆 {n}|已存记忆 {n}|待处理 {n}|跟踪对话 {n}|自动精简输出|远程{state} · {bind} · 已用 {en} 个渠道（共配 {cfg} 个）|运行中|未运行|仅本机|局域网|公网|待初始化|其他窗口已改设置，请刷新对齐。|保存前配置已变化，已加载最新。|另一窗口正写入设置，请稍后重试。|' +
      '+ 排队|已加入排队|超 4000 字上限，请精简后再排队|写锁生效中，请先解锁|排队已满（20 条）|暂时无法排队|切到当前对话|清空筛选|已有草稿，再点一次确认覆盖|' +
      '开启用量透视|v{ver} · 预设 {preset}|刷新|agy-NOV 场景预设|一键切换常用能力组合|功能开关|直接开关 agy-NOV 各项能力|本地|按需联网|{n} 工具|联动建议|当前搭配协调，暂无补充建议|推荐搭配 agy-NOV|安装 agy-NOV 后，可使用改动审阅、文件快照和工作区用量。|复制命令|已复制 ✓|' +
      '下载并复制当前的全部设置|已导出并复制配置|粘贴或选择配置文件，校验后立即生效|已应用导入的配置|配置格式无效，未做修改|恢复到初始推荐设置（保留已存书签与自定义词库）|确认恢复？|取消|已恢复默认设置|查看当前插件语言、模块开关与运行状态|复制状态信息|已复制状态信息|侧边抽屉|设置面板|内嵌面板|后台运行|只读查看本地会话缓存占用大小与数量|检查中…|复制备份命令|已复制命令|后台服务未连接，无法在界面内检查|点击“开始检查”查看本地缓存占用（只读）|总计 {total}（{files} 文件）· 会话记录 {sessions} · 对话 {convs} · 数据库 {wal} · 残留项 {orphans}|空闲|读写中|' +
      '⊞ 展开步骤|⊟ 折叠步骤|思考过程与标题翻译|按需开启，支持机器翻译、本地模型或自定义大模型接口|思考过程与标题翻译|' +
      '请输入片段标题|请输入提示词正文|已达到 100 条自定义片段上限|确定放弃当前未保存修改吗？|继续编辑|放弃修改|插入方式|追加到末尾|替换原草稿|需填 {n} 项|此系统指令仅支持直接填入主输入框|已删除自定义片段|撤销删除',
    'zh-TW':
      '快速鍵|快速鍵 (Ctrl/Cmd+Shift+Alt+/)|agy-NOV 設定|保留對話、程式碼與命令原文。|深色皮膚|淺色皮膚|特色風格|展開設定|收合設定|跟隨視窗明暗|調整外觀|已安裝，等待連線|提示詞庫與命令面板|搜尋斜線指令、工程範本、自訂片段或 agy-NOV 範本…|全部|斜線|內建範本|我的片段|+ 新增片段|找不到符合條件的提示詞範本|↑↓ 選擇 · Enter 僅填入不自動送出 · Esc 關閉|' +
      '程式與極速|安全與門禁|透視與雷達|規則與記憶|遠端提醒|' +
      '極簡護盾|僅安全護盾|核心預設|審閱、護盾與透視|進階常用|常用工具、雷達與校驗|全本機能力|全本機開啟（遠端關）|全套啟用|含遠端提醒全部開啟|' +
      '修改審閱|安全護盾|用量透視|極速檢索|多會話雷達|完成校驗門|工作樹|規則寫鎖|本機資料庫|視覺畫布|長期記憶|範本體檢|遠端提醒|' +
      '行內修改批註|改前快照與金鑰防護|Token 與快取佔比|大量搜尋與日誌|彙整會話狀態|收尾校驗檔案與指令|隔離並行任務分支|任務流程與寫鎖|唯讀檢視文件與庫|安全呈現圖表卡片|程式錨定長期記憶|範本與空間體檢|手機與訊息核准|' +
      '護盾、自動核准與校驗門協同中|護盾與自動核准已雙層保護|已開自動核准，可開啟 agy-NOV 護盾做改前快照|開啟護盾|防爆、記憶與透視協同中|建議開啟 agy-NOV 記憶跨壓縮留存決策|開啟記憶|雙側雷達同時開啟，可關 agy-Sag 側欄聚光|關閉重複|停滯監測與校驗門協同中|規劃寫鎖生效時自動暫停排隊|agy-NOV v{ver} 已就緒|' +
      '運行動態：|護盾攔截 {blocked} · 快照 {snaps}| · 待確認 {n}|寫鎖生效中（排隊已暫停）|{n} 份規則|校驗門已攔截|校驗未通過|校驗項 {n}|健康分 {n}|待核對記憶 {n}|已存記憶 {n}|待處理 {n}|追蹤對話 {n}|自動精簡輸出|遠端{state} · {bind} · 已用 {en} 個通路（共設 {cfg} 個）|執行中|未執行|僅本機|區網|公網|待初始化|其他視窗已改設定，請重新整理對齊。|儲存前設定已變化，已載入最新。|另一視窗正寫入設定，請稍後再試。|' +
      '+ 排隊|已加入排隊|超 4000 字上限，請精簡後再排隊|寫鎖生效中，請先解鎖|佇列已滿（20 筆）|暫時無法排隊|切到目前對話|清除篩選|已有草稿，再點一次確認覆蓋|' +
      '開啟用量透視|v{ver} · 預設 {preset}|重新整理|agy-NOV 場景預設|一鍵切換常用能力組合|功能開關|直接開關 agy-NOV 各項能力|本機|按需聯網|{n} 工具|連動建議|目前搭配協調，暫無補充建議|推薦搭配 agy-NOV|安裝 agy-NOV 後，可使用變更審查、檔案快照和工作區用量。|複製命令|已複製 ✓|' +
      '下載並複製目前的全部設定|已匯出並複製設定|貼上或選擇設定檔，校驗後立即生效|已套用匯入的設定|設定格式無效，未做修改|恢復到初始推薦設定（保留已存書籤與自訂詞庫）|確認恢復？|取消|已恢復預設設定|檢視目前外掛語言、模組開關與執行狀態|複製狀態資訊|已複製狀態資訊|側邊抽屜|設定面板|內嵌面板|背景執行|唯讀檢視本機會話快取佔用大小與數量|檢查中…|複製備份指令|已複製指令|背景服務未連線，無法在介面內檢查|點擊「開始檢查」檢視本機快取佔用（唯讀）|總計 {total}（{files} 檔案）· 會話紀錄 {sessions} · 對話 {convs} · 資料庫 {wal} · 殘留項 {orphans}|閒置|讀寫中|' +
      '⊞ 展開步驟|⊟ 摺疊步驟|思考過程與標題翻譯|按需開啟，支援機器翻譯、本機模型或自訂大模型介面|思考過程與標題翻譯|' +
      '請輸入片段標題|請輸入提示詞內文|已達到 100 條自訂片段上限|確定要放棄未儲存的修改嗎？|繼續編輯|放棄修改|插入方式|附加到結尾|取代原草稿|需填 {n} 項|此系統指令僅支援直接填入主輸入框|已刪除自訂片段|復原刪除',
    ja:
      'キーボードショートカット|一覧 (Ctrl/Cmd+Shift+Alt+/)|agy-NOV 設定|チャットやコード、コマンドは原文のままにします。|ダーク|ライト|スタイル|設定を開く|設定を閉じる|ウィンドウの明暗に合わせる|外観の調整|インストール済み・接続待機中|プロンプト集とコマンドパレット|スラッシュコマンド、定型文、スニペットを検索…|すべて|スラッシュ|定型文|マイ定型|+ 新規|一致する項目はありません|↑↓ 移動 · Enter で挿入（自動送信なし）· Esc 閉じる|' +
      '高速化|安全保護|分析・監視|仕様・記憶|リモート|' +
      '最小構成|ガードのみ|基本セット|レビュー・ガード・X-Ray|実務セット|検索・レーダー・検証・仕様|全ローカル|リモート以外すべて|フル構成|リモート含む全機能|' +
      '差分レビュー|ガード|X-Ray|高速検索|会話レーダー|完了検証|作業ツリー|仕様フロー|ローカル閲覧|キャンバス|長期メモリ|定型管理|リモート通知|' +
      '行単位コメント|変更前スナップショット|トークン内訳|一括検索・圧縮|会話一覧監視|終了前チェック|並列ブランチ|仕様書とロック|ローカルDB閲覧|図表プレビュー|長期決定メモ|定型・容量確認|モバイル承認|' +
      'ガード・自動承認・検証が連携中|ガードと自動承認が有効|自動承認がオンです。agy-NOV ガードを追加できます。|ガード有効化|圧縮・記憶・X-Ray が連携中|圧縮前の記録に agy-NOV メモリを有効化できます。|メモリ有効化|両方の通知がオンです。agy-Sag 側をオフにできます。|重複をオフ|停止監視と完了検証が連携中|仕様ロック中は送信キューを一時停止|agy-NOV v{ver} 準備完了|' +
      '状況：|ブロック {blocked} · 保存 {snaps}| · 要確認 {n}|仕様ロック中（停止）|仕様 {n}件|検証停止|検証失敗|検証 {n}件|スコア {n}|要確認記憶 {n}|記憶 {n}件|待機 {n}|監視 {n}件|出力節約オン|リモート {state} · {bind} · 有効 {en}（設定 {cfg}）|稼働中|停止中|ローカル|LAN内|公開|未設定|別ウィンドウで変更あり。更新してください。|保存前に設定が変化し再読込しました。|別ウィンドウが保存中です。|' +
      '+ キュー|キュー追加済み|4,000字超過のため短縮してください。|仕様ロック中のため追加不可。|キュー満杯（20件）。|現在追加できません。|この会話へ切替|フィルタ解除|入力済みです。再押下で置換。|' +
      'X-Ray 有効化|v{ver} · 構成 {preset}|更新|agy-NOV 構成セット|よく使う機能の組み合わせを一括切替|機能スイッチ|agy-NOV の各機能を個別に切替|ローカル|必要時のみ通信|{n} 機能|連携の提案|現在の組み合わせは適切です|agy-NOV との併用|agy-NOV を追加すると変更レビュー、変更前保存、使用量集計が使えます。|コマンドをコピー|コピー済み ✓|' +
      '現在の設定を書き出してコピーします|設定を書き出しました|設定 JSON を貼り付けると検証後にすぐ反映されます|設定を検証して読み込みました|設定 JSON の形式が正しくありません|初期推奨設定へ戻します（ブックマークと辞書は保持）|リセット実行|キャンセル|初期設定に戻しました|現在の言語、有効な機能、接続状態を確認|状態情報をコピー|状態情報をコピー済み|ドロワー|設定パネル|埋め込み|バックグラウンド|会話データと容量を読み取り専用で確認します（変更なし）|確認中…|バックアップコマンドをコピー|コピー済み ✓|バックグラウンド未接続のため取得できません|「診断開始」を押すと保存サイズや不要フォルダを確認できます|合計 {total}（{files} 件）· 会話データ {sessions} 件 · チャット {convs} 件 · 記録状態 {wal} · 空 {orphans} 件|待機|書き込み中|' +
      '⊞ 手順を展開|⊟ 手順を畳む|思考・タイトル翻訳|必要に応じて有効化（機械翻訳・ローカル LLM・API 対応）|思考とタイトルを翻訳|' +
      'スニペットのタイトルを入力してください|プロンプト本文を入力してください|カスタムスニペットの上限（100件）に達しました|未保存の変更を破棄しますか？|編集を続ける|破棄|挿入方式|末尾に追記|下書きを置換|要入力 {n}|システムコマンドは直接入力欄にのみ挿入できます|スニペットを削除しました|元に戻す',
    ko:
      '단축키|단축키 (Ctrl/Cmd+Shift+Alt+/)|agy-NOV 설정|대화, 코드, 명령어는 원문을 유지합니다.|어두운 테마|밝은 테마|스타일 테마|설정 펼치기|설정 접기|창 밝기 자동 맞춤|모양 조정|설치됨 · 연결 대기 중|프롬프트 라이브러리 및 명령 팔레트|슬래시 명령, 템플릿, 스니펫 검색…|전체|슬래시|템플릿|내 스니펫|+ 새로 만들기|일치하는 항목이 없습니다|↑↓ 이동 · Enter로 삽입(자동 전송 안 함) · Esc 닫기|' +
      '코드·속도|안전·검증|분석·레이더|사양·메모리|모바일 알림|' +
      '최소 보호|가드만 켜기|기본 추천|리뷰·가드·X-Ray|실무 확장|검색·레이더·검증·사양|로컬 전체|원격 제외 모두 켜기|전체 기능|원격 알림 포함 전체|' +
      '변경 리뷰|가드|사용량 X-Ray|고속 검색|세션 레이더|완료 검증|워크트리|사양 잠금|로컬 자료|캔버스|장기 메모리|프롬프트|원격 알림|' +
      '줄 단위 리뷰|수정 전 스냅샷|토큰·캐시 분석|빠른 검색·로그|대화 상태 요약|완료 전 파일 검증|격리 작업 트리|설계·쓰기 잠금|로컬 DB 읽기|시각화 미리보기|코드 연동 기억|템플릿·공간 점검|모바일·IM 승인|' +
      '가드·자동 승인·검증 연동 중|가드와 자동 승인 활성|자동 승인 켜짐. 스냅샷용 agy-NOV 가드 추천.|가드 켜기|압축·메모리·X-Ray 연동|압축 전 결정 보존을 위해 메모리 추천.|메모리 켜기|양쪽 레이더 켜짐. agy-Sag 레이더를 끄세요.|중복 끄기|지연 감시·완료 검증 연동 중|사양 잠금 중 대기열 자동 정지|agy-NOV v{ver} 준비됨|' +
      '상태: |차단 {blocked} · 스냅샷 {snaps}| · 확인 {n}|사양 잠금(정지됨)|사양 {n}개|검증 차단|검증 실패|검증 {n}개|점수 {n}|확인 필요 {n}|메모리 {n}|대기 {n}|감시 대화 {n}|출력 절약 자동|원격 {state} · {bind} · 활성 {en}(설정 {cfg})|실행 중|중지됨|로컬만|로컬망|공개 링크|설정 필요|다른 창에서 설정 변경됨. 새로고침 필요.|저장 전 변경되어 최신 값 불러옴.|다른 창이 저장 중입니다.|' +
      '+ 대기열|대기열 추가됨|4,000자 초과. 줄여서 추가하세요.|사양 잠금으로 정지됨.|대기열 가득 참(20개).|추가할 수 없습니다.|이 대화로 전환|필터 지우기|텍스트 있음. 다시 누르면 덮어씁니다.|' +
      'X-Ray 켜기|v{ver} · 구성 {preset}|새로고침|agy-NOV 프리셋|자주 쓰는 도구 구성을 한 번에 전환|기능 스위치|agy-NOV 기능을 개별적으로 켜고 끄기|로컬|필요 시 연결|{n}개 도구|연동 제안|현재 구성이 알맞아 추가 제안이 없습니다|agy-NOV 연동 안내|agy-NOV를 설치하면 변경 리뷰, 수정 전 백업, 사용량 확인을 함께 쓸 수 있습니다.|명령 복사|복사됨 ✓|' +
      '현재 agy-Sag 설정을 파일로 내보내고 복사합니다|설정을 내보내고 복사했습니다|설정 JSON을 붙여 넣으면 검증 후 바로 적용됩니다|가져온 설정을 적용했습니다|유효한 설정 JSON이 아닙니다|초기 추천 설정으로 되돌립니다(북마크와 사용자 사전 유지)|초기화 확인|취소|기본 설정으로 복원했습니다|현재 언어, 활성 기능, 연결 상태를 확인합니다|상태 정보 복사|상태 복사됨|서랍|설정 창|내장 패널|백그라운드|대화 데이터와 저장소 상태를 읽기 전용으로 점검합니다|점검 중…|백업 명령 복사|명령 복사됨|백그라운드 서비스가 연결되지 않아 점검할 수 없습니다|«점검 시작»을 눌러 로컬 데이터 용량과 빈 폴더를 확인하세요|전체 {total} ({files}개 파일) · 세션 {sessions}개 · 대화 {convs}개 · 기록 {wal} · 빈 항목 {orphans}개|유휴|기록 중|' +
      '⊞ 단계 펼치기|⊟ 단계 접기|사고·제목 번역|필요 시 활성화(기계 번역, Ollama, 사용자 지정 API 지원)|사고 및 제목 번역|' +
      '스니펫 제목을 입력하세요|프롬프트 본문을 입력하세요|사용자 지정 스니펫 최대 개수(100개)에 도달했습니다|저장하지 않은 수정 사항을 버릴까요?|계속 편집|버리기|삽입 방식|끝에 추가|초안 바꾸기|입력 {n}개|시스템 명령은 입력란에 직접만 입력할 수 있습니다|스니펫을 삭제했습니다|실행 취소',
    es:
      'Atajos de teclado|Atajos (Ctrl/Cmd+Shift+Alt+/)|Ajustes de agy-NOV|Las conversaciones, el código y los comandos se mantienen en su idioma original.|Oscuros|Claros|Estilizados|Expandir ajustes|Contraer ajustes|Seguir el tema de la ventana|Personalizar apariencia|Instalado, esperando conexión.|Biblioteca de prompts y paleta|Buscar comandos /, plantillas o fragmentos…|Todo|Barra /|Plantillas|Míos|+ Nuevo|Sin resultados coincidentes|↑↓ Navegar · Intro solo inserta (no envía) · Esc Cerrar|' +
      'Código|Seguridad|Radar|Normas|Remoto|' +
      'Mínimo|Solo escudo|Básico|Revisión, escudo y X-Ray|Avanzado|Más búsqueda, radar, validación y normas|Local|Todo local (sin remoto)|Completo|Todo con alertas remotas|' +
      'Revisión|Escudo|X-Ray|Turbo|Radar|Validación|Ramas|Normas|Estudio|Lienzo|Memoria|Ops|Remoto|' +
      'Notas en línea|Copias y filtro|Tokens y caché|Búsqueda rápida|Chats activos|Control final|Ramas aisladas|Bloqueo de plan|Lectura local|Vista visual|Memoria ligada|Plantillas|Móvil e IM|' +
      'Escudo, autoaprobación y validación activos|Escudo y autoaprobación activos|Autoaprobación activa. Activa agy-NOV Guard.|Activar escudo|Compresión, memoria y X-Ray listos|Activa agy-NOV Memory para conservar notas.|Activar memoria|Ambos radares activos. Apaga el de agy-Sag.|Apagar duplicado|Monitor y validación final listos|Cola pausada por bloqueo de plan|agy-NOV v{ver} listo|' +
      'Estado: |Bloqueos {blocked} · copias {snaps}| · confirmar {n}|Bloqueo activo (pausa)|{n} normas|Validación bloqueada|Validación fallida|Chequeos: {n}|Salud {n}|Revisar {n}|Memorias {n}|Espera {n}|Chats {n}|Ahorro: Auto|Remoto {state} · {bind} · {en} activos ({cfg} conf.)|Activo|Parado|Local|Red local|Público|Falta conf.|Cambios en otra ventana. Actualiza.|Cambió antes de guardar; recargado.|Otra ventana está guardando.|' +
      '+ Cola|Encolado|Más de 4.000 caracteres.|Bloqueo de plan activo.|Cola llena (20 máx.).|No se puede encolar.|Usar este chat|Limpiar filtros|Ya hay texto. Pulsa otra vez para reemplazar.|' +
      'Activar X-Ray|v{ver} · perfil {preset}|Actualizar|Perfiles agy-NOV|Cambia conjuntos de herramientas con un clic|Interruptores|Activa o desactiva funciones de agy-NOV|Local|Bajo demanda|{n} herram.|Sugerencias de enlace|La combinación actual funciona bien|Usar con agy-NOV|Instala agy-NOV para revisión de cambios, copias previas y control de consumo.|Copiar comando|Copiado ✓|' +
      'Descarga y copia tu configuración actual|Configuración exportada y copiada|Pega un JSON para validarlo y aplicarlo al instante|Configuración importada|Formato JSON inválido|Restaura los valores iniciales sin borrar marcadores|Confirmar|Cancelar|Valores iniciales restaurados|Consulta el idioma, módulos activos y estado|Copiar resumen|Resumen copiado|Panel lateral|Ventana de ajustes|Integrado|Segundo plano|Revisión de solo lectura del almacenamiento local|Analizando…|Copiar comando de respaldo|Comando copiado|Servicio de fondo no disponible ahora|Pulsa «Revisar almacenamiento» para inspeccionar el uso local|Total {total} ({files} archivos) · {sessions} sesiones · {convs} chats · Registro {wal} · {orphans} sueltos|Libre|En uso|' +
      '⊞ Desplegar pasos|⊟ Plegar pasos|Traducción de ideas y títulos|Opcional: traduce el razonamiento y los títulos mediante MT, Ollama o API propia|Traducir ideas y títulos|' +
      'Introduce un título|Introduce el texto del prompt|Límite de 100 fragmentos alcanzado|¿Descartar los cambios sin guardar?|Seguir editando|Descartar|Modo de inserción|Añadir al final|Reemplazar|Faltan {n}|Solo ejecutable directo en el campo|Fragmento eliminado|Deshacer',
    fr:
      'Raccourcis clavier|Raccourcis (Ctrl/Cmd+Shift+Alt+/)|Paramètres agy-NOV|Les discussions, le code et les commandes restent dans leur langue d’origine.|Sombres|Clairs|Stylisés|Déplier les réglages|Replier les réglages|Suivre l’apparence de la fenêtre|Personnaliser l’apparence|Installé, en attente de connexion.|Bibliothèque de prompts et palette|Rechercher commandes /, modèles ou extraits…|Tout|Commandes /|Modèles|Mes extraits|+ Nouveau|Aucun prompt correspondant|↑↓ Naviguer · Entrée insère sans envoyer · Échap Fermer|' +
      'Code|Sécurité|Radar|Règles|Distant|' +
      'Minimaliste|Garde seul|Essentiel|Revue, garde & X-Ray|Avancé|Plus recherche, radar & vérif|Tout local|Tout local (distant coupé)|Complet|Tout incl. alertes distantes|' +
      'Revue|Garde|X-Ray|Turbo|Radar|Vérif.|Arbres isolés|Règles|Studio|Canevas|Mémoire|Ops|Distant|' +
      'Notes de diff|Instantanés & secrets|Jetons & cache|Recherche rapide|Chats suivis|Contrôle final|Arbres isolés|Verrou de plan|Lecture locale|Aperçu HTML|Mémoire codée|Modèles Ops|Mobile & IM|' +
      'Garde, auto-approbation et vérif actifs|Garde et auto-approbation actifs|Auto-approbation active. Activez agy-NOV Guard.|Activer garde|Compactage, mémoire et X-Ray liés|Activez agy-NOV Memory pour garder les notes.|Activer mémoire|Doublon de radar. Coupez celui d’agy-Sag.|Couper doublon|Veille et vérif finale actives|File en pause sous verrou de plan|agy-NOV v{ver} prêt|' +
      'En direct : |Garde {blocked} · copies {snaps}| · confirmer {n}|Verrou actif (pause)|{n} règles|Vérif bloquée|Vérif échouée|Tests : {n}|Santé {n}|À revoir {n}|Mémoires {n}|Attente {n}|Suivis {n}|Économie : Auto|Distant {state} · {bind} · {en} actifs ({cfg} conf.)|Actif|Arrêté|Local|Réseau local|Public|À configurer|Modifié ailleurs. Actualisez.|Modifié avant envoi ; rechargé.|Autre fenêtre en écriture.|' +
      '+ File|Ajouté|Plus de 4 000 caractères.|Verrou de plan actif.|File pleine (20 max).|Ajout impossible.|Passer à ce chat|Effacer filtres|Texte présent. Cliquez encore pour remplacer.|' +
      'Activer X-Ray|v{ver} · profil {preset}|Actualiser|Profils agy-NOV|Changez les modules agy-NOV en un clic|Interrupteurs|Activez chaque module agy-NOV selon vos besoins|Local|À la demande|{n} outils|Suggestions d’association|Vos réglages actuels sont bien assortis|Associer à agy-NOV|Installez agy-NOV pour la revue de code, les sauvegardes et le suivi local.|Copier la commande|Copié ✓|' +
      'Télécharge et copie vos réglages actuels|Réglages exportés et copiés|Collez un fichier JSON pour le valider et l’appliquer|Réglages importés et appliqués|Format JSON invalide|Rétablit les réglages d’origine (garde favoris et dictionnaires)|Confirmer ?|Annuler|Réglages par défaut rétablis|Affiche la langue, les modules actifs et l’état|Copier l’état|État copié|Tiroir|Panneau réglages|Intégré|Arrière-plan|Contrôle en lecture seule des données locales|Analyse…|Copier la commande de sauvegarde|Commande copiée|Service d’arrière-plan indisponible|Cliquez sur « Analyser le stockage » pour voir l’espace utilisé|Total {total} ({files} fichiers) · {sessions} sessions · {convs} chats · Journal {wal} · {orphans} restants|Inactif|Actif|' +
      '⊞ Déplier étapes|⊟ Replier étapes|Traduction des pensées et titres|En option : traduit les blocs de réflexion et titres via MT, Ollama ou API perso|Traduire pensées et titres|' +
      'Saisissez un titre|Saisissez le texte du prompt|Limite de 100 extraits atteinte|Abandonner les modifications non enregistrées ?|Continuer|Abandonner|Mode d’insertion|Ajouter|Remplacer|{n} requis|Exécution directe uniquement dans le champ|Extrait supprimé|Annuler',
    de:
      'Tastenkürzel|Tastenkürzel (Ctrl/Cmd+Shift+Alt+/)|agy-NOV Einstellungen|Chats, Code und Befehle bleiben in der Originalsprache.|Dunkel|Hell|Stilisiert|Einstellungen öffnen|Einstellungen schließen|Fensterdarstellung folgen|Darstellung anpassen|Installiert, warte auf Verbindung.|Prompt-Bibliothek & Befehlspalette|Slash-Befehle, Vorlagen oder Snippets suchen…|Alle|Befehle /|Vorlagen|Eigene|+ Neu|Keine passenden Einträge|↑↓ Wählen · Enter fügt nur ein · Esc Schließen|' +
      'Code|Schutz|Radar|Regeln|Fernzugriff|' +
      'Minimalmodus|Nur Schutz|Basis|Review, Schutz & X-Ray|Erweitert|Plus Suche, Radar & Prüfung|Alles lokal|Alles lokal (Fernzugriff aus)|Voll|Alles inkl. Fernhinweise|' +
      'Review|Schutz|X-Ray|Turbo|Radar|Prüfung|Arbeitsbäume|Regeln|Studio|Canvas|Gedächtnis|Ops|Fernzugriff|' +
      'Diff-Notizen|Snapshots & Schutz|Token & Cache|Schnellsuche|Aktive Chats|Abschlussprüfung|Task-Worktrees|Schreibsperre|Lokale Daten|HTML-Vorschau|Code-Gedächtnis|Prompt-Ops|Mobil & IM|' +
      'Schutz, Auto-Freigabe & Prüfung aktiv|Schutz & Auto-Freigabe aktiv|Auto-Freigabe an. Aktiviere agy-NOV Guard.|Schutz an|Komprimierung, Gedächtnis & X-Ray verknüpft|Aktiviere agy-NOV Memory für Langzeitnotizen.|Memory an|Beide Radare an. Schalte agy-Sag Radar aus.|Duplikat aus|Wächter & Abschlussprüfung aktiv|Warteschlange pausiert bei Schreibsperre|agy-NOV v{ver} bereit|' +
      'Live-Status: |Blockiert {blocked} · Snapshots {snaps}| · bestätigen {n}|Sperre aktiv (Pause)|{n} Regeln|Prüfung gestoppt|Prüfung fehlgeschlagen|Checks: {n}|Wert {n}|Prüfen {n}|Einträge {n}|Wartend {n}|Chats {n}|Sparer: Auto|Fern {state} · {bind} · {en} aktiv ({cfg} eina.)|Läuft|Stopp|Lokal|LAN|Öffentlich|Einrichten|Woanders geändert. Aktualisieren.|Vor Speichern geändert; neu geladen.|Anderes Fenster speichert gerade.|' +
      '+ Einreihen|Eingereiht|Über 4.000 Zeichen.|Durch Schreibsperre pausiert.|Warteschlange voll (20).|Jetzt nicht möglich.|Chat wechseln|Filter leeren|Text vorhanden. Nochmal klicken zum Ersetzen.|' +
      'X-Ray aktivieren|v{ver} · Profil {preset}|Aktualisieren|agy-NOV Profile|Funktionsgruppen mit einem Klick umschalten|Funktionsschalter|Einzelne agy-NOV Module nach Bedarf schalten|Lokal|Bei Bedarf online|{n} Tools|Verknüpfungstipps|Aktive Funktionen greifen sauber ineinander|Mit agy-NOV erweitern|Installiere agy-NOV für Diff-Review, Dateisicherungen und Verbrauchsdaten.|Befehl kopieren|Kopiert ✓|' +
      'Aktuelle agy-Sag Einstellungen laden und kopieren|Einstellungen exportiert|JSON einfügen, prüfen und sofort übernehmen|Konfiguration übernommen|Ungültiges JSON-Format|Stellt Standardwerte wieder her (Lesezeichen bleiben erhalten)|Wirklich zurücksetzen?|Abbrechen|Standardwerte wiederhergestellt|Sprache, aktive Module und Verbindungsstatus prüfen|Statusinfo kopieren|Status kopiert|Seitenleiste|Einstellungsdialog|Eingebettet|Hintergrund|Schreibgeschützte Prüfung der lokalen Speicherdaten|Prüfe…|Backup-Befehl kopieren|Befehl kopiert|Hintergrunddienst nicht verbunden – Prüfung derzeit gesperrt|Klicke «Speicher prüfen», um den lokalen Speicherplatz anzusehen|Gesamt {total} ({files} Dateien) · {sessions} Sitzungen · {convs} Chats · DB {wal} · {orphans} Reste|Frei|Belegt|' +
      '⊞ Schritte aufklappen|⊟ Schritte einklappen|Denkschritte & Titel übersetzen|Optional: übersetzt Gedankenblöcke und Titel per MT, Ollama oder eigener API|Gedanken & Titel übersetzen|' +
      'Bitte einen Titel eingeben|Bitte einen Prompt-Text eingeben|Limit von 100 Snippets erreicht|Ungespeicherte Änderungen verwerfen?|Weiter bearbeiten|Verwerfen|Einfügemodus|Anhängen|Ersetzen|{n} Felder|Systembefehl nur direkt im Eingabefeld nutzbar|Snippet entfernt|Rückgängig',
    ru:
      'Горячие клавиши|Клавиши (Ctrl/Cmd+Shift+Alt+/)|Настройки agy-NOV|Переписка, код и команды остаются на исходном языке.|Тёмные|Светлые|Особые стили|Развернуть настройки|Свернуть настройки|Подстраиваться под тему окна|Настройка вида|Установлено, ожидание подключения.|Библиотека промптов и команды|Поиск /-команд, шаблонов и фрагментов…|Все|Команды /|Шаблоны|Мои|+ Создать|Подходящие шаблоны не найдены|↑↓ Выбор · Enter только вставляет · Esc Закрыть|' +
      'Код|Щит|Радар|План|Удалённо|' +
      'Минимум|Только щит|Базовый|Ревью, щит и X-Ray|Расширенный|Плюс поиск, радар и проверка|Всё локально|Только локально (без удал.)|Полный|Всё с удалённым доступом|' +
      'Ревью|Щит|X-Ray|Ускоритель|Радар|Проверка|Ветки задач|План|Студия|Холст|Память|Ops|Удалённо|' +
      'Замечания Diff|Снимки и ключи|Токены и кэш|Быстрый поиск|Активные чаты|Итоговый тест|Ветки задач|Блокировка плана|Локальные БД|Просмотр схем|Память решений|Шаблоны Ops|Телефон и IM|' +
      'Щит, автоподтверждение и проверка активны|Щит и автоподтверждение активны|Включено автоподтверждение. Включите щит agy-NOV.|Включить щит|Сжатие, память и X-Ray согласованы|Включите память agy-NOV для сохранения решений.|Включить память|Оба радара включены. Отключите радар agy-Sag.|Убрать дубль|Контроль и проверка стопа работают|Очередь на паузе при блокировке плана|agy-NOV v{ver} готов|' +
      'Статус: |Блок {blocked} · снимки {snaps}| · подтв. {n}|Блокировка (пауза)|Правил: {n}|Проверка стоп|Ошибка проверки|Проверок: {n}|Оценка {n}|Проверить {n}|Память {n}|Ожидание {n}|Чатов {n}|Авто-экономия|Доступ {state} · {bind} · вкл. {en} ({cfg})|Идёт|Стоп|Локально|Лок. сеть|Публичный|Настроить|Изменено в другом окне. Обновите.|Изменено до сохранения; обновлено.|Другое окно сохраняет настройки.|' +
      '+ Очередь|В очереди|Больше 4 000 знаков.|Пауза из-за блокировки.|Очередь полна (20).|Сейчас недоступно.|К этому чату|Сброс фильтра|Есть черновик. Нажмите снова для замены.|' +
      'Включить X-Ray|v{ver} · набор {preset}|Обновить|Наборы agy-NOV|Быстрое переключение наборов инструментов|Переключатели функций|Включайте и отключайте нужные модули agy-NOV|Локально|По запросу|{n} инстр.|Советы по связке|Включённые функции согласованы без конфликтов|Связка с agy-NOV|Установите agy-NOV для ревью изменений, снимков файлов и учёта квот.|Скопировать команду|Скопировано ✓|' +
      'Сохранить и скопировать текущие настройки|Настройки скопированы|Вставьте JSON конфигурации для проверки и применения|Настройки применены|Неверный формат JSON|Сбросить настройки по умолчанию (закладки и словари сохранятся)|Подтвердить сброс?|Отмена|Настройки по умолчанию восстановлены|Язык, активные модули и состояние подключения|Скопировать сводку|Сводка скопирована|Боковая панель|Панель настроек|Встроено|Фоновый режим|Проверка локальных данных без внесения изменений|Проверка…|Команда резервной копии|Скопировано ✓|Фоновая служба недоступна в интерфейсе|Нажмите «Проверить диск», чтобы оценить размер локального кэша|Всего {total} ({files} файл.) · {sessions} сесс. · {convs} чатов · Журнал {wal} · {orphans} пустых|Свободен|Активен|' +
      '⊞ Показать шаги|⊟ Свернуть шаги|Перевод мыслей и заголовков|По желанию: переводит размышления и заголовки через MT, Ollama или свой API|Перевод размышлений и названий|' +
      'Укажите заголовок|Введите текст промпта|Достигнут лимит в 100 шаблонов|Отменить несохранённые правки?|Продолжить|Сбросить|Режим вставки|В конец|Заменить|Нужно полей: {n}|Системная команда вставляется только напрямую|Шаблон удалён|Отменить',
    'pt-BR':
      'Atajos de teclado|Atalhos (Ctrl/Cmd+Shift+Alt+/)|Ajustes agy-NOV|Conversas, código e comandos permanecem no idioma original.|Escuros|Claros|Estilizados|Expandir ajustes|Recolher ajustes|Seguir aparência da janela|Personalizar aparência|Instalado, aguardando conexão.|Biblioteca de prompts e paleta|Buscar comandos /, modelos ou trechos…|Tudo|Barra /|Modelos|Meus|+ Novo|Nenhum prompt encontrado|↑↓ Navegar · Enter apenas insere (não envia) · Esc Fechar|' +
      'Código|Proteção|Radar|Plano|Remoto|' +
      'Mínimo|Só escudo|Essencial|Revisão, escudo e raio-X|Avançado|Mais busca, radar e validação|Local|Tudo local (remoto off)|Completo|Tudo com alertas remotos|' +
      'Revisão|Escudo|Raio-X|Turbo|Radar|Validação|Ramos|Plano|Estúdio|Tela|Memória|Ops|Remoto|' +
      'Notas em diffs|Snapshots e filtro|Tokens e cache|Busca e logs|Chats ativos|Checagem final|Ramos isolados|Trava de plano|Dados locais|Preview HTML|Memória no código|Modelos Ops|Celular e IM|' +
      'Escudo, autoaprovação e validação ativos|Escudo e autoaprovação ativos|Autoaprovação ligada. Ligue agy-NOV Guard.|Ligar escudo|Compactação, memória e raio-X unidos|Ligue a memória agy-NOV para guardar notas.|Ligar memória|Dois radares ligados. Desligue o agy-Sag.|Tirar duplicado|Monitor e validação final atuando|Fila pausada durante trava de plano|agy-NOV v{ver} pronto|' +
      'Ao vivo: |Bloqueios {blocked} · cópias {snaps}| · conf. {n}|Trava ativa (pausa)|{n} planos|Validação travou|Validação falhou|Checagens: {n}|Saúde {n}|Revisar {n}|Memórias {n}|Aguardando {n}|Chats {n}|Economia: Auto|Remoto {state} · {bind} · {en} ativos ({cfg} conf.)|Ativo|Parado|Local|Rede local|Público|Configurar|Mudou em outra janela. Atualize.|Mudou antes de salvar; recarregado.|Outra janela está salvando.|' +
      '+ Fila|Na fila|Passou de 4.000 letras.|Pausado pela trava.|Fila cheia (20 máx.).|Indisponível agora.|Ir para este chat|Limpar filtros|Já há texto. Clique de novo para substituir.|' +
      'Ligar Raio-X|v{ver} · perfil {preset}|Atualizar|Perfis agy-NOV|Alterne conjuntos de ferramentas com um clique|Alternar módulos|Ative ou desative funções do agy-NOV sob demanda|Local|Sob demanda|{n} ferram.|Sugestões de uso conjunto|Os recursos ativos estão bem combinados|Combine com agy-NOV|Instale o agy-NOV para revisão de alterações, cópias prévias e métricas locais.|Copiar comando|Copiado ✓|' +
      'Baixar e copiar os ajustes atuais|Ajustes exportados e copiados|Cole um JSON para validar e aplicar imediatamente|Configuração importada|JSON inválido|Restaurar padrão inicial sem apagar favoritos ou dicionários|Confirmar?|Cancelar|Padrões restaurados|Exibir idioma atual, recursos ativos e estado|Copiar resumo|Resumo copiado|Gaveta lateral|Painel de ajustes|Integrado|Segundo plano|Verificação somente leitura dos dados locais|Verificando…|Copiar comando de cópia|Copiado ✓|Serviço em segundo plano indisponível|Clique em «Verificar dados» para inspecionar o cache local|Total {total} ({files} arq.) · {sessions} sessões · {convs} chats · Registro {wal} · {orphans} vazios|Livre|Em uso|' +
      '⊞ Expandir etapas|⊟ Recolher etapas|Tradução de ideias e títulos|Opcional: traduz blocos de raciocínio e títulos por MT, Ollama ou API própria|Traduzir raciocínio e títulos|' +
      'Digite um título|Digite o texto do prompt|Limite de 100 trechos atingido|Descartar edições não salvas?|Continuar|Descartar|Modo de inserção|Anexar|Substituir|{n} campos|Comando direto apenas no campo principal|Trecho removido|Desfazer',
  };
  function getQueueStrings(lang) {
    const loc = normalizeLang(lang);
    const copy = QUEUE_COPY[loc === 'yue' ? 'zh-TW' : loc] || QUEUE_COPY.en;
    return Object.fromEntries(copy.split('|').map((value, i) => [QUEUE_KEYS[i], value]));
  }
  const UX_KEYS = (
    'aaConfirmLiveBody aaConfirmLiveBtn aaConfirmLiveTitle aaConfirmPolicyBody aaConfirmPolicyBtn aaConfirmPolicyTitle ' +
    'aaCustomAllInvalid aaCustomPartialSaved aaModeGroupLabel aaModeLabel aaPolicyGroupLabel aaStatusLiveShort aaStatusLiveTemplate ' +
    'advGroupBackup advGroupMaintenance advImportDryRunInsteadBtn advImportIgnoredKeys advImportLiveAaTitle advImportLiveAaBody ' +
    'advImportMergeDesc advImportMergedOk advImportNoDiff advImportNoValidKeys advImportPreviewTitle advImportUndoBtn advImportUndone ' +
    'approvalPausedShort convBmCount convFocusDesc convGroupAssist convGroupCompact convGroupExport convGroupPrompts convGroupReading ' +
    'convPlManageDesc convPlManageLabel convPlManageSummary convPlPickFileBtn ' +
    'goToAutoAccept goToBookmarks goToCompact goToDrafts goToExport goToLanguage goToPrompts goToQueue goToQuota goToRadar goToReading goToTheme goToThought goToWatchdog ' +
    'guardAutoAcceptCustomDesc guardAutoAcceptCustomPlaceholder guardGroupAlerts guardGroupAutoAccept guardQuietFormatErr guardQuietFormatHint ' +
    'guardQuota5hDesc guardQuota7dDesc guardQuotaRangeErr ' +
    'hudNovAlertShort hudNovDriftShort hudNovPendingShort hudNovSpecLockShort hudNovVerifyBlockedShort hudNovVerifyFailShort ' +
    'presetDescEssential presetDescFullAuto presetDescI18nOnly presetDescPower presetFullAutoConfirmBody presetFullAutoConfirmBtn presetFullAutoConfirmTitle presetFullAutoExplain ' +
    'quotaStatusLimited quotaStatusLocalTemplate quotaStatusObservedTemplate scOpenBtn scSheetDesc ' +
    'searchHintApproval searchHintBackup searchHintCompact searchHintTheme searchHintTranslate setDescMode ' +
    'themeAutoPairDesc themeHintNativeDesc themeLookDesc themeSkinDesc thoughtTesting thoughtTitlesDesc thoughtTriggerWhenLabel thoughtUnsavedTestNote thoughtViewModeLabel unitTurns ' +
    'presetFullAuto themeLabel themeLookLabel vaultHistoryTab advImportDryRunTitle'
  ).split(' ');
  const UX_COPY = {
    en:
      'Safe checks in your chosen scope will be approved automatically. High-risk rules stay blocked.|Confirm live auto-approval|Turn on live auto-approval?|While live auto-approval is active, matching dev commands or custom rules will be approved automatically.|Allow scope|Expand auto-approval scope to "{scope}"?|' +
      'Not saved: unsupported pattern ({list})|Saved {n} rules (skipped invalid: {list})|Approval mode|Run Mode|Allowed scope|Auto active|Running · {scope}|' +
      'Backup, Import & Reset|Status & Local Storage|Apply safely (trial mode)|Ignored unknown or invalid fields: {keys}|This import turns on live auto-approval|Confirm applying this config, or switch auto-approval to log-only trial mode.|' +
      'Pick a file or paste partial JSON; only listed fields change and others stay intact|Merged {n} updated settings (other settings preserved)|Values match your current settings.|No recognized setting keys found; nothing changed.|Will update {changed} settings (keeps all other settings)|Undo Last Import|Restored settings from before import|' +
      'Paused|{n} saved|Choose what stays prioritized when summarizing history|Bookmarks, Queue & Drafts|Long Conversation Compression|Export Conversation|Prompt Templates|Reading & Code Folding|' +
      'Export saved templates or import a JSON file|Template Backup & Import|Import or export saved templates|Choose JSON File|' +
      'Approval scope →|Bookmark actions →|Set compact rule →|Check drafts →|Export chat →|Adjust language →|Manage templates →|Queue rules →|Quota limits →|Completion alerts →|Code folding →|Adjust theme →|Set translation →|Stall alerts →|' +
      'One rule per line (text, regex or /pattern/flags). Invalid patterns are skipped.|e.g. npm test (one rule per line)|Alerts & Quiet Hours|Auto-Approval|Use 24-hour format HH:MM-HH:MM (for example 22:00-08:00)|Quiet hours (HH:MM-HH:MM, optional)|' +
      'Show a gentle reminder when 5-hour turns reach this threshold|Show a gentle reminder when 7-day turns reach this threshold|Enter an integer from 1 to 9999|' +
      'agy-NOV alert|{n} memories to review|{n} pending|Spec locked|Verify blocked|Check failed|' +
      'Auto-compact, draft protection, UI translation & stall alerts|Adds prompt queue, session radar & trial auto-approval|UI language translation only (keeps your chosen or disabled theme)|All productivity, reading & bookmark helpers|Turns on Prompt Queue, Session Radar alerts, and Auto-Approval in log-only trial mode first. Real clicks stay off until confirmed.|Apply preset|Apply Full Productivity preset?|Confirm below to switch preset|' +
      'Rate-limited · waiting for reset countdown|Local record only · Past 5h: {t5h}/{l5h} turns · Past 7d: {t7d}/{l7d} turns|Host model quota · {pct}% used · Local: {t5h}/{l5h} turns (5h)|View shortcuts|View keyboard shortcuts enabled for active features|' +
      'Approval|Backup|Compact|Theme|Translate|Choose how /compact runs once context reaches the threshold|' +
      'Automatically pair light and dark skins when switching window theme|Using host default style; pick any skin or bundle below to customize.|Applies matching colors, card style, corners, and fonts together|Changes window background, sidebar, cards, and accent color|Testing saved configuration…|Also translate conversation titles in the left sidebar|When to Translate|Note: tested saved config; save edits first to test new changes|Display Format|turns|' +
      'Full auto (trial first)|Color Skins|Full Style Bundles|History Search|Host verification unavailable — apply as trial mode?',
    'zh-CN':
      '将自动确认所选安全范围内的请求，危险命令仍然严格拦截。|确认开启自动确认|确认开启真实自动确认？|自动确认运行期间，符合条件的新开发命令或自定义规则也会自动放行。|确认扩大范围|确认将自动确认范围扩大到“{scope}”？|' +
      '未保存：以下规则语法不支持或存在风险（{list}）|已保存 {n} 条有效规则（已跳过无效行：{list}）|运行方式|运行方式|允许范围|自动确认中|运行中 · 范围：{scope}|' +
      '备份、导入与恢复|状态与本地存储|改为试运行导入|已忽略未识别或无效字段：{keys}|导入的配置将开启真实自动确认|请确认是否按此生效，或改用只记录不点击的试运行模式导入。|' +
      '支持选择文件或粘贴局部 JSON；仅修改列出的项，其余设置原样保留|已合并更新 {n} 项设置（其余设置保持不变）|导入内容与当前设置一致，无需改动。|未检测到有效设置项，未做修改。|预览：将更改 {changed} 项（其余设置原样保留）|撤销刚才导入|已撤回上次导入并还原配置|' +
      '已暂停|{n} 条书签|选择触发长对话压缩时优先保留哪类上下文|书签、排队与草稿|长对话自动压缩|导出当前对话|提示词模板库|长代码块折叠与导航|' +
      '导出已保存模板或从 JSON 文件导入|模板导入与导出|导入或导出模板文件|选择 JSON 文件|' +
      '设置自动范围 →|查看书签设置 →|设置压缩阈值 →|查看草稿状态 →|导出当前对话 →|调整界面语言 →|管理提示词模板 →|查看排队状态 →|设置用量提醒 →|调整完成提醒 →|调整代码折叠 →|选择配色与排版 →|配置思考翻译 →|设置停滞提醒 →|' +
      '每行填一条匹配规则（支持普通文本、正则或 /pattern/flags）。不支持的写法会自动提示并跳过。|例如：npm test（每行一条规则）|卡顿、完成与静音时段|安全自动确认|请使用 24 小时制格式 HH:MM-HH:MM，例如 22:00-08:00|免打扰时段（格式 HH:MM-HH:MM，留空不限制）|' +
      '过去 5 小时提问轮次达到该数字时温和提醒|过去 7 天提问轮次达到该数字时温和提醒|请输入 1 到 9999 之间的整数|' +
      'agy-NOV 提醒|{n} 条记忆待核对|{n} 项待确认|规划已锁定|校验已拦截|校验未通过|' +
      '自动防爆压缩、草稿防丢、界面翻译与卡顿提醒|在进阶基础上开启排队、完成通知，并以只记录模式试跑自动确认|仅开启界面多语言实时翻译，并保留您自选或关闭的外观主题|开启全部效率、阅读导航、书签与模板助手|将同时开启排队发送、状态提醒及安全自动确认（默认先以只记录不点击运行，后续可在“提醒与自动确认”里确认开启实操点击）。|确认切换|启用“全套启用（试运行）”？|请在下方确认后切换预设|' +
      '触发模型限流 · 等待重置倒计时|仅本地记录 · 过去 5 小时 {t5h}/{l5h} 轮 · 过去 7 天 {t7d}/{l7d} 轮|宿主模型额度 · 已用 {pct}% · 本机记录：{t5h}/{l5h} 轮（5小时）|查看快捷键|查看当前已开启功能的快捷键对照表|' +
      '自动确认|备份|压缩阈值|配色主题|思考翻译|选择上下文达到阈值后如何触发压缩|' +
      '选定深/浅主题后，随窗口明暗自动切换配对皮肤|当前使用窗口默认风格；在下方选择任意配色或方案即可自定义。|一键应用整套搭配好的配色、卡片质感、圆角与字体|切换窗口背景、侧栏、卡片与按钮高亮色|正在测试已保存的连接配置…|同时把左侧对话列表中的标题也翻译为目标语言|何时翻译思考内容|注意：本次按已保存配置测通；有修改请先保存再测|显示方式|轮|' +
      '全套启用（试运行）|单独切换配色|一键整套风格|检索历史会话|未接通宿主校验 — 改按试运行导入？',
    'zh-TW':
      '將自動確認所選安全範圍內的請求，危險命令仍然嚴格攔截。|確認開啟自動確認|確認開啟真實自動確認？|自動確認執行期間，符合條件的開發命令或自訂規則也會自動放行。|確認擴大範圍|確認將自動確認範圍擴大到「{scope}」？|' +
      '未儲存：以下規則語法不支援或有風險（{list}）|已儲存 {n} 條有效規則（已略過無效行：{list}）|執行方式|執行方式|允許範圍|自動確認中|執行中 · 範圍：{scope}|' +
      '備份、匯入與還原|狀態與本機儲存|改為試執行匯入|已忽略未識別或無效欄位：{keys}|匯入的設定將開啟真實自動確認|請確認是否依此生效，或改用僅記錄不點擊的試執行模式匯入。|' +
      '支援選擇檔案或貼上局部 JSON；僅修改列出的項目，其餘設定維持不變|已合併更新 {n} 項設定（其餘設定保留不變）|匯入內容與目前設定一致，無須變更。|未偵測到有效設定項目，未做變更。|預覽：將變更 {changed} 項（其餘設定保留不變）|復原剛才匯入|已復原上次匯入前的設定|' +
      '已暫停|{n} 條書籤|選擇觸發長對話壓縮時優先保留的內容類型|書籤、排隊與草稿|長對話自動壓縮|匯出目前對話|提示詞範本庫|長程式碼折疊與導覽|' +
      '匯出已儲存範本或從 JSON 檔案匯入|範本匯入與匯出|匯入或匯出範本檔案|選擇 JSON 檔案|' +
      '設定自動範圍 →|檢視書籤設定 →|設定壓縮閾值 →|檢視草稿狀態 →|匯出目前對話 →|調整介面語言 →|管理提示詞範本 →|檢視排隊狀態 →|設定用量提醒 →|調整完成提醒 →|調整程式碼折疊 →|選擇配色與排版 →|設定思考翻譯 →|設定停滯提醒 →|' +
      '每行填一條匹配規則（支援普通文字、正規式或 /pattern/flags）。不支援的寫法會提示並略過。|例如：npm test（每行一條規則）|停滯、完成與免打擾時段|安全自動確認|請使用 24 小時制格式 HH:MM-HH:MM，例如 22:00-08:00|免打擾時段（格式 HH:MM-HH:MM，留空不限制）|' +
      '過去 5 小時提問輪次達到此數值時溫和提醒|過去 7 天提問輪次達到此數值時溫和提醒|請輸入 1 到 9999 之間的整數|' +
      'agy-NOV 提醒|{n} 條記憶待核對|{n} 項待確認|規劃已鎖定|校驗已攔截|校驗未通過|' +
      '自動防爆壓縮、草稿防丟、介面翻譯與停滯提醒|開啟排隊、完成通知，並以僅記錄模式試跑自動確認|僅開啟介面多語言即時翻譯，並保留您自選或關閉的外觀主題|開啟全部效率、閱讀導覽、書籤與範本助手|將開啟排隊送出、狀態提醒與安全自動確認（預設先以僅記錄不點擊模式執行，後續需再次確認才會實操點擊）。|確認切換|啟用「全套啟用（試執行）」？|請於下方確認後切換預設|' +
      '觸發模型限流 · 等待重設倒數|僅本機記錄 · 過去 5 小時 {t5h}/{l5h} 輪 · 過去 7 天 {t7d}/{l7d} 輪|宿主模型額度 · 已用 {pct}% · 本機記錄：{t5h}/{l5h} 輪（5小時）|檢視快速鍵|檢視目前已開啟功能的快速鍵對照表|' +
      '自動確認|備份|壓縮閾值|配色主題|思考翻譯|選擇上下文達到閾值後如何觸發壓縮|' +
      '選定深/淺主題後，隨視窗明暗自動切換配對皮膚|目前使用視窗預設風格；在下方選擇任一配色或方案即可自訂。|一鍵套用整套搭配好的配色、卡片質感、圓角與字型|切換視窗背景、側欄、卡片與按鈕高光色|正在測試已儲存的連線設定…|同時將左側對話清單的標題翻譯為目標語言|何時翻譯思考內容|注意：本次依已儲存設定測試；若有修改請先儲存再測|顯示方式|輪|' +
      '全套啟用（試執行）|單獨切換配色|一鍵整套風格|檢索歷史會話|未接通宿主校驗 — 改按試執行匯入？',
    ja:
      '選択範囲内の安全な確認のみ自動承認します。危険なコマンドは常にブロックされます。|自動承認を有効にする|自動承認を実際に有効にしますか？|有効中は、選択した開発コマンドやカスタムルールも自動で実行されます。|範囲を許可|承認範囲を「{scope}」に広げますか？|' +
      '保存できません：未対応または危険なパターン ({list})|{n} 件のルールを保存（無効行をスキップ: {list}）|動作モード|動作モード|許可範囲|自動承認中|実行中 · 範囲: {scope}|' +
      'バックアップと復元|状態とローカル保存|記録のみモードで読み込み|未対応項目をスキップ: {keys}|このインポートは自動承認を有効にします|そのまま適用するか、クリックを行わない記録のみモードで適用してください。|' +
      'JSON ファイル選択または貼り付け。記載項目のみ更新し他は保持します|{n} 項目を更新しました（他の設定は保持）|現在の設定と同じ内容です。|有効な設定項目が見つかりませんでした。|{changed} 項目が更新されます（他は変更されません）|直前のインポートを取り消す|インポート前の設定に戻しました|' +
      '一時停止|{n} 件保存|圧縮時に優先して残す情報を選択|ブックマーク・送信キュー・下書き|長い会話の圧縮|現在の会話を書き出す|プロンプト集|コード折りたたみとナビ|' +
      'テンプレートをファイル保存または JSON から読み込み|テンプレートの読み書き|テンプレートを書き出し・読み込み|JSON ファイルを選択|' +
      '承認範囲 →|ブックマーク設定 →|圧縮条件 →|下書き確認 →|会話を書き出す →|言語を変更 →|テンプレート管理 →|送信キュー →|利用枠設定 →|完了通知 →|コード折りたたみ →|テーマと文字 →|思考翻訳 →|応答遅延通知 →|' +
      '1 行に 1 ルール（正規表現または /pattern/flags）を入力します。不正な行はスキップされます。|npm test\\ngit status|遅延通知とサイレント時間|自動承認|24 時間表記 HH:MM-HH:MM で入力してください（例: 22:00-08:00）|サイレント時間（HH:MM-HH:MM、任意）|' +
      '5 時間の質問数がこの回数に達したら控えめに通知|7 日間の質問数がこの回数に達したら控えめに通知|1〜9999 の整数を入力してください|' +
      'agy-NOV 通知|確認待ちメモリ {n}|確認待ち {n}|仕様ロック中|検証ブロック|検証失敗|' +
      '自動圧縮、下書き保護、画面翻訳、停止アラート|キュー、レーダー通知、記録のみ試行版の自動承認を追加|画面翻訳のみ有効にし、選択・無効化したテーマはそのまま維持|すべての生産性・閲覧ナビ・ブックマーク機能を有効化|送信キュー、完了通知、安全自動承認をまずクリックなしの記録モードで有効にします。|適用する|フルプリセットを適用しますか？|下のボタンで確認してから切り替えてください|' +
      'レート制限中 · リセット待機|端末記録のみ · 過去5時間 {t5h}/{l5h} ターン · 過去7日 {t7d}/{l7d} ターン|モデル利用枠 · {pct}% 使用 · 端末: {t5h}/{l5h} ターン (5h)|ショートカット一覧|現在有効な機能のキーボード操作を確認|' +
      '自動承認|バックアップ|圧縮ライン|テーマ|思考翻訳|上限に達した際の動作方法を選択|' +
      'ウィンドウの明暗に合わせてライト・ダーク皮膚を自動ペア切り替え|現在は標準デザインです。下からテーマを選ぶと適用されます。|配色・カード質感・角丸・フォントをまとめて切り替えます|ウィンドウ背景、サイドバー、強調色を変更|保存済み設定でテスト中…|左側の会話一覧タイトルも一緒に翻訳する|思考の翻訳タイミング|注意：保存済みの設定でテストしています。変更は先に保存してください|表示形式|ターン|' +
      '全機能（まず記録試行）|配色スキン|一括スタイルセット|履歴検索|アプリ確認が未接続のため記録モードで読み込みますか？',
    ko:
      '선택한 범위 내 안전한 요청만 자동 승인되며 위험한 명령은 항상 차단됩니다.|실제 자동 승인 켜기|실제 자동 승인을 켤까요?|실행 중일 때는 개발 명령이나 사용자 지정 규칙도 자동 승인됩니다.|범위 허용|자동 승인 범위를 "{scope}"(으)로 넓힐까요?|' +
      '저장 안 됨: 지원되지 않는 패턴 ({list})|{n}개 규칙 저장됨(무효 줄 제외: {list})|실행 방식|실행 방식|허용 범위|자동 승인 켜짐|실행 중 · 범위: {scope}|' +
      '백업, 가져오기 및 초기화|상태 및 로컬 저장소|기록 전용으로 안전하게 적용|무시된 잘못된 필드: {keys}|이 설정은 실제 자동 승인을 켭니다|그대로 적용하거나 클릭 없는 테스트 모드로 적용할 수 있습니다.|' +
      '파일 선택 또는 일부 JSON 붙여넣기. 나열된 항목만 변경되고 나머지는 유지됩니다.|{n}개 항목이 병합 적용되었습니다(나머지 유지).|현재 설정과 동일한 값입니다.|인식된 설정 항목이 없어 변경되지 않았습니다.|미리 보기: {changed}개 항목 변경 예정(나머지 유지)|방금 가져오기 실행 취소|가져오기 이전 설정으로 되돌렸습니다|' +
      '일시 중지됨|{n}개 저장됨|요약 시 우선 보존할 컨텍스트 유형 선택|북마크, 대기열 및 초안|긴 대화 압축|현재 대화 내보내기|프롬프트 템플릿|코드 접기 및 탐색|' +
      '저장된 템플릿 내보내기 또는 JSON 파일 가져오기|템플릿 백업 및 가져오기|템플릿 가져오기 또는 내보내기|JSON 파일 선택|' +
      '승인 범위 →|북마크 설정 →|압축 기준 →|초안 확인 →|대화 내보내기 →|언어 변경 →|템플릿 관리 →|대기열 규칙 →|할당량 기준 →|완료 알림 →|코드 접기 →|테마와 글꼴 →|번역 설정 →|지연 알림 →|' +
      '한 줄에 하나의 규칙(정규식 또는 /pattern/flags)을 입력하세요. 잘못된 줄은 건너뜁니다.|npm test\\ngit status|알림 및 방해 금지 시간|자동 승인|24시간 형식 HH:MM-HH:MM으로 입력하세요 (예: 22:00-08:00)|방해 금지 시간 (HH:MM-HH:MM, 선택 사항)|' +
      '5시간 내 대화 턴이 이 숫자에 도달하면 부드럽게 알림|7일간 대화 턴이 이 숫자에 도달하면 부드럽게 알림|1에서 9999 사이의 정수를 입력하세요|' +
      'agy-NOV 알림|확인 필요한 기억 {n}|대기 중 {n}|사양 잠금|검증 차단됨|검증 실패|' +
      '자동 압축, 초안 보호, UI 번역 및 정지 알림|대기열, 레이더 알림 및 기록 전용 자동 승인 시험 모드 추가|화면 번역만 켜고 직접 고르거나 끈 테마는 그대로 유지|모든 생산성, 탐색 및 북마크 도구 켜기|대기열, 알림 및 자동 승인을 먼저 클릭 없는 기록 전용 모드로 켭니다.|적용하기|전체 기능 프리셋을 적용할까요?|아래에서 확인 후 전환하세요|' +
      '요청 제한 도달 · 초기화 대기 중|로컬 기록만 · 최근 5시간 {t5h}/{l5h}턴 · 7일 {t7d}/{l7d}턴|모델 할당량 · {pct}% 사용 · 로컬: {t5h}/{l5h}턴 (5시간)|단축키 보기|활성 기능의 키보드 단축키 확인|' +
      '자동 승인|백업|압축 기준|테마|번역|한계 도달 시 압축 방식 선택|' +
      '창 밝기에 맞춰 라이트/다크 스킨을 자동으로 짝지어 전환|기본 스타일 사용 중입니다. 아래에서 스킨을 선택하면 적용됩니다.|배색, 카드 질감, 모서리, 글꼴을 한 번에 변경|창 배경, 사이드바 및 강조 색상 변경|저장된 설정으로 연결 테스트 중…|왼쪽 목록의 대화 제목도 함께 번역|번역 시점|참고: 저장된 설정으로 테스트합니다. 수정 후 먼저 저장하세요|표시 방식|턴|' +
      '전체 기능(시범 실행 우선)|배색 스킨|전체 스타일 패키지|대화 기록 검색|앱 확인이 없어 기록 전용 모드로 적용할까요?',
    es:
      'Solo se aprobarán comprobaciones seguras del ámbito elegido; los comandos peligrosos siguen bloqueados.|Activar aprobación automática|¿Activar la aprobación automática real?|Mientras esté activa, también aprobará comandos de desarrollo o reglas personalizadas que coincidan.|Permitir ámbito|¿Ampliar el ámbito de aprobación automática a "{scope}"?|' +
      'No guardado: patrón no compatible ({list})|{n} reglas guardadas (líneas omitidas: {list})|Modo de ejecución|Modo de ejecución|Ámbito permitido|Autoactivo|En marcha · Ámbito: {scope}|' +
      'Copia de seguridad y restauración|Estado y caché local|Aplicar en modo prueba|Campos desconocidos ignorados: {keys}|Esta importación activa la aprobación automática real|Confirma su aplicación o cámbiala a modo prueba sin clics reales.|' +
      'Elige un archivo o pega JSON parcial; solo cambian los campos indicados|Combinados {n} ajustes (el resto se conserva)|Los valores coinciden con tus ajustes actuales.|No hay claves reconocidas; nada cambió.|Cambiará {changed} ajustes (conserva el resto)|Deshacer última importación|Ajustes restaurados antes de importar|' +
      'En pausa|{n} guardados|Elige qué priorizar al resumir el historial|Marcadores, cola y borradores|Compresión de chats largos|Exportar chat actual|Plantillas de prompts|Plegado y lectura de código|' +
      'Exporta tus plantillas guardadas o importa un JSON|Respaldo e importación de plantillas|Importar o exportar plantillas|Elegir archivo JSON|' +
      'Ámbito →|Marcadores →|Umbral de compresión →|Borradores →|Exportar chat →|Idioma →|Plantillas →|Cola →|Límites de cuota →|Avisos →|Plegado de código →|Tema y fuentes →|Traducción →|Alerta de espera →|' +
      'Una regla por línea (regex o /patrón/flags). Se omiten reglas inválidas.|npm test\\ngit status|Avisos y horas de silencio|Aprobación automática|Usa formato 24h HH:MM-HH:MM (ejemplo 22:00-08:00)|Horas de silencio (HH:MM-HH:MM, opcional)|' +
      'Mostrar aviso suave cuando los turnos en 5h alcancen este número|Mostrar aviso suave cuando los turnos en 7d alcancen este número|Introduce un número entero entre 1 y 9999|' +
      'Aviso agy-NOV|{n} memorias por revisar|{n} pendientes|Plan bloqueado|Validación bloqueada|Validación fallida|' +
      'Compresión automática, protección de borradores, traducción de UI y alertas|Añade cola de envíos, radar y aprobación en modo prueba|Solo traducción de interfaz (conserva el tema elegido o desactivado)|Todas las ayudas de lectura, marcadores y productividad|Activa cola de mensajes, radar y aprobación automática primero en modo prueba sin clics reales.|Aplicar preajuste|¿Aplicar preajuste completo?|Confirma abajo para aplicar el preajuste|' +
      'Límite alcanzado · esperando reinicio|Solo registro local · 5h: {t5h}/{l5h} turnos · 7d: {t7d}/{l7d} turnos|Cuota del modelo · {pct}% usado · Local: {t5h}/{l5h} turnos (5h)|Ver atajos|Consulta los atajos de teclado de las funciones activas|' +
      'Aprobación|Respaldo|Compactar|Tema|Traducción|Elige cómo actúa /compact al alcanzar el límite|' +
      'Empareja automáticamente temas claros y oscuros según la ventana|Usando diseño base; elige cualquier tema abajo para personalizarlo.|Aplica juntos colores, material, esquinas y fuentes|Cambia fondo de ventana, barra lateral y color de acento|Probando configuración guardada…|Traducir también los títulos en la barra lateral|Cuándo traducir|Nota: prueba la configuración guardada; guarda tus cambios antes|Formato de vista|turnos|' +
      'Todo (prueba primero)|Temas de color|Estilos completos|Buscar historial|Sin verificación del app — ¿aplicar en modo prueba?',
    fr:
      'Seules les vérifications sûres de la portée choisie sont validées ; les commandes risquées restent bloquées.|Activer l’approbation réelle|Activer l’approbation automatique réelle ?|Lorsque cette option est active, les commandes de dev ou règles correspondantes sont acceptées sans clic.|Autoriser la portée|Étendre l’approbation automatique à « {scope} » ?|' +
      'Non enregistré : motif non pris en charge ({list})|{n} règles enregistrées (lignes ignorées : {list})|Mode d’exécution|Mode d’exécution|Portée autorisée|Actif|Actif · Portée : {scope}|' +
      'Sauvegarde, import et réinitialisation|État et cache local|Importer en mode test|Champs inconnus ignorés : {keys}|Cet import active l’approbation automatique réelle|Confirmez l’importation ou basculez l’approbation en mode test sans clic.|' +
      'Sélectionnez un fichier ou collez un JSON partiel ; seuls les champs listés changent|{n} paramètres mis à jour (le reste est préservé)|Les valeurs sont identiques à vos réglages actuels.|Aucune clé reconnue ; aucun changement.|{changed} réglages seront modifiés (les autres conservés)|Annuler le dernier import|Réglages précédents restaurés|' +
      'En pause|{n} enregistrés|Choisissez les éléments à préserver lors du résumé|Favoris, file et brouillons|Compression des longs échanges|Exporter la discussion|Modèles de prompts|Pliage de code et lecture|' +
      'Exportez vos modèles ou importez un fichier JSON|Sauvegarde et import de modèles|Importer ou exporter des modèles|Choisir un fichier JSON|' +
      'Portée →|Favoris →|Seuil de compactage →|Brouillons →|Exporter →|Langue →|Modèles →|File d’attente →|Limites quota →|Alertes →|Pliage code →|Thème →|Traduction →|Blocage →|' +
      'Une règle par ligne (regex ou /motif/flags). Les règles invalides sont ignorées.|npm test\\ngit status|Alertes et heures calmes|Approbation automatique|Format 24 h HH:MM-HH:MM requis (ex. 22:00-08:00)|Heures calmes (HH:MM-HH:MM, facultatif)|' +
      'Avertissement discret si les tours sur 5 heures atteignent ce seuil|Avertissement discret si les tours sur 7 jours atteignent ce seuil|Saisissez un entier entre 1 et 9999|' +
      'Alerte agy-NOV|{n} mémoires à vérifier|{n} en attente|Plan verrouillé|Vérif. bloquée|Échec vérif.|' +
      'Compactage auto, brouillons, traduction UI et alertes|Ajoute file d’attente, radar et approbation en mode test|Traduction de l’interface uniquement (conserve le thème choisi ou désactivé)|Toutes les aides de lecture, favoris et productivité|Active file, radar et approbation d’abord en mode test sans clic réel.|Appliquer le préréglage|Appliquer le mode productivité complet ?|Confirmez ci-dessous avant d’appliquer|' +
      'Limite atteinte · attente de réinitialisation|Suivi local seul · 5 h : {t5h}/{l5h} tours · 7 j : {t7d}/{l7d} tours|Quota modèle · {pct}% utilisé · Local : {t5h}/{l5h} tours (5 h)|Voir les raccourcis|Affiche les raccourcis clavier des fonctions actives|' +
      'Approbation|Sauvegarde|Compactage|Thème|Traduction|Choisissez comment /compact s’exécute au seuil|' +
      'Associe automatiquement les variantes claire et sombre selon la fenêtre|Style par défaut actif ; choisissez un thème ci-dessous pour personnaliser.|Applique ensemble couleurs, style de cartes, coins et polices|Modifie l’arrière-plan, la barre latérale et la couleur d’accent|Test de la configuration enregistrée…|Traduire aussi les titres dans la barre latérale|Quand traduire|Note : test sur la config enregistrée ; enregistrez vos modifications d’abord|Affichage|tours|' +
      'Tout (essai d’abord)|Palettes de couleurs|Styles complets|Rechercher l’historique|Vérification hôte absente — importer en mode test ?',
    de:
      'Nur sichere Prüfungen im gewählten Bereich werden freigegeben; gefährliche Befehle bleiben blockiert.|Live-Freigabe einschalten|Live-Autofreigabe wirklich einschalten?|Solange sie aktiv ist, werden passende Entwicklerbefehle oder eigene Regeln automatisch bestätigt.|Bereich erlauben|Autofreigabe-Bereich auf „{scope}“ erweitern?|' +
      'Nicht gespeichert: ungültiges Muster ({list})|{n} Regeln gespeichert (übersprungen: {list})|Ausführungsmodus|Ausführungsmodus|Erlaubter Bereich|Auto aktiv|Aktiv · Bereich: {scope}|' +
      'Sicherung, Import & Zurücksetzen|Status & lokaler Speicher|Sicher im Testmodus anwenden|Ignorierte Felder: {keys}|Dieser Import aktiviert Live-Autofreigabe|Bestätige die Übernahme oder wähle den Testmodus ohne automatische Klicks.|' +
      'Datei wählen oder Teil-JSON einfügen; nur aufgeführte Felder ändern sich|{n} geänderte Einstellungen zusammengeführt|Werte entsprechen bereits deiner aktuellen Konfiguration.|Keine gültigen Felder gefunden; nichts geändert.|Vorschau: {changed} Einstellungen werden geändert (Rest bleibt)|Letzten Import rückgängig|Vorherige Einstellungen wiederhergestellt|' +
      'Pausiert|{n} gespeichert|Wähle, was beim Kürzen priorisiert erhalten bleibt|Lesezeichen, Warteschlange & Entwürfe|Komprimierung langer Chats|Aktuellen Chat exportieren|Prompt-Vorlagen|Code-Faltung & Navigation|' +
      'Gespeicherte Vorlagen exportieren oder JSON-Datei importieren|Vorlagen sichern & importieren|Vorlagen exportieren oder importieren|JSON-Datei wählen|' +
      'Bereich →|Lesezeichen →|Schwellenwert →|Entwürfe →|Chat exportieren →|Sprache →|Vorlagen →|Warteschlange →|Kontingent →|Meldungen →|Code-Faltung →|Design →|Übersetzung →|Warte-Hinweis →|' +
      'Eine Regel pro Zeile (Regex oder /Muster/Flags). Fehlerhafte Regeln werden übersprungen.|npm test\\ngit status|Hinweise & Ruhezeiten|Autofreigabe|Bitte 24-Stunden-Format HH:MM-HH:MM verwenden (z. B. 22:00-08:00)|Ruhezeit (HH:MM-HH:MM, optional)|' +
      'Hinweis anzeigen, wenn Runden in 5 Stunden diesen Wert erreichen|Hinweis anzeigen, wenn Runden in 7 Tagen diesen Wert erreichen|Ganze Zahl von 1 bis 9999 eingeben|' +
      'agy-NOV Hinweis|{n} Erinnerungen prüfen|{n} ausstehend|Plan gesperrt|Prüfung blockiert|Prüfung fehlgeschlagen|' +
      'Auto-Komprimieren, Entwurfsschutz, UI-Übersetzung & Warte-Hinweis|Fügt Warteschlange, Radar & Testmodus-Freigabe hinzu|Nur UI-Übersetzung aktiv lassen (gewähltes oder deaktiviertes Design bleibt)|Alle Lesezeichen-, Navigations- & Produktivitätshilfen|Aktiviert Warteschlange, Radar & Autofreigabe zuerst im klickfreien Testmodus.|Anwenden|Volles Profil anwenden?|Unten bestätigen, um Profil zu wechseln|' +
      'Limit erreicht · warte auf Zurücksetzung|Nur lokal gezählt · 5 Std.: {t5h}/{l5h} Runden · 7 T.: {t7d}/{l7d} Runden|Modellkontingent · {pct}% belegt · Lokal: {t5h}/{l5h} Runden (5 Std.)|Tastenkürzel anzeigen|Aktive Tastenkürzel im Überblick anzeigen|' +
      'Freigabe|Sicherung|Komprimieren|Design|Übersetzung|Wähle, wie /compact bei Erreichen des Limits startet|' +
      'Wechselt helle und dunkle Designs passend zum Fenster automatisch|Standardstil aktiv; wähle unten ein Design zum Anpassen.|Übernimmt Farben, Kartenstil, Ecken und Schrift gemeinsam|Ändert Fensterhintergrund, Seitenleiste und Akzentfarbe|Teste gespeicherte Konfiguration…|Auch Chat-Titel in der Seitenleiste übersetzen|Wann übersetzen|Hinweis: Test nutzt gespeicherte Werte; Änderungen vorher speichern|Darstellung|Runden|' +
      'Alles (zuerst Testmodus)|Farbschemata|Stil-Pakete|Verlauf suchen|App-Prüfung fehlt — im Testmodus übernehmen?',
    ru:
      'Одобряются только безопасные проверки в выбранной области; опасные команды всегда блокируются.|Включить автоклик|Включить реальное автоподтверждение?|Пока режим активен, подходящие команды разработчика и свои правила подтверждаются автоматически.|Разрешить область|Расширить область автоподтверждения до «{scope}»?|' +
      'Не сохранено: неподдерживаемый шаблон ({list})|Сохранено правил: {n} (пропущено: {list})|Режим работы|Режим работы|Разрешённая область|Авто-режим|Работает · {scope}|' +
      'Резервная копия и сброс|Сводка и кэш|Применить в тестовом режиме|Пропущены лишние поля: {keys}|Импорт включает реальное автоподтверждение|Подтвердите применение или выберите безопасный тестовый режим без кликов.|' +
      'Выберите файл или вставьте фрагмент JSON; обновятся только указанные поля|Объединено настроек: {n} (остальные сохранены)|Значения совпадают с текущими настройками.|Подходящих настроек не найдено.|Будет изменено настроек: {changed} (остальные сохранятся)|Отменить последний импорт|Настройки до импорта восстановлены|' +
      'На паузе|Сохранено: {n}|Что сохранять в первую очередь при сжатии|Закладки, очередь и черновики|Сжатие длинных чатов|Экспортировать чат|Шаблоны промптов|Свёртывание кода|' +
      'Экспорт шаблонов или импорт из файла JSON|Импорт и экспорт шаблонов|Сохранить или загрузить шаблоны|Выбрать файл JSON|' +
      'Область →|Закладки →|Порог сжатия →|Черновики →|Экспорт чата →|Язык →|Шаблоны →|Очередь →|Лимиты квоты →|Уведомления →|Свёртывание кода →|Оформление →|Перевод мыслей →|Зависание →|' +
      'По одному правилу на строку (regex или /шаблон/флаги). Некорректные строки пропускаются.|npm test\\ngit status|Уведомления и тихие часы|Автоподтверждение|Используйте 24-часовой формат ЧЧ:ММ-ЧЧ:ММ (напр. 22:00-08:00)|Тихие часы (ЧЧ:ММ-ЧЧ:ММ, необязательно)|' +
      'Мягкое напоминание при достижении числа ходов за 5 часов|Мягкое напоминание при достижении числа ходов за 7 дней|Введите целое число от 1 до 9999|' +
      'Сигнал agy-NOV|Проверить память: {n}|Ожидают: {n}|План заблокирован|Проверка заблокирована|Ошибка проверки|' +
      'Автосжатие, защита черновиков, перевод UI и контроль зависания|Добавляет очередь, радар и тестовое автоподтверждение|Только перевод интерфейса (выбранная или отключённая тема сохраняется)|Все помощники чтения, закладок и промптов|Сначала включит очередь, радар и автоподтверждение только в режиме журнала без кликов.|Применить набор|Применить полный набор функций?|Подтвердите переключение набора ниже|' +
      'Достигнут лимит · ожидание сброса|Только локально · 5 ч: {t5h}/{l5h} ход. · 7 д: {t7d}/{l7d} ход.|Квота модели · {pct}% · Локально: {t5h}/{l5h} ход. (5 ч)|Показать клавиши|Горячие клавиши для активных модулей|' +
      'Подтверждение|Бэкап|Сжатие|Темы|Перевод|Как запускать /compact при достижении порога|' +
      'Автоматически подбирает светлую или тёмную тему в тон окну|Используется стиль по умолчанию; выберите тему ниже.|Меняет цвета, карточки, скругления и шрифты разом|Меняет фон окна, боковую панель и акцентный цвет|Тест сохранённых настроек…|Переводить также названия чатов в левой панели|Когда переводить|Тест проверяет сохранённые настройки; сначала сохраните правки|Вид отображения|ход.|' +
      'Все функции (сначала тест)|Цветовые схемы|Готовые стили|Поиск по истории|Нет проверки хоста — применить в тестовом режиме?',
    'pt-BR':
      'Apenas ações seguras dentro do escopo escolhido serão aprovadas; comandos arriscados seguem bloqueados.|Ativar aprovação real|Ativar aprovação automática real?|Enquanto ativa, comandos de desenvolvimento ou regras correspondentes também serão aprovados sem clique.|Permitir escopo|Ampliar escopo de aprovação para "{scope}"?|' +
      'Não salvo: padrão inválido ({list})|{n} regras salvas (ignoradas: {list})|Modo de uso|Modo de uso|Escopo permitido|Auto ativo|Ativo · Escopo: {scope}|' +
      'Backup, importação e restauração|Resumo e cache local|Aplicar em modo teste|Campos desconhecidos ignorados: {keys}|Esta importação ativa aprovação automática real|Confirme a aplicação ou prefira iniciar em modo teste sem cliques reais.|' +
      'Escolha um arquivo ou cole JSON parcial; só os campos listados mudam|{n} ajustes combinados (os demais foram mantidos)|Os valores já correspondem aos seus ajustes atuais.|Nenhuma chave válida encontrada; nada alterado.|Prévia: atualizará {changed} ajustes (demais mantidos)|Desfazer última importação|Ajustes restaurados para antes da importação|' +
      'Pausado|{n} salvos|Escolha o que priorizar ao compactar a conversa|Favoritos, fila e rascunhos|Compactação de chats longos|Exportar conversa atual|Modelos de prompts|Dobra de código e leitura|' +
      'Exporte seus modelos ou importe um arquivo JSON|Importar e exportar modelos|Importar ou exportar arquivos de modelo|Escolher arquivo JSON|' +
      'Escopo →|Favoritos →|Limite de compactação →|Rascunhos →|Exportar chat →|Idioma →|Modelos →|Fila →|Limites de cota →|Alertas →|Dobra de código →|Tema e fontes →|Tradução →|Travamento →|' +
      'Uma regra por linha (regex ou /padrão/flags). Regras inválidas serão ignoradas.|npm test\\ngit status|Alertas e horário silencioso|Aprovação automática|Use formato 24h HH:MM-HH:MM (ex.: 22:00-08:00)|Horário silencioso (HH:MM-HH:MM, opcional)|' +
      'Lembrete discreto quando turnos em 5h atingirem este limite|Lembrete discreto quando turnos em 7d atingirem este limite|Digite um número inteiro entre 1 e 9999|' +
      'Aviso agy-NOV|{n} memórias para revisar|{n} pendentes|Plano bloqueado|Checagem bloqueada|Falha na checagem|' +
      'Compactação auto, rascunhos, tradução de UI e alerta de pausa|Adiciona fila, radar e aprovação automática em modo teste|Somente tradução da interface (mantém o tema escolhido ou desativado)|Todos os recursos de leitura, favoritos e produtividade|Ativa fila, radar e aprovação primeiro em modo teste sem cliques reais.|Aplicar perfil|Aplicar perfil completo?|Confirme abaixo para trocar o perfil|' +
      'Limite atingido · aguardando reinício|Apenas registro local · 5h: {t5h}/{l5h} turnos · 7d: {t7d}/{l7d} turnos|Cota do modelo · {pct}% usada · Local: {t5h}/{l5h} turnos (5h)|Ver atalhos|Atalhos de teclado dos recursos ativos|' +
      'Aprovação|Cópia|Compactar|Tema|Tradução|Escolha como /compact executa ao atingir o limite|' +
      'Alterna pares claro/escuro automaticamente com a janela|Usando estilo padrão; escolha um tema abaixo para personalizar.|Aplica juntos cores, cartões, cantos e tipografia|Muda fundo da janela, barra lateral e cor de destaque|Testando configuração salva…|Traduzir também títulos na barra lateral esquerda|Quando traduzir|Nota: testou a configuração salva; salve suas edições antes|Exibição|turnos|' +
      'Tudo (teste primeiro)|Paletas de cores|Estilos completos|Buscar histórico|Verificação do app ausente — aplicar em modo teste?',
  };
  const D3_UX_KEYS = (
    'approvalClickFailed aaCustomLimitExceeded aaConfirmRulesTitle aaConfirmRulesBody aaConfirmRulesBtn aaConfirmRulesDiffFmt aaConfirmResumeTitle aaConfirmResumeBody ' +
    'aaReasonDispatched aaReasonSettled aaReasonMissingReqId aaReasonWsUnverified aaReasonWsMismatch aaReasonToctouAborted aaReasonClickErr advImportInvalidFields ' +
    'themePrismSelectedFmt themePrismTypoNote themePairedActiveFmt themeAutoPairPairFmt themeAutoPairPickHint ' +
    'thoughtErrTimeout thoughtErrRateLimit thoughtErrAuth thoughtErrNetwork thoughtErrUnknown thoughtErrDetails thoughtAlreadyTargetLang thoughtWaitStreaming thoughtTitlesDestDesc thoughtConnectedMsFmt thoughtClearCacheErr ' +
    'approvalDispatched aaReasonDispatchedClosed advFileReadErr thoughtOpenSettingsBtn thoughtSaveErr thoughtClearKeyErr ' +
    'aaReasonMissingVerifier aaReasonVerifyRejected aaReasonVerifyError aaNoHostVerifierBanner advImportBadPatterns'
  ).split(' ');
  const D3_UX_COPY = {
    en:
      'Click failed (action not applied)|Not saved: at most 30 rules allowed ({n} entered); remove extra rules and save again|Confirm updated custom rules?|Live auto-approval is active; saving replaces the rules below immediately for new cards.|Apply rules live|Added {added}, removed {removed}: {list}|Resume live auto-approval?|Resuming activates your saved policy and custom rules on incoming cards.|' +
      'clicked · awaiting host confirmation|confirmed by host|missing request id|workspace not verified|different workspace|changed before click|click error|Not imported: invalid field values ({fields})|' +
      'Selected: {selected} · Active: {active}|External theme plugin manages colors; typography, corners, and spacing below stay active.|Active: {effective} (auto-paired from {selected})|Pairs: {a} ↔ {b}|Pick a color skin below to enable pairing|' +
      'Request timed out. Retry or switch engine|Rate limited (429). Please retry later|Authentication failed. Check API key in translation settings|Cannot reach translation service. Check network or endpoint|Translation unavailable, please retry|Error details|Already in target language|Thinking is still in progress — waiting to translate (click Retry to translate now).|Translate sidebar & history titles via "{engine}" (hover shows original)|Connected ({ms}ms)|Failed to clear cache|' +
      'Dispatched|clicked · dialog closed (unconfirmed)|Unable to read the selected file|Translation Settings|Failed to save translation settings|Failed to clear key|' +
      'needs host verification (manual confirm kept)|blocked by host check|host verification error|App request check unavailable — trial logs still work, live clicks stay manual until verified|Not imported: custom allow rules rejected ({list})',
    'zh-CN':
      '触发放行点击失败|未保存：自定义规则最多允许 30 条（当前 {n} 条），请删减后再保存|确认更新运行中的自定义规则？|实时自动确认已开启，保存后下列规则将立即对新出现的确认卡片生效。|确认替换并生效|新增 {added} 条、移除 {removed} 条：{list}|确认恢复自动确认？|恢复后将按当前已保存的规则与范围对新卡片生效。|' +
      '已触发点击·等待宿主确认|宿主已确认|缺少可核验请求编号|未确认工作区匹配|工作区不匹配|点击前请求内容已变动|点击执行出错|未导入：以下字段取值无效（{fields}）|' +
      '已选：{selected} · 当前外观：{active}|外部主题插件正在管理配色，下方的字体、圆角与间距设置仍可继续生效。|当前外观：{effective}（跟随明暗配对自 {selected}）|当前配对：{a} ↔ {b}|选择任意配色后即可自动配对；点选具体皮肤时固定为所选主题|' +
      '翻译请求超时，请点重试或切换其他模型|触发接口限流，请稍后再试|接口鉴权未通过，请打开翻译设置检查密钥|无法连接翻译服务，请检查本地或网络配置|翻译暂未成功，请点击重试|查看错误详情|当前内容已为目标语言，无需翻译|AI 仍在思考中，待思考结束后翻译（点重试立即强制翻译）|通过「{engine}」翻译侧栏与历史标题（悬停可见原文）|连接正常（{ms}ms）|清空翻译缓存失败|' +
      '已点击|已点击·卡片已关闭（未回执）|读取所选文件失败|打开翻译设置|保存翻译设置失败|清除密钥失败|' +
      '未接入宿主核验，保持人工确认|宿主核验未通过|宿主核验出错|当前未接入应用请求核验，仅可试用记录匹配项，实际点击仍需你手动确认|未导入：自定义放行规则未通过校验（{list}）',
    'zh-TW':
      '觸發放行點擊失敗|未儲存：自訂規則最多允許 30 條（目前 {n} 條），請刪減後再儲存|確認更新執行中的自訂規則？|即時自動確認已開啟，儲存後下列規則將立即套用於新出現的確認卡片。|確認取代並生效|新增 {added} 條、移除 {removed} 條：{list}|確認恢復自動確認？|恢復後將依目前儲存的規則與範圍套用至新卡片。|' +
      '已觸發點擊·等待宿主確認|宿主已確認|缺少可核驗請求編號|未確認工作區相符|工作區不相符|點擊前請求內容已變動|點擊執行發生錯誤|未匯入：以下欄位數值無效（{fields}）|' +
      '已選：{selected} · 目前外觀：{active}|外部主題外掛正在管理配色，下方的字型、圓角與間距設定仍可繼續生效。|目前外觀：{effective}（隨明暗配對自 {selected}）|目前配對：{a} ↔ {b}|選擇任一配色後即可自動配對；點選具體皮膚時固定為所選主題|' +
      '翻譯請求逾時，請點重試或切換其他模型|觸發介面限流，請稍後再試|介面驗證未通過，請開啟翻譯設定檢查金鑰|無法連線翻譯服務，請檢查本機或網路設定|翻譯暫未成功，請點擊重試|檢視錯誤詳情|目前內容已為目標語言，無須翻譯|AI 仍在思考中，待完成後翻譯（點重試立即強制翻譯）|透過「{engine}」翻譯側欄與歷史標題（懸停可檢視原文）|連線正常（{ms}ms）|清空翻譯快取失敗|' +
      '已點擊|已點擊·視窗已關閉（未回執）|讀取所選檔案失敗|開啟翻譯設定|儲存翻譯設定失敗|清除金鑰失敗|' +
      '未接入宿主核驗，保持人工確認|宿主核驗未通過|宿主核驗出錯|目前未接入應用請求核驗，僅可試用紀錄比對項，實際點擊仍需手動確認|未匯入：自訂放行規則未通過校驗（{list}）',
    ja:
      'クリック操作に失敗（未反映）|保存できません：ルールは最大 30 件までです（現在 {n} 件）。余分な行を削除してください|実行中のカスタムルールを更新しますか？|自動承認が有効なため、下のルール変更は新しいカードから即座に適用されます。|ルールを即時適用|追加 {added} 件・削除 {removed} 件：{list}|自動承認を再開しますか？|再開すると保存済みの許可範囲とカスタムルールが新規カードに適用されます。|' +
      'クリック送信済み・応答待ち|ホスト確認済み|要求 ID 不足のため見送り|ワークスペース未確認|別ワークスペースのため見送り|クリック直前に内容変更|クリック失敗|読み込み中止：無効な設定値（{fields}）|' +
      '選択中：{selected} · 現在の外観：{active}|外部テーマプラグインが配色を管理中です。下のフォント・角丸・間隔設定は引き続き有効です。|現在の外観：{effective}（{selected} から自動ペア切替）|ペア：{a} ↔ {b}|下の配色を選ぶと自動ペア切替が有効になります|' +
      '翻訳がタイムアウトしました。再試行するかモデルを切り替えてください|レート制限（429）に達しました。しばらくしてから再試行してください|認証に失敗しました。翻訳設定で API キーを確認してください|翻訳サービスに接続できません。ネットワークや接続先を確認してください|翻訳を利用できません。再試行してください|エラー詳細|すでに対象言語のため翻訳不要です|思考中のため完了後に翻訳します（強制実行は再試行をクリック）|「{engine}」でサイドバーと履歴タイトルを翻訳（ホバーで原文表示）|接続成功（{ms}ms）|キャッシュの消去に失敗しました|' +
      '送信済み|クリック済み・ダイアログ終了（未確認）|選択したファイルを読み込めませんでした|翻訳設定を開く|翻訳設定の保存に失敗しました|キーの削除に失敗しました|' +
      'アプリ確認未連携（手動確認を維持）|ホスト検証で拒否|ホスト検証エラー|アプリの要求確認が未接続のため、記録のみ動作しクリックは手動確認のまま維持されます|読み込み中止：カスタム許可ルールに問題があります（{list}）',
    ko:
      '클릭 실행 실패(적용되지 않음)|저장 안 됨: 최대 30개 규칙까지 허용됩니다(현재 {n}개). 초과 규칙을 삭제 후 저장하세요|실행 중인 사용자 규칙을 변경할까요?|실제 자동 승인이 켜져 있어 저장 즉시 새 승인 카드에 적용됩니다.|규칙 즉시 적용|추가 {added}개, 삭제 {removed}개: {list}|자동 승인을 다시 켤까요?|재개하면 저장된 범위와 사용자 규칙이 새 카드에 즉시 적용됩니다.|' +
      '클릭 전송됨 · 호스트 처리 대기|호스트 확인됨|요청 ID 없음으로 보류|작업 영역 미확인|다른 작업 영역으로 보류|클릭 직전 요청 내용 변경됨|클릭 오류|가져오기 중단: 잘못된 필드 값 ({fields})|' +
      '선택됨: {selected} · 현재 적용: {active}|외부 테마 플러그인이 색상을 관리 중입니다. 아래 글꼴·모서리·간격 설정은 그대로 적용됩니다.|현재 적용: {effective} ({selected}에서 자동 짝 맞춤)|짝 맞춤: {a} ↔ {b}|아래에서 배색 스킨을 선택하면 자동 짝 맞춤을 켤 수 있습니다|' +
      '번역 요청 시간이 초과되었습니다. 다시 시도하거나 모델을 바꿔 보세요|호출 한도(429)에 도달했습니다. 잠시 후 다시 시도하세요|인증에 실패했습니다. 번역 설정에서 API 키를 확인하세요|번역 서비스에 연결할 수 없습니다. 네트워크나 주소를 확인하세요|번역을 완료하지 못했습니다. 다시 시도해 주세요|오류 상세 내용|이미 대상 언어로 되어 있어 번역하지 않았습니다|생각 생성 중이라 완료 후 번역합니다(지금 번역하려면 다시 시도 클릭)|"{engine}"(으)로 사이드바·기록 제목 번역(마우스 올리면 원문 표시)|연결됨 ({ms}ms)|번역 캐시 비우기에 실패했습니다|' +
      '클릭 전송됨|클릭 후 창 닫힘(미확인)|선택한 파일을 읽지 못했습니다|번역 설정 열기|번역 설정 저장에 실패했습니다|키 삭제에 실패했습니다|' +
      '호스트 요청 검증 미연결(수동 확인 유지)|호스트 검증 거부됨|호스트 검증 오류|앱 요청 검증이 연결되지 않아 시험 기록만 동작하며 실제 클릭은 수동 확인을 유지합니다|가져오기 중단: 사용자 허용 규칙이 유효하지 않습니다 ({list})',
    es:
      'Error al hacer clic (acción no aplicada)|No guardado: máximo 30 reglas ({n} introducidas); elimina las sobrantes antes de guardar|¿Confirmar cambios en reglas activas?|La aprobación automática está activa; los cambios se aplicarán de inmediato a nuevas tarjetas.|Aplicar reglas ahora|Añadidas {added}, quitadas {removed}: {list}|¿Reanudar aprobación automática?|Al reanudar se aplicarán tu ámbito y reglas guardadas a las próximas tarjetas.|' +
      'clic enviado · esperando confirmación|confirmado por el host|falta ID de solicitud|espacio de trabajo no verificado|espacio de trabajo distinto|cambió antes del clic|fallo de clic|No importado: valores inválidos ({fields})|' +
      'Elegido: {selected} · Activo: {active}|Un complemento de tema externo gestiona los colores; tipografía, esquinas y espaciado siguen activos.|Activo: {effective} (emparejado desde {selected})|Pareja: {a} ↔ {b}|Elige un tema de color abajo para habilitar el emparejamiento|' +
      'Tiempo agotado al traducir. Reintenta o cambia de motor|Límite de peticiones (429). Vuelve a intentarlo más tarde|Error de autenticación. Revisa la clave API en ajustes de traducción|No se pudo conectar al servicio de traducción. Revisa red o dirección|Traducción no disponible; reintenta|Detalles del error|Ya está en el idioma de destino|El modelo sigue pensando; espera o pulsa Reintentar para forzar ahora|Traduce títulos de barra e historial con "{engine}" (pasa el cursor para ver el original)|Conectado ({ms} ms)|Error al limpiar la caché|' +
      'Clic enviado|clic enviado · tarjeta cerrada (sin confirmar)|No se pudo leer el archivo seleccionado|Ajustes de traducción|Error al guardar la configuración|Error al borrar la clave|' +
      'falta verificación del host (confirmación manual)|rechazado por el host|error de verificación del host|Verificación del host no disponible: el registro de prueba funciona y los clics siguen manuales|No importado: reglas personalizadas inválidas ({list})',
    fr:
      'Échec du clic (action non appliquée)|Non enregistré : maximum 30 règles ({n} saisies) ; supprimez les lignes en trop avant d’enregistrer|Confirmer les modifications de règles actives ?|L’approbation automatique est active ; ces règles s’appliqueront aussitôt aux nouvelles cartes.|Appliquer en direct|Ajoutées {added}, retirées {removed} : {list}|Reprendre l’approbation automatique ?|La reprise réactive votre portée et vos règles personnalisées pour les cartes à venir.|' +
      'clic envoyé · en attente de l’hôte|confirmé par l’hôte|ID de requête manquant|espace de travail non vérifié|autre espace de travail|modifié avant le clic|erreur de clic|Import annulé : champs invalides ({fields})|' +
      'Choisi : {selected} · Actif : {active}|Une extension de thème externe gère les couleurs ; polices, coins et espacements ci-dessous restent actifs.|Actif : {effective} (appairé depuis {selected})|Paire : {a} ↔ {b}|Choisissez un thème ci-dessous pour activer l’appairage|' +
      'Délai de traduction dépassé. Réessayez ou changez de moteur|Limite d’appels (429). Réessayez plus tard|Échec d’authentification. Vérifiez la clé API dans les réglages|Service de traduction inaccessible. Vérifiez le réseau ou l’URL|Traduction indisponible ; veuillez réessayer|Détails de l’erreur|Déjà dans la langue cible|Réflexion en cours — traduction à la fin (cliquez sur Réessayer pour forcer)|Traduit les titres de la barre et de l’historique via « {engine} » (original au survol)|Connecté ({ms} ms)|Échec du vidage du cache|' +
      'Clic envoyé|clic envoyé · carte fermée (non confirmé)|Impossible de lire le fichier sélectionné|Réglages de traduction|Échec de l’enregistrement des réglages|Échec de la suppression de la clé|' +
      'vérification hôte requise (confirmation manuelle)|refusé par l’hôte|erreur de vérification hôte|Vérification de requête indisponible : les essais sont journalisés et les clics restent manuels|Import annulé : règles personnalisées invalides ({list})',
    de:
      'Klick fehlgeschlagen (nicht ausgeführt)|Nicht gespeichert: höchstens 30 Regeln erlaubt ({n} eingegeben); bitte überzählige Regeln entfernen|Änderungen an aktiven Regeln bestätigen?|Die Live-Autofreigabe ist aktiv; geänderte Regeln gelten sofort für neue Karten.|Regeln live anwenden|Hinzugefügt: {added}, entfernt: {removed}: {list}|Live-Autofreigabe fortsetzen?|Beim Fortsetzen gelten gespeicherter Bereich und Regeln sofort wieder für neue Karten.|' +
      'geklickt · warte auf Bestätigung|vom Host bestätigt|Anfrage-ID fehlt|Arbeitsbereich ungeprüft|anderer Arbeitsbereich|vor Klick geändert|Klickfehler|Nicht importiert: ungültige Feldwerte ({fields})|' +
      'Gewählt: {selected} · Aktiv: {active}|Ein externes Design-Plugin steuert die Farben; Schriften, Ecken und Abstände unten bleiben aktiv.|Aktiv: {effective} (automatisch gepaart aus {selected})|Paar: {a} ↔ {b}|Unten ein Farbschema wählen, um Pairing zu aktivieren|' +
      'Zeitüberschreitung bei der Übersetzung. Erneut versuchen oder Modell wechseln|Anfragelimit (429) erreicht. Bitte später erneut versuchen|Authentifizierung fehlgeschlagen. API-Schlüssel in den Einstellungen prüfen|Übersetzungsdienst nicht erreichbar. Netzwerk oder Adresse prüfen|Übersetzung derzeit nicht verfügbar; bitte erneut versuchen|Fehlerdetails|Bereits in der Zielsprache|Denkt noch nach – übersetze nach Abschluss (Erneut für Sofortstart)|Übersetzt Seitenleisten- & Verlaufstitel über „{engine}“ (Original per Hover)|Verbunden ({ms} ms)|Cache konnte nicht geleert werden|' +
      'Klick ausgelöst|geklickt · Dialog geschlossen (unbestätigt)|Ausgewählte Datei konnte nicht gelesen werden|Übersetzungseinstellungen|Speichern der Einstellungen fehlgeschlagen|Schlüssel konnte nicht gelöscht werden|' +
      'Host-Prüfung fehlt (bleibt manuell)|vom Host abgelehnt|Host-Prüfungsfehler|Anfrageprüfung nicht verbunden: Testprotokoll läuft, Klicks bleiben vorerst manuell|Nicht importiert: ungültige Freigaberegeln ({list})',
    ru:
      'Ошибка клика (не выполнено)|Не сохранено: допускается не более 30 правил (введено {n}); удалите лишние строки перед сохранением|Подтвердить изменение активных правил?|Автоподтверждение активно; изменённые правила сразу применятся к новым карточкам.|Применить правила|Добавлено {added}, удалено {removed}: {list}|Возобновить автоподтверждение?|После возобновления сохранённая область и правила снова начнут действовать.|' +
      'нажато · ожидание ответа|подтверждено хостом|нет ID запроса|проект не подтверждён|другой проект|изменилось до клика|сбой клика|Не импортировано: неверные значения ({fields})|' +
      'Выбрано: {selected} · Активно: {active}|Цветами управляет внешний плагин тем; шрифты, скругления и отступы ниже по-прежнему работают.|Активно: {effective} (автопара к {selected})|Пара: {a} ↔ {b}|Выберите цветовую схему ниже для автоподбора пары|' +
      'Время ожидания перевода истекло. Повторите или смените сервис|Превышен лимит запросов (429). Попробуйте позже|Ошибка авторизации. Проверьте API-ключ в настройках перевода|Сервис перевода недоступен. Проверьте сеть или адрес|Перевод временно недоступен; повторите попытку|Детали ошибки|Уже на выбранном языке|ИИ ещё размышляет — переведём после завершения (или нажмите Повтор)|Переводит заголовки списка и истории через «{engine}» (оригинал в подсказке)|Подключено ({ms} мс)|Не удалось очистить кэш|' +
      'Клик отправлен|нажато · карточка закрыта (без ответа)|Не удалось прочитать выбранный файл|Настройки перевода|Не удалось сохранить настройки|Не удалось очистить ключ|' +
      'нет проверки хоста (ручное подтверждение)|отклонено хостом|ошибка проверки хоста|Проверка запросов недоступна: журнал проб работает, реальные клики остаются ручными|Не импортировано: ошибки в правилах разрешения ({list})',
    'pt-BR':
      'Falha ao clicar (ação não aplicada)|Não salvo: máximo de 30 regras ({n} informadas); remova o excesso antes de salvar|Confirmar alteração nas regras ativas?|A aprovação automática está ativa; as alterações valerão já para os novos cartões.|Aplicar regras agora|Adicionadas {added}, removidas {removed}: {list}|Retomar aprovação automática?|Ao retomar, seu escopo e regras salvas passam a valer para novos cartões.|' +
      'clicado · aguardando resposta|confirmado pelo app|sem ID de solicitação|workspace não verificado|outro workspace|alterado antes do clique|erro ao clicar|Não importado: valores inválidos ({fields})|' +
      'Escolhido: {selected} · Ativo: {active}|Um tema externo gerencia as cores; tipografia, cantos e espaçamento abaixo continuam ativos.|Ativo: {effective} (pareado de {selected})|Par: {a} ↔ {b}|Escolha uma paleta abaixo para habilitar o pareamento|' +
      'Tempo esgotado ao traduzir. Tente novamente ou troque o motor|Limite de requisições (429). Tente novamente mais tarde|Falha na autenticação. Confira a chave de API nas configurações|Serviço de tradução inacessível. Verifique rede ou endereço|Tradução indisponível no momento; tente novamente|Detalhes do erro|Já está no idioma de destino|Pensamento em andamento — aguardando terminar (ou clique em Tentar de novo)|Traduz títulos da barra e do histórico via "{engine}" (passe o mouse para ver o original)|Conectado ({ms}ms)|Falha ao limpar o cache|' +
      'Clique enviado|clicado · diálogo fechado (sem confirmação)|Não foi possível ler o arquivo selecionado|Configurações de tradução|Falha ao salvar configurações|Falha ao limpar a chave|' +
      'requer verificação do app (confirmação manual)|bloqueado pelo app|erro na verificação do app|Verificação do app indisponível: o registro de teste segue ativo e cliques exigem ação manual|Não importado: regras personalizadas inválidas ({list})',
  };
  const SAG_UI_EXTRA_KEYS = (
    'presetDesc customPackLabel customPackDesc customPackImportBtn customPackEditBtn customPackHideBtn customPackApplyBtn customPackExportBtn customPackMissingBtn customPackMissingTip customPackCollectBtn customPackClearBtn customPackPlaceholder customPackApplied customPackCleared customPackEmpty customPackExported customPackMissingExported ' +
    'modDescHostI18n modDescPromptQueue modDescPromptLibrary modDescReadingNav uiReadingCollapseLabel uiReadingCollapseDesc ' +
    'plTriggerBtn plTriggerTitle plBackBtn plInsertBtn plModeAppend plModeReplace plNewSnippetTitle plEditSnippetTitle plTitlePlaceholder plDescPlaceholder plTagsPlaceholder plBodyPlaceholder plSaveBtn plEditBtn plDeleteBtn plBadgeSlash plBadgeBuiltin plBadgeUser ' +
    'convPlAdvSummary convPlOpenBtn convPlExportBtn convPlImportBtn convPlImportPlaceholder convPlExportDone convPlImportOk convPlImportErr convPlCountBadge ' +
    'modDescSafeAutoAccept modDescThemeStudio modDescQuotaPulse modDescCompactGuard modDescPrecompactExport ' +
    'themeCompactSidebarLabel themeCompactSidebarDesc themeWideReadableLabel themeWideReadableDesc themeCustomCssLabel themeCustomCssPlaceholder themeCustomCssApply themeCustomCssClear themeCustomCssApplied ' +
    'customPackAdvSummary cfgModeCountdown convDraftCount convThresholdsDesc convQueueLabel convQueueDesc convBookmarksLabel convBookmarksDesc convOpenVaultBtn convDraftDesc ' +
    'guardWatchdogDesc guardRadarDesc guardAudioLabel guardAudioDesc guardAudioOff guardAudioChime guardAudioTts guardAudioBoth guardAudioTestBtn guardQuietPlaceholder guardQuietClear guardAutoAcceptAdvSummary guardAutoAcceptCustomLabel guardAutoAcceptCustomApply guardAutoAcceptCustomSaved guardQuotaAdvSummary guardQuota5hLabel guardQuota7dLabel ' +
    'hudNovSpecLock hudNovVerifyBlocked hudNovVerifyFail hudNovMemDrift hudNovAwaiting hudNovGuardBlocked hudNovGuardConfirm hudNovHealth cardExportMdBtn convExportChatLabel convExportChatDesc cardChipQueue ' +
    'plSelQuoteBtn plSelTplBtn plCtxCopySel plCtxQuoteSel plCtxUseTpl plCtxCompactFocus plCtxBtw plCtxPlan plCtxOpenPalette plCtxDraftBusy plCtxCopyPath plCtxInsertAt rewindBtnTitle rewindNovFiles rewindCompactFocus rewindCopyHandoff ' +
    'scSettingsDrawer scShortcutSheet scPromptPalette scSlashSlash scSlashSlashKey scTurnJump scOutlineSearch scBookmarkVault scSentHistory ' +
    'autoAcceptDesc themeDesc themePairActiveHint lookPrismObsidian lookClaudeWarm lookDaylightStudio lookMatchaNote lookPhantomPop lookDoodleInk lookPixelGeek ' +
    'lookAuroraLiquid themeNative themeObsidianPrism themeWarmBasalt themeMidnight themeNord themeOled themeTokyoNight themeCatppuccin themeCrystalDay themeWarmPaper themeRoseDawn themeMatchaJournal themePhantomCrimson themeDoodleSketch themePixelTerminal themeAuroraGlass ' +
    'themeAccentLabel themeAccentDesc accentFollow accentCobalt accentIris accentAmber accentEmerald accentRose accentMono themeSurfaceLabel themeSurfaceDesc themeSubSurface themeSubCorners themeSubDensity ' +
    'surfaceClean surfaceSmoked surfacePaper surfaceGlass cornerSharp cornerBalanced cornerSoft cornerPill themeFontMotionLabel themeFontMotionDesc themeSubCodeFont themeSubChatFont chatFontDefault chatFontSystem chatFontPingfang ' +
    'chatFontNoto chatFontSerif themeSubMotion themeSubGlow codeFontDefault codeFontSarasa themeLigatures themeStreamFade themeSmoothCaret themeGlowOff themeGlowSubtle themeGlowVivid themeConflictPolicyLabel themeCjk densityCompact densityBalanced densityComfortable quotaDesc ' +
    'thoughtEngineLabel thoughtEngineMt thoughtEngineOpenai thoughtEngineOllama thoughtTriggerLabel thoughtTriggerAuto thoughtTriggerManual thoughtViewBilingual thoughtViewTranslated thoughtTitlesToggle thoughtProviderLabel thoughtToolsLabel thoughtKeyStored thoughtSaveBtn thoughtClearKeyBtn thoughtTestBtn thoughtStyleLabel thoughtStyleTech thoughtStyleConcise thoughtClearCacheBtn thoughtCacheCleared thoughtSavedOk thoughtOfflineErr'
  ).split(' ');
  const SAG_UI_EXTRA_COPY = {
    ja:
      'よく使う機能セットをワンクリックで切り替え（選択済みまたは無効にしたテーマはそのまま保持）|カスタム翻訳辞書|JSON 辞書を読み込みまたは編集して訳語を上書き（上限 256KB / 2000 語 / 50 パターン）|JSON を読み込む|JSON を編集|編集を閉じる|適用|カスタム辞書を書き出す|未翻訳リストを書き出す|先に「未翻訳語を収集」を有効にしてください|未翻訳語を収集|カスタム辞書を消去|{"locale":"ja","exact":{"Settings":"システム設定"},"patterns":[]}|{exact} 件の語句と {patterns} 件のパターンを読み込みました（{locale}）|カスタム翻訳辞書をすべて消去しました|書き出せるカスタム辞書がありません|カスタム辞書（{locale}）を書き出してコピーしました|未翻訳語テンプレート（{count} 件）を書き出してコピーしました|' +
      'コードやコマンド、会話本文を避けて画面表示を 10 言語にリアルタイム翻訳|応答生成中に次のプロンプトを予約し、終了後に自動で順次送信|Ctrl/Cmd+Alt+P でよく使うコマンドや変数値付き定型文を呼び出し|長いコードを自動で折りたたんでコピーバーを表示し、Alt+↑/↓ で質問間を移動|コード自動折りたたみ行数|指定行数を超える会話内コードを自動で折りたたみ、上部操作バーを表示|' +
      '⌘ 定型文|プロンプト集を開く (Ctrl/Cmd+Alt+P)|← 戻る|入力欄に挿入|モード：下書きに追記|モード：下書きを置換|新しいスニペット|スニペットを編集|タイトル（必須・80文字以内）|簡単な説明（任意）|タグ（カンマ区切り 例: review, debug）|プロンプト本文（{{変数=既定値}} 形式対応）|保存|編集|削除|スラッシュ|定型|カスタム|' +
      'プロンプトライブラリ|プロンプト集を開く|スニペットを JSON で書き出す|JSON を検証して読み込む|{"snippets":[{"title":"レビュー","body":"{{target}} を確認してください"}]}|カスタムスニペット（{n} 件）を書き出してコピーしました|{count} 件のスニペットを読み込みました（合計 {total} 件）|スニペット JSON の形式が正しくありません|カスタム {user} · NOV {nov}|' +
      '安全な読み取り操作を自動承認し、危険なコマンドは常に手動確認を必須化|15 種類の配色テーマ、表示密度、フォント、滑らか表示を一括調整|5 時間および週間の残り利用枠と制限解除までの目安を表示|上限付近で /compact を自動実行し、再開用の要点を保持|現在の会話を機密情報マスク済みの Markdown ファイルで保存|' +
      'コンパクトなサイドバー|会話一覧の行間を詰めてより多くの履歴を表示|ワイド読みやすさレイアウト|会話表示幅を広げて長いコードや差分の折り返しを軽減|カスタムスタイル|/* カスタム CSS を入力（最大 8192 文字・外部参照は無効） */|CSS を適用|CSS を消去|検証済みのカスタム CSS を適用しました|' +
      'カスタム辞書と未翻訳語の収集|カウントダウン (3秒)|下書き {n} 件|自動圧縮のしきい値、動作モード、優先して残す内容を設定|プロンプト待機キュー|応答待ちのあいだに次の入力を並べ、完了後に自動で順次送信|ターンブックマークと保管庫|Ctrl/Cmd+Shift+B で会話横断の検索と一括書き出しに対応|ブックマーク保管庫を開く|未送信の下書きを 7 日間自動保護し、再読み込みやタブ切替後も復元可能|' +
      'AI の応答が長時間止まった時に控えめに通知|どの会話状態で通知を送るかを選択|効果音と音声通知|ウィンドウが非表示のときだけ端末内で音や音声で通知（外部通信なし）|オフ|チャイム音|ローカル音声|チャイム＋音声|テスト再生|通知を控える時間帯 例: 22:00-08:00（空欄で解除）|消去|カスタム許可ルール（危険操作は常にブロック）|許可するコマンド正規表現（1行に1ルール）|ルールを保存|{n} 件のカスタム許可パターンを保存しました|ローカル利用回数の通知目安|5時間の目安しきい値|週間の目安しきい値|' +
      '仕様ロック中|検証ブロック|検証失敗|要確認メモリ {n}|確認待ち {n}|ガード拒否 {n}|要手動確認 {n}|状態スコア {n}|書き出し|現在の会話を書き出す|個人情報を伏せた Markdown 形式で会話を保存|待機中 {n}|' +
      '引用して聞く|定型文を使う|選択テキストをコピー|入力欄へ引用|プロンプト定型文に入れる…|この箇所に注目して /compact を入力|/btw 補足質問する|/plan 計画モードへ切替|プロンプト集を開く…|入力欄に下書きがあります。先に送信か消去をしてください|ファイルパスをコピー|@ファイル参照を挿入|ターン復旧メニュー（圧縮 / 引継ぎ / ロールバック）|このターン前のファイルを戻す (agy-NOV)|このターンに注目して /compact を入力|このターンまでの引継ぎ要約をコピー|' +
      '設定ドロワーを開閉|キーボード一覧を表示|プロンプトライブラリを開く|空の入力欄からプロンプト集を開く|//（入力欄が空のとき）|前後のユーザー発言へ移動|現在の会話アウトラインを検索|全会話ブックマーク保管庫を開く|空の入力欄で送信済み履歴を切り替え|' +
      '安全な操作だけを自動承認し、破壊的・高リスク操作は必ず確認を求めます|ダーク・ライト・特別デザインを切り替えます（即座に反映）|自動ペア切替：{name}|オブシディアン光学|ウォーム書斎|デイライト結晶|抹茶ノート|ファントムポップ|ペン画スケッチ|レトロドット|オーロラ液晶|' +
      'ネイティブ|オブシディアン・ダーク|ウォーム・バサルト|ミッドナイト・インク|ノルディック・フロスト|ピュア黒 OLED|トーキョー・ナイト|モカ・カプチーノ|クリスタル・デイ|ウォーム・ペーパー|ローズ・ドーン|抹茶ジャーナル|ファントム・クリムゾン|手描きスケッチ|ドットターミナル|オーロラ・グラス|' +
      'ボタンと強調色|ボタンやリンク、フォーカス枠の配色（背景に応じて自動で読みやすく調整）|テーマ標準|コバルト|アイリスパープル|アンバーゴールド|エメラルド|ローズピンク|チタンモノクロ|カード質感・角丸・行間|吹き出しの見た目、角の丸み、読みやすい行間を調整|カード質感|角の丸み|表示間隔|' +
      'クリーン標準|スモーク多面体|紙とインク|オーロラ軽グラス|シャープ|バランス|ソフト|ピル型|フォントと読みやすさ|コード文字・本文フォント・滑らか表示・カーソルや下部光彩を設定|コード用フォント|本文フォント|標準本文|システムサンセリフ|ヒラギノ・角ゴ|源ノ角ゴシック|明朝・セリフ|動作オプション|下部グロウ|標準等幅|更紗ゴシック|コード合字|滑らかな文字表示|滑らかカーソル|オフ|控えめ|鮮やか|外部テーマ競合時の扱い|日本語文字の視認性調整|コンパクト|標準バランス|ゆったり|5 時間・週間利用枠の残量と制限解除待ちを表示|' +
      '翻訳方式|機械翻訳|OpenAI 互換|ローカル Ollama|自動・クリック切り替え|自動翻訳|クリックして翻訳|原文と訳文を並べて表示|訳文のみ表示|サイドバーの会話タイトルも翻訳|モデルと接続先|接続テストとキャッシュ|キーが保存されています。|保存|キーを削除|接続テスト|訳文スタイル|技術詳細を保つ|簡潔に|翻訳キャッシュを消去|ローカル翻訳キャッシュを消去しました|翻訳設定をローカルに保存しました|バックグラウンドサービスが利用できません。プラグインを再起動してお試しください',
    ko:
      '자주 쓰는 기능 모음을 한 번에 전환(직접 고르거나 끈 테마는 그대로 유지)|사용자 지정 번역 사전|JSON 사전을 가져오거나 편집해 번역 어구를 덮어씁니다(최대 256KB / 2000개 항목 / 50개 패턴)|JSON 가져오기|JSON 편집|편집 접기|적용|사전 내보내기|미번역 목록 내보내기|먼저 "누락 문구 수집"을 켜 주세요|누락 문구 수집|사용자 지정 사전 비우기|{"locale":"ko","exact":{"Settings":"시스템 설정"},"patterns":[]}|정확 일치 {exact}개 / 패턴 {patterns}개를 가져왔습니다({locale})|모든 사용자 지정 언어 팩을 비웠습니다|내보낼 사용자 지정 언어 팩이 없습니다|사용자 지정 팩({locale})을 내보내고 복사했습니다|미번역 문구 템플릿({count}개)을 내보내고 복사했습니다|' +
      '코드 블록, 명령어, 대화 본문을 건너뛰고 화면 UI 10개 언어를 실시간 번역|AI 응답 중에 다음 프롬프트를 대기열에 넣고 완료 후 순서대로 자동 전송|Ctrl/Cmd+Alt+P로 슬래시 명령, {{var}} 스니펫 및 보조 템플릿 호출|긴 코드 블록을 자동 접고 복사 바를 띄우며 Alt+↑/↓로 대화 이동|코드 자동 접기 기준 줄 수|지정 줄 수보다 긴 대화 코드 블록을 자동으로 접고 상단 도구 막대 표시|' +
      '⌘ 프롬프트|프롬프트 라이브러리 열기 (Ctrl/Cmd+Alt+P)|← 뒤로|입력란에 넣기|방식: 초안 뒤에 추가|방식: 초안 덮어쓰기|새 스니펫 만들기|스니펫 편집|제목(필수, 80자 이내)|짧은 설명(선택)|태그(쉼표로 구분 예: review, debug)|프롬프트 본문({{변수=기본값}} 지원)|저장|편집|삭제|슬래시|기본 템플릿|사용자 지정|' +
      '프롬프트 라이브러리|프롬프트 라이브러리 열기|스니펫 JSON 내보내기|검증 후 스니펫 가져오기|{"snippets":[{"title":"코드 검토","body":"{{target}} 검토 부탁"}]}|사용자 지정 스니펫({n}개)을 내보내고 복사했습니다|스니펫 {count}개를 가져왔습니다(전체 {total}개)|스니펫 JSON 형식이 올바르지 않습니다|내 항목 {user} · NOV {nov}|' +
      '안전한 읽기 동작은 자동 승인하고 위험한 명령은 항상 수동 확인 요구|어두움/밝음/개성 있는 15종 테마, 여백, 글꼴 및 모션 조정|남은 5시간·주간 할당량과 제한 해제 카운트다운 표시|한도 도달 전 /compact를 자동 실행하고 이어가기 요약 보존|현재 대화를 민감 정보 가림 처리한 Markdown 파일로 저장|' +
      '슬림 사이드바|목록 줄 간격을 좁혀 더 많은 대화를 한눈에 표시|와이드 읽기 레이아웃|대화 본문 폭을 넓혀 긴 코드나 변경 내역 줄바꿈 감소|사용자 지정 스타일|/* 사용자 CSS 입력(최대 8192자, 외부 링크 차단) */|CSS 적용|CSS 비우기|검증된 사용자 CSS를 적용했습니다|' +
      '사용자 지정 사전 및 미번역 문구|카운트다운 (3초)|초안 {n}개|자동 압축 기준 비율, 실행 방식, 요약 시 우선 보존 항목 설정|프롬프트 대기열 상태|응답 중에 다음 질문을 미리 넣어 두고 완료 후 자동 전송|턴 북마크 및 보관함|Ctrl/Cmd+Shift+B로 모든 세션에서 북마크 검색 및 내보내기|북마크 보관함 열기|전송 전 초안을 7일간 보호해 새로고침이나 탭 전환 뒤에도 복구 가능|' +
      'AI 응답이 오래 멈추면 조용히 확인 알림 표시|어떤 대화 상태에서 알림을 보낼지 선택|효과음 및 음성 알림|창이 비활성 상태일 때만 기기 내 효과음/음성으로 알림(네트워크 사용 안 함)|끄기|알림음|로컬 음성|알림음+음성|미리 듣기|방해 금지 시간 예: 22:00-08:00(비워 두면 해제)|지우기|사용자 지정 허용 규칙(고위험 명령은 항상 차단)|허용 정규식(줄마다 1개)|규칙 저장|사용자 지정 허용 규칙 {n}개를 저장했습니다|로컬 사용량 알림 기준|5시간 알림 기준|주간 알림 기준|' +
      '사양 잠금 중|검증 차단됨|검증 실패|확인 필요 메모리 {n}|대기 중 {n}|가드 차단 {n}|수동 확인 {n}|상태 점수 {n}|내보내기|현재 대화 내보내기|민감 정보를 가린 Markdown 대화 사본을 다운로드합니다|대기 {n}개|' +
      '인용해서 질문|템플릿 쓰기|선택 영역 복사|입력창에 인용|프롬프트 템플릿에 넣기…|이 부분을 중심으로 /compact 채우기|/btw 곁가지 질문하기|/plan 계획 모드로 전환|프롬프트 라이브러리 열기…|입력창에 초안이 있어 먼저 보내거나 비워 주세요|파일 경로 복사|@파일 참조 넣기|턴 복구 메뉴(압축 / 인수인계 / 되돌리기)|이 턴 전으로 파일 되돌리기 (agy-NOV)|이 턴에 집중해 /compact 채우기|이 턴까지의 인수인계 요약 복사|' +
      '설정 서랍 열기/닫기|단축키 안내 보기|프롬프트 라이브러리 및 팔레트 열기|빈 입력창에서 프롬프트 라이브러리 빠르게 열기|// (입력창 비어 있을 때)|이전/다음 사용자 턴으로 이동|현재 대화 개요 검색|모든 대화 북마크 보관함 열기|빈 입력창에서 최근 전송 내역 순환|' +
      '안전한 단계만 자동 승인하며 시스템 파괴·고위험 명령은 반드시 확인을 받습니다|어두운·밝은·스타일 테마를 선택하면 즉시 창 전체에 적용됩니다|자동 짝 맞춤: {name}|옵시디언 옵틱|따뜻한 서재|주광 크리스탈|말차 노트|팬텀 팝|펜화 스케치|도트 터미널|오로라 리퀴드|' +
      '기본 테마|옵시디언 다크|웜 바살트|미드나잇 잉크|노르드 프로스트|순수 블랙 OLED|도쿄 나이트|모카 카푸치노|크리스탈 데이|따뜻한 종이|로즈 던|말차 저널|팬텀 크림슨|두들 스케치|픽셀 터미널|오로라 글라스|' +
      '버튼 및 강조 색상|주요 버튼, 링크, 포커스 색상을 설정합니다(배경 대비 자동 보정)|테마 기본값|코발트 블루|아이리스 퍼플|앰버 골드|에메랄드|로즈 레드|티타늄 모노|카드 질감, 모서리 및 간격|말풍선 스타일, 모서리 둥글기, 읽기 줄 간격 조정|카드 스타일|모서리 둥글기|대화 간격|' +
      '깔끔한 기본|스모크 입체|종이와 잉크|오로라 반투명|직선형|균형|부드럽게|알약형|글꼴 및 모션|코드·본문 글꼴, 부드러운 출력 표시, 커서 및 하단 은은한 빛 설정|코드 글꼴|대화 글꼴|기본 글꼴|시스템 산세리프|애플·맑은고딕|본고딕|명조·세리프|모션 옵션|하단 빛 효과|기본 고정폭|사라사 고딕|글자 합자|부드러운 응답 표시|부드러운 커서|끄기|은은하게|선명하게|외부 테마 충돌 처리|한중일 글꼴 보정|좁게|보통|여유롭게|남은 5시간·주간 할당량과 제한 경고를 표시|' +
      '번역 방식|기계 번역|OpenAI 호환|로컬 Ollama|번역 조건|자동 번역|눌러서 번역|원문과 번역 함께 보기|번역문만 보기|왼쪽 목록의 대화 제목도 번역|모델 및 연결 주소|연결 및 캐시|키가 저장되어 있습니다.|저장|키 지우기|연결 테스트|번역 말투|기술 용어와 맥락 유지|간결하게|번역 캐시 지우기|로컬 번역 캐시를 비웠습니다|번역 설정을 기기에 저장했습니다|백그라운드 서비스에 연결할 수 없습니다. 플러그인을 재시작한 뒤 다시 시도하세요',
    es:
      'Cambia combinaciones de funciones habituales conservando el tema elegido o desactivado|Traducciones personalizadas|Importa o edita diccionarios JSON para sobrescribir textos (≤256 KB / 2000 exactas / 50 patrones)|Importar JSON|Editar JSON|Ocultar editor|Aplicar|Exportar paquete propio|Exportar frases faltantes|Activa primero «Recoger faltantes»|Recoger faltantes|Borrar paquetes propios|{"locale":"es","exact":{"Settings":"Ajustes del sistema"},"patterns":[]}|Importadas {exact} exactas y {patterns} expresiones ({locale})|Todos los paquetes propios fueron borrados|No hay paquetes propios para exportar|Paquete propio ({locale}) exportado y copiado|Plantilla faltante ({count} frases) exportada y copiada|' +
      'Traduce la interfaz en tiempo real a 10 idiomas omitiendo código, comandos y mensajes|Encola el siguiente mensaje mientras responde la IA y lo envía al quedar libre|Pulsa Ctrl/Cmd+Alt+P para usar atajos /, fragmentos con variables y plantillas|Pliega bloques largos de código con barra fija y navega entre turnos con Alt+↑/↓|Límite de líneas para plegar|Pliega automáticamente bloques de código más largos que estas líneas|' +
      '⌘ Prompts|Abrir biblioteca de prompts (Ctrl/Cmd+Alt+P)|← Volver|Insertar en el campo|Modo: añadir al borrador|Modo: reemplazar borrador|Nuevo fragmento|Editar fragmento|Título (obligatorio, máx. 80)|Descripción breve (opcional)|Etiquetas separadas por comas|Texto del prompt (acepta {{variable=valor}})|Guardar|Editar|Eliminar|Comando|Plantilla|Propio|' +
      'Biblioteca de prompts|Abrir biblioteca de prompts|Exportar fragmentos JSON|Validar e importar JSON|{"snippets":[{"title":"Revisión","body":"Revisa {{target}}"}]}|Exportados y copiados {n} fragmentos propios|Importados {count} fragmentos ({total} en total)|JSON de fragmentos no válido|{user} propios · {nov} de NOV|' +
      'Aprueba automáticamente lecturas seguras y bloquea siempre comandos de riesgo|15 temas oscuros, claros o creativos, espaciado, fuentes y efectos visuales|Muestra cuota restante de 5 h y semanal con cuenta atrás de reinicio|Ejecuta /compact automáticamente antes del límite conservando una barra de retorno|Descarga la conversación actual en Markdown con secretos censurados|' +
      'Barra lateral compacta|Junta más las filas para mostrar más conversaciones|Lectura amplia|Ensancha el área del chat para ver código largo sin tantos saltos|Estilos CSS propios|/* Pega CSS propio (máx. 8192 car., sin enlaces externos) */|Aplicar CSS|Borrar CSS|CSS propio verificado y aplicado|' +
      'Paquetes propios y recopilador|Auto (3 s)|{n} borradores|Elige umbral, modo de ejecución y qué conservar en /compact|Estado de la cola|Añade prompts mientras genera la IA para enviarlos al terminar|Marcadores y archivo|Pulsa Ctrl/Cmd+Shift+B para buscar y exportar mensajes marcados|Abrir archivo de marcadores|Protege borradores sin enviar 7 días ante recargas o cambios de chat|' +
      'Avisa cuando la respuesta tarda demasiado sin cambios|Elige qué estados del chat envían notificación|Sonido y lectura en voz alta|Suena localmente solo con la ventana en segundo plano, sin usar red|Desactivado|Tono|Voz local|Tono y voz|Probar|Horario de silencio, ej. 22:00-08:00|Borrar|Reglas personalizadas permitidas (comandos peligrosos bloqueados)|Expresiones permitidas (una por línea)|Guardar reglas|{n} regla(s) guardada(s)|Umbrales locales de aviso|Aviso de 5 horas|Aviso semanal|' +
      'Plan bloqueado|Validación bloqueada|Validación fallida|{n} recuerdos por revisar|{n} pendientes|Bloqueado por escudo: {n}|Confirmación pendiente: {n}|Salud {n}|Exportar|Exportar chat actual|Descarga una copia Markdown segura de esta conversación.|{n} en cola|' +
      'Citar|Usar plantilla|Copiar selección|Citar en el campo|Rellenar plantilla de prompt…|Rellenar /compact centrado aquí|/btw Consulta rápida aparte|/plan Cambiar a planificación|Abrir biblioteca…|Hay texto sin enviar en el campo; envíalo o límpialo antes|Copiar ruta del archivo|Insertar referencia @archivo|Opciones de recuperación (Compactar / Traspaso / Revertir)|Revertir archivos antes de este turno (agy-NOV)|Rellenar /compact con este turno|Copiar resumen de traspaso hasta aquí|' +
      'Abrir/cerrar panel de ajustes|Ver hoja de atajos|Abrir biblioteca y comandos|Abrir rápido la biblioteca desde campo vacío|// (con campo vacío)|Ir al turno anterior / siguiente|Buscar turnos en el esquema|Abrir archivo general de marcadores|Recorrer prompts enviados recientemente|' +
      'Aprueba pasos seguros automáticamente y pide confirmación para cambios destructivos|Elige un diseño oscuro, claro o estilizado — efecto inmediato|Emparejado auto: {name}|Óptica obsidiana|Estudio cálido|Cristal diurno|Cuaderno matcha|Pop fantasma|Tinta boceto|Terminal píxel|Cristal aurora|' +
      'Nativo|Obsidiana oscuro|Basalto cálido|Tinta medianoche|Escarcha nórdica|OLED puro|Noche en Tokio|Moca suavizado|Día cristal|Papel cálido|Alba rosada|Diario matcha|Carmesí fantasma|Boceto a lápiz|Píxel retro|Vidrio aurora|' +
      'Color de botones y resaltado|Color de botones principales, enlaces y foco (contraste autoajustado)|Por defecto|Cobalto|Índigo lirio|Ámbar|Esmeralda|Rosa intenso|Titanio monocromo|Tarjetas, bordes y espaciado|Aspecto de tarjetas, redondeo de esquinas y aire entre líneas|Estilo de tarjeta|Bordes|Espaciado|' +
      'Original limpio|Facetas ahumadas|Papel y tinta|Cristal ligero|Recto|Equilibrado|Suave|Píldora|Fuentes y efectos|Tipografías de código y chat, revelado gradual, cursor y luz inferior|Fuente de código|Fuente del chat|Predeterminada|Sin serifas|PingFang/CJK|Noto Sans|Con serifas|Efectos visuales|Brillo inferior|Monoespaciada estándar|Sarasa SC|Ligaduras|Aparición suave|Cursor fluido|Desactivado|Sutil|Intenso|Prioridad ante temas externos|Ajuste tipográfico CJK|Compacto|Equilibrado|Amplio|Muestra cuotas de 5 h y semanal con avisos de límite|' +
      'Método de traducción|Traducción automática|Compatible con OpenAI|Ollama local|Cuándo traducir|Traducir automáticamente|Traducir al pulsar|Original y traducción|Solo traducción|Traducir también títulos de la barra|Ajustes de modelo y URL|Conexión y caché|Clave guardada.|Guardar|Borrar clave|Probar conexión|Estilo de traducción|Mantener detalle técnico|Conciso|Limpiar caché|Caché local de traducción borrada|Ajustes de traducción guardados localmente|Servicio de fondo no disponible; reinicia el complemento e inténtalo de nuevo',
    fr:
      'Basculez entre vos ensembles de fonctions en gardant le thème choisi ou désactivé|Traductions personnalisées|Importez ou modifiez un dictionnaire JSON pour remplacer des textes (≤256 Ko / 2000 exacts / 50 motifs)|Importer JSON|Éditer JSON|Masquer l’éditeur|Appliquer|Exporter mon pack|Exporter phrases manquantes|Activez d’abord « Collecter les manquants »|Collecter manquants|Effacer les packs|{"locale":"fr","exact":{"Settings":"Paramètres système"},"patterns":[]}|{exact} entrées et {patterns} motifs importés ({locale})|Tous les packs personnalisés ont été effacés|Aucun pack personnalisé à exporter|Pack personnalisé ({locale}) exporté et copié|Modèle des phrases manquantes ({count}) exporté et copié|' +
      'Traduit l’interface en 10 langues en direct tout en préservant code, commandes et texte|Met vos prochains messages en attente pendant la réponse et les envoie automatiquement|Raccourci Ctrl/Cmd+Alt+P pour commandes /, extraits {{var}} et modèles d’aide|Replie automatiquement les longs blocs de code avec copie rapide et navigation Alt+↑/↓|Seuil de pliage du code|Replie automatiquement les blocs dépassant ce nombre de lignes|' +
      '⌘ Prompts|Ouvrir la bibliothèque (Ctrl/Cmd+Alt+P)|← Retour|Insérer dans le champ|Mode : ajouter au brouillon|Mode : remplacer le brouillon|Nouvel extrait|Modifier l’extrait|Titre (requis, 80 car. max)|Courte description (facultatif)|Étiquettes séparées par virgules|Texte du prompt (accepte {{variable=défaut}})|Enregistrer|Modifier|Supprimer|Slash|Modèle|Perso|' +
      'Bibliothèque de prompts|Ouvrir la bibliothèque|Exporter extraits JSON|Valider et importer|{"snippets":[{"title":"Revue","body":"Relire {{target}}"}]}|{n} extrait(s) exporté(s) et copié(s)|{count} extrait(s) importé(s) ({total} au total)|JSON d’extraits invalide|{user} perso · {nov} NOV|' +
      'Valide automatiquement les lectures sûres et bloque toujours les commandes risquées|15 thèmes sombres, clairs ou stylisés, densité, polices et animations|Affiche les quotas restants (5 h et semaine) et le délai de réinitialisation|Lance /compact avant saturation en gardant une barre de reprise|Exporte la discussion en Markdown en masquant les informations sensibles|' +
      'Barre latérale compacte|Resserre les lignes de la liste pour afficher plus de discussions|Lecture large|Élargit la zone de discussion pour limiter les retours à la ligne|Styles personnalisés|/* CSS personnalisé (8192 car. max, liens externes bloqués) */|Appliquer CSS|Effacer CSS|CSS personnalisé vérifié et appliqué|' +
      'Packs perso et collecte|Auto (3 s)|{n} brouillons|Configurez le seuil, le mode et les éléments prioritaires de /compact|État de la file d’attente|Empilez vos messages pendant la génération pour envoi automatique|Favoris et coffre|Appuyez sur Ctrl/Cmd+Shift+B pour chercher et exporter vos favoris|Ouvrir le coffre de favoris|Protège vos brouillons 7 jours entre actualisations et changements d’onglet|' +
      'Prévient discrètement si la réponse reste bloquée sans sortie|Choisissez les événements qui déclenchent une alerte|Sonnerie et synthèse vocale|Joue localement uniquement quand la fenêtre est masquée, sans réseau|Désactivé|Carillon|Voix locale|Carillon + voix|Tester|Plage silencieuse ex. 22:00-08:00|Effacer|Règles d’autorisation perso (risques bloqués)|Expressions autorisées (1 par ligne)|Enregistrer règles|{n} règle(s) enregistrée(s)|Seuils locaux d’alerte|Seuil 5 heures|Seuil hebdomadaire|' +
      'Plan verrouillé|Vérif. bloquée|Échec vérif.|{n} mémoires à revoir|{n} en attente|Garde bloqués : {n}|À confirmer : {n}|Santé {n}|Exporter|Exporter cette discussion|Télécharge une copie Markdown expurgée des secrets.|{n} en file|' +
      'Citer|Utiliser modèle|Copier sélection|Citer dans la saisie|Envoyer vers modèle…|Lancer /compact centré ici|/btw Question rapide|/plan Mode planification|Ouvrir la bibliothèque…|Un brouillon est présent ; envoyez-le ou videz le champ d’abord|Copier le chemin|Insérer référence @fichier|Options de reprise (Compacter / Relais / Restaurer)|Restaurer les fichiers avant ce tour (agy-NOV)|Compacter en ciblant ce tour|Copier la fiche de relais jusqu’ici|' +
      'Afficher/masquer les réglages|Afficher les raccourcis|Ouvrir bibliothèque et palette|Ouvrir la bibliothèque depuis un champ vide|// (champ vide)|Aller au tour précédent / suivant|Chercher un tour dans le plan|Ouvrir le coffre global des favoris|Parcourir les derniers prompts envoyés|' +
      'Approuve les actions sûres automatiquement et demande confirmation pour les commandes à risque|Choisissez une apparence sombre, claire ou stylisée — effet immédiat|Paire auto : {name}|Optique obsidienne|Bureau chaleureux|Cristal diurne|Carnet matcha|Pop fantôme|Croquis encre|Terminal pixel|Cristal aurore|' +
      'Système|Obsidienne sombre|Basalte chaud|Encre nocturne|Givre nordique|OLED pur|Nuit à Tokyo|Moka velouté|Jour cristal|Papier chaud|Aurore rosée|Journal matcha|Cramoisi fantôme|Esquisse crayon|Pixel rétro|Verre aurore|' +
      'Couleur des boutons et reflets|Couleur des boutons, liens et contours de focus (contraste ajusté)|Selon le thème|Cobalt|Iris violet|Ambre doré|Émeraude|Rose corail|Titane sobre|Cartes, coins et espacement|Style des cartes, arrondi des bords et aération du texte|Style de carte|Arrondis|Espacement|' +
      'Natif épuré|Facettes fumées|Papier et encre|Verre léger|Net|Équilibré|Doux|Pilule|Polices et animations|Polices du code et du chat, apparition douce, curseur et lueur basse|Police du code|Police du chat|Par défaut|Sans empattement|PingFang/CJK|Noto Sans|Avec empattements|Options d’animation|Lueur inférieure|Monospace standard|Sarasa SC|Ligatures|Apparition fluide|Curseur lissé|Désactivée|Subtile|Vive|Gestion des thèmes externes|Réglage des polices CJK|Compact|Équilibré|Aéré|Affiche le quota restant sur 5 h et 7 j avec alertes de limite|' +
      'Méthode de traduction|Traduction auto|Compatible OpenAI|Ollama local|Déclenchement et affichage|Traduction auto|Traduire au clic|Original et traduction|Traduction seule|Traduire aussi les titres de la liste|Modèle et point d’accès|Connexion et cache|Clé enregistrée.|Enregistrer|Supprimer clé|Tester l’accès|Style de rendu|Fidèle et technique|Concis|Vider le cache|Cache local de traduction vidé|Réglages de traduction enregistrés|Service d’arrière-plan indisponible ; redémarrez l’extension et réessayez',
    de:
      'Gängige Funktionssätze mit einem Klick umschalten (gewähltes oder deaktiviertes Design bleibt erhalten)|Eigene Übersetzungen|JSON-Wörterbuch importieren oder bearbeiten (≤256 KB / 2000 Begriffe / 50 Muster)|JSON importieren|JSON bearbeiten|Editor ausblenden|Anwenden|Paket exportieren|Fehlende exportieren|Zuerst «Fehlende sammeln» aktivieren|Fehlende sammeln|Eigene Pakete löschen|{"locale":"de","exact":{"Settings":"Systemeinstellungen"},"patterns":[]}|{exact} Begriffe / {patterns} Muster importiert ({locale})|Alle eigenen Sprachpakete entfernt|Kein eigenes Sprachpaket zum Exportieren vorhanden|Eigenes Paket ({locale}) exportiert und kopiert|Vorlage mit {count} fehlenden Texten exportiert und kopiert|' +
      'Übersetzt die Oberfläche live in 10 Sprachen und lässt Code, Befehle und Chats unberührt|Reiht Folge-Prompts während der Antwort ein und sendet sie automatisch nacheinander|Öffnet mit Ctrl/Cmd+Alt+P Slash-Kurzbefehle, {{var}}-Vorlagen und Bausteine|Faltet lange Codeblöcke mit Kopierleiste ein; Sprung per Alt+↑/↓ und Übersicht rechts|Zeilen-Schwelle zum Einklappen|Faltet lange Codeblöcke im Chat ab dieser Zeilenzahl automatisch ein|' +
      '⌘ Prompts|Prompt-Bibliothek öffnen (Ctrl/Cmd+Alt+P)|← Zurück|In Eingabefeld einfügen|Modus: an Entwurf anhängen|Modus: Entwurf ersetzen|Neues Snippet|Snippet bearbeiten|Titel (erforderlich, max. 80 Z.)|Kurze Beschreibung (optional)|Schlagwörter kommagetrennt|Prompt-Text (unterstützt {{Variable=Standard}})|Speichern|Bearbeiten|Löschen|Slash|Vorlage|Eigenes|' +
      'Prompt-Bibliothek|Prompt-Bibliothek öffnen|Snippets als JSON exportieren|Prüfen & importieren|{"snippets":[{"title":"Review","body":"Prüfe {{target}}"}]}|{n} eigene Snippets exportiert und kopiert|{count} Snippet(s) importiert (gesamt {total})|Ungültiges Snippet-JSON|{user} eigene · {nov} von NOV|' +
      'Gibt sichere Leseaktionen automatisch frei und blockiert gefährliche Befehle strikt|15 dunkle, helle oder stilisierte Designs, Abstände, Schriften und Leseeffekte|Zeigt verbleibendes 5-Stunden- & Wochenkontingent sowie Reset-Zeit|Führt vor Limit /compact automatisch aus und hält eine Wiederherstellungsleiste bereit|Speichert diesen Chat als geschwärzte Markdown-Datei|' +
      'Kompakte Seitenleiste|Engere Zeilen für mehr sichtbare Chats in der Liste|Breites Leselayout|Verbreitert das Chat-Feld gegen häufige Zeilenumbrüche im Code|Eigenes CSS|/* Eigenes CSS eingeben (max. 8192 Zeichen, keine externen URLs) */|CSS anwenden|CSS leeren|Geprüftes eigenes CSS angewendet|' +
      'Eigene Pakete & Sammler|Auto (3s)|{n} Entwürfe|Schwellenwert, Auslöseart und Prioritäten für /compact festlegen|Prompt-Warteschlange|Während der Antwort neue Prompts vormerken und automatisch senden|Lesezeichen & Archiv|Mit Ctrl/Cmd+Shift+B gespeicherte Züge chatübergreifend suchen und exportieren|Lesezeichen-Archiv öffnen|Schützt ungesendete Entwürfe 7 Tage beim Neuladen oder Chatwechsel|' +
      'Meldet dezent, wenn eine KI-Antwort länger stillsteht|Auswählen, welche Chat-Zustände eine Meldung auslösen|Hinweiston & Sprachausgabe|Spielt nur lokal ab, wenn das Fenster verdeckt ist (ohne Netzwerk)|Aus|Signalton|Lokale Stimme|Ton + Stimme|Testen|Ruhezeit, z. B. 22:00-08:00|Leeren|Eigene Freigabe-Regeln (Risikobefehle bleiben gesperrt)|Erlaubte Regex (1 pro Zeile)|Regeln speichern|{n} eigene Regel(n) gespeichert|Lokale Hinweise zum Verbrauch|5-Stunden-Hinweis|Wochen-Hinweis|' +
      'Plan gesperrt|Prüfung blockiert|Prüfung fehlgeschlagen|Erinnerungen prüfen: {n}|Ausstehend: {n}|Blockiert: {n}|Bestätigen: {n}|Statuswert {n}|Exportieren|Aktuellen Chat exportieren|Lädt eine bereinigte Markdown-Kopie dieses Chats herunter.|{n} wartend|' +
      'Zitieren|Vorlage nutzen|Auswahl kopieren|In Eingabe zitieren|In Prompt-Vorlage einfügen…|/compact gezielt darauf ansetzen|/btw Kurze Nebenfrage|/plan Zur Planung wechseln|Bibliothek öffnen…|Entwurf im Eingabefeld; bitte zuerst absenden oder leeren|Dateipfad kopieren|@Datei-Verweis einfügen|Zug-Wiederherstellung (Komprimieren / Übergabe / Zurück)|Dateien vor diesem Zug zurücksetzen (agy-NOV)|/compact auf diesen Zug fokussieren|Übergabe-Kurzbericht bis hier kopieren|' +
      'Einstellungsleiste ein/ausblenden|Tastenkürzel-Übersicht anzeigen|Prompt-Bibliothek & Palette öffnen|Bibliothek aus leerem Eingabefeld starten|// (bei leerem Feld)|Zur vorherigen / nächsten Runde springen|Runden in der Chat-Gliederung suchen|Chatübergreifendes Lesezeichen-Archiv öffnen|Letzte gesendete Prompts durchblättern|' +
      'Bestätigt sichere Schritte selbstständig; lösch- oder systemkritische Befehle erfordern deine Zustimmung|Dunkles, helles oder spezielles Design wählen — wird sofort übernommen|Auto-Paar: {name}|Obsidian-Optik|Warmes Studio|Tageslicht-Kristall|Matcha-Journal|Phantom-Pop|Tusche-Skizze|Pixel-Terminal|Aurora-Fluid|' +
      'Systemstandard|Obsidian Dunkel|Warmer Basalt|Mitternachtstinte|Nordischer Frost|Reines OLED-Schwarz|Tokio bei Nacht|Sanfter Mokka|Kristallklarer Tag|Warmes Papier|Rosenmorgen|Matcha-Notizbuch|Phantom-Karmin|Skizzenbuch|Pixel-Konsole|Aurora-Glas|' +
      'Tasten- & Akzentfarbe|Haupttasten, Links und Fokusrahmen (automatisch auf Kontrast abgestimmt)|Wie Design|Kobaltblau|Iris-Violett|Bernstein|Smaragd|Rosenrot|Titan-Grau|Kartenstil, Ecken & Abstand|Darstellung der Chat-Blasen, Abrundung und Zeilenabstand|Kartenstil|Ecken|Abstand|' +
      'Klar nativ|Rauchglas-Facetten|Papier & Tinte|Leichtes Glas|Kantig|Ausgewogen|Weich|Rund|Schriften & Effekte|Code- und Textschrift, weiches Einblenden, Cursor und Bodenleuchten|Code-Schrift|Chat-Schrift|Standard|System-Sans|PingFang/CJK|Noto Sans|Serife|Bewegungseffekte|Bodenleuchten|Standard-Mono|Sarasa SC|Ligaturen|Sanftes Texteinblenden|Weicher Cursor|Aus|Dezent|Kräftig|Verhalten bei fremden Designs|CJK-Schriftanpassung|Kompakt|Ausgewogen|Luftig|Zeigt verbleibendes 5-Stunden- & Wochenkontingent samt Limit-Hinweisen|' +
      'Übersetzungsart|Maschinelle Übersetzung|OpenAI-kompatibel|Lokales Ollama|Auslöser & Anzeige|Automatisch übersetzen|Bei Klick übersetzen|Original und Übersetzung|Nur Übersetzung|Auch Chat-Titel links übersetzen|Modell & Serveradresse|Verbindung & Zwischenspeicher|Schlüssel gespeichert.|Speichern|Schlüssel entfernen|Verbindung testen|Stilvorgabe|Technische Details wahren|Kompakt|Cache leeren|Lokaler Übersetzungs-Cache geleert|Übersetzungseinstellungen lokal gespeichert|Hintergrunddienst nicht erreichbar – bitte Plugin neu starten',
    ru:
      'Быстрое переключение наборов функций (выбранная или отключённая тема сохраняется)|Свои переводы|Загрузите или отредактируйте JSON-словарь для замены фраз интерфейса (≤256 КБ / 2000 точных / 50 шаблонов)|Импорт JSON|Править JSON|Скрыть редактор|Применить|Экспорт словаря|Экспорт непереведённых|Сначала включите «Собирать непереведённые»|Собирать пропуски|Очистить словари|{"locale":"ru","exact":{"Settings":"Системные настройки"},"patterns":[]}|Импортировано фраз: {exact} и шаблонов: {patterns} ({locale})|Все пользовательские языковые пакеты удалены|Нет пользовательского словаря для экспорта|Словарь ({locale}) сохранён и скопирован в буфер|Шаблон пропусков ({count}) сохранён и скопирован в буфер|' +
      'Переводит интерфейс на 10 языков в реальном времени, не трогая код, команды и текст|Ставит следующие запросы в очередь во время ответа ИИ и отправляет по завершении|Палитра Ctrl/Cmd+Alt+P с /-командами, переменными {{var}} и готовыми шаблонами|Сворачивает длинный код с кнопкой копирования и даёт переходы Alt+↑/↓ между ходами|Порог сворачивания кода|Автоматически сворачивать блоки кода длиннее указанного числа строк|' +
      '⌘ Промпты|Открыть библиотеку промптов (Ctrl/Cmd+Alt+P)|← Назад|Вставить в поле|Режим: добавить к тексту|Режим: заменить черновик|Новый шаблон|Изменить шаблон|Заголовок (обязательно, ≤80 симв.)|Короткое описание (необязательно)|Теги через запятую (напр. review, debug)|Текст промпта (поддерживает {{переменная=значение}})|Сохранить|Править|Удалить|Команда|Шаблон|Свой|' +
      'Библиотека промптов|Открыть библиотеку промптов|Экспорт шаблонов JSON|Проверить и загрузить|{"snippets":[{"title":"Ревью","body":"Проверь {{target}}"}]}|Скопировано шаблонов в JSON: {n}|Загружено шаблонов: {count} (всего {total})|Некорректный JSON шаблонов|{user} своих · {nov} из NOV|' +
      'Автоматически подтверждает безопасное чтение и всегда блокирует опасные команды|15 светлых, тёмных и дизайнерских тем, плотность текста, шрифты и эффекты|Показывает остаток квот на 5 ч и неделю и таймер сброса лимита|Выполняет /compact до переполнения, сохраняя панель восстановления|Сохраняет диалог в файл Markdown с маскированием секретов|' +
      'Компактный список чатов|Уменьшает высоту строк, чтобы уместить больше диалогов|Широкая область чтения|Расширяет колонку переписки для удобного просмотра длинного кода|Свои стили CSS|/* Введите свой CSS (до 8192 симв., внешние ссылки запрещены) */|Применить CSS|Очистить CSS|Безопасный пользовательский CSS применён|' +
      'Свои словари и сбор фраз|Авто (3с)|Черновиков: {n}|Настройка порога, способа запуска и приоритета при /compact|Состояние очереди|Добавляйте новые сообщения во время ответа для автоматической отправки следом|Закладки и архив|Нажмите Ctrl/Cmd+Shift+B для поиска и экспорта отмеченных сообщений|Открыть архив закладок|Хранит черновики 7 дней при обновлении окна и переключении чатов|' +
      'Предупреждает, если ответ ИИ слишком долго не обновляется|Выберите, при каких событиях отправлять уведомление|Звуковой сигнал и озвучка|Воспроизводится локально только в фоновом окне без обращения к сети|Выкл.|Звук|Голос|Звук + голос|Проверка|Тихие часы, напр. 22:00-08:00|Очистить|Свои разрешающие правила (опасные команды всё равно блокируются)|Регулярные выражения (по 1 в строке)|Сохранить правила|Сохранено правил: {n}|Локальные пороги уведомлений|Порог за 5 ч|Недельный порог|' +
      'План заблокирован|Проверка заблокирована|Проверка не пройдена|Память на проверку: {n}|Ожидают: {n}|Блокировок щита: {n}|Нужно подтвердить: {n}|Здоровье {n}|Экспорт|Экспорт этого чата|Скачать очищенную от секретов копию переписки в Markdown.|В очереди: {n}|' +
      'Цитировать|Шаблон|Копировать фрагмент|Цитировать в ввод|Передать в шаблон…|/compact с акцентом на фрагменте|/btw Побочный вопрос|/plan Режим планирования|Открыть библиотеку…|В поле ввода есть черновик — сначала отправьте или очистите его|Копировать путь файла|Вставить @ссылку|Действия восстановления (Сжатие / Передача / Откат)|Откатить файлы до этого хода (agy-NOV)|/compact с фокусом на этот ход|Скопировать сводку передачи досюда|' +
      'Открыть/закрыть боковую панель|Показать шпаргалку клавиш|Открыть библиотеку и палитру|Быстро открыть библиотеку из пустого поля|// (при пустом поле)|Переход к прошлому / следующему ходу|Поиск ходов по структуре чата|Открыть общий архив закладок|Листать недавно отправленные промпты|' +
      'Подтверждает только безопасные действия; опасные и системные команды требуют ручного разрешения|Выберите тёмную, светлую или особую тему — применяется мгновенно|Автопара: {name}|Обсидиан оптика|Тёплый кабинет|Дневной кристалл|Матча-блокнот|Фантом-поп|Чёрно-белый набросок|Пиксельный терминал|Живая аврора|' +
      'Стандартная|Тёмный обсидиан|Тёплый базальт|Полуночные чернила|Норд иней|Чистый OLED|Ночной Токио|Мягкий мокко|Ясный кристалл|Тёплая бумага|Розовый рассвет|Матча-дневник|Алый фантом|Карандашный эскиз|Ретро-терминал|Аврора-стекло|' +
      'Цвет кнопок и выделения|Цвет главных кнопок, ссылок и рамки фокуса (контраст подбирается сам)|Из темы|Кобальт|Ирис|Янтарь|Изумруд|Розовый|Титан моно|Вид карточек, углы и интервалы|Стиль сообщений, скругление углов и межстрочный интервал|Карточки|Скругление|Плотность|' +
      'Чистый натив|Дымчатые грани|Бумага и тушь|Лёгкое стекло|Чёткие|Умеренные|Мягкие|Капсулы|Шрифты и анимация|Шрифты кода и чата, плавный вывод текста, курсор и нижнее свечение|Шрифт кода|Шрифт чата|По умолчанию|Системный гротеск|PingFang/CJK|Noto Sans|Антиква|Эффекты|Нижнее свечение|Стандарт моно|Sarasa SC|Лигатуры|Плавный вывод текста|Плавный курсор|Выкл.|Мягкое|Яркое|Конфликт внешних тем|Настройка CJK-шрифтов|Компактно|Сбалансировано|Просторно|Показывает остаток квот на 5 ч и неделю и уведомляет об ограничениях|' +
      'Способ перевода|Машинный перевод|Совместимый с OpenAI|Локальная Ollama|Когда и как переводить|Автоперевод|По нажатию|Оригинал и перевод|Только перевод|Переводить также названия чатов в списке|Модель и адрес сервиса|Связь и кэш|Ключ сохранён.|Сохранить|Удалить ключ|Проверить связь|Стиль перевода|Сохранять термины|Кратко|Очистить кэш|Локальный кэш переводов очищен|Настройки перевода сохранены локально|Фоновая служба недоступна — перезапустите плагин и попробуйте снова',
    'pt-BR':
      'Alterne conjuntos de ferramentas mantendo o tema escolhido ou desativado|Traduções personalizadas|Importe ou edite dicionários JSON para substituir termos (≤256 KB / 2000 termos / 50 padrões)|Importar JSON|Editar JSON|Fechar editor|Aplicar|Exportar pacote próprio|Exportar faltantes|Ative «Coletar faltantes» primeiro|Coletar faltantes|Limpar pacotes próprios|{"locale":"pt-BR","exact":{"Settings":"Ajustes do sistema"},"patterns":[]}|Importados {exact} termos exatos e {patterns} padrões ({locale})|Todos os pacotes personalizados foram removidos|Nenhum pacote personalizado para exportar|Pacote ({locale}) exportado e copiado|Modelo de frases faltantes ({count}) exportado e copiado|' +
      'Traduz a interface ao vivo em 10 idiomas preservando código, comandos e mensagens|Enfileira novos prompts enquanto a IA responde e envia automaticamente quando livre|Atalho Ctrl/Cmd+Alt+P para comandos /, trechos {{var}} e modelos prontos|Dobra blocos longos de código com barra fixa de cópia e navegação Alt+↑/↓|Limite de linhas para dobrar|Dobra automaticamente blocos de código maiores que esta contagem de linhas|' +
      '⌘ Prompts|Abrir biblioteca de prompts (Ctrl/Cmd+Alt+P)|← Voltar|Inserir no campo|Modo: somar ao rascunho|Modo: substituir rascunho|Novo trecho|Editar trecho|Título (obrigatório, ≤80 car.)|Descrição curta (opcional)|Tags separadas por vírgula|Corpo do prompt (aceita {{variavel=padrão}})|Salvar|Editar|Excluir|Barra /|Modelo|Meu|' +
      'Biblioteca de prompts|Abrir biblioteca de prompts|Exportar trechos JSON|Validar e importar|{"snippets":[{"title":"Revisão","body":"Revise {{target}}"}]}|{n} trecho(s) próprio(s) exportado(s) e copiado(s)|{count} trecho(s) importado(s) ({total} no total)|JSON de trechos inválido|{user} meus · {nov} do NOV|' +
      'Aprova etapas seguras de leitura automaticamente mantendo bloqueio rigoroso para riscos|15 temas escuros, claros ou estilizados, densidade, fontes e animações suaves|Mostra saldo restante de 5h e semanal além de contagem regressiva de limite|Executa /compact automaticamente antes do limite mantendo barra de retomada|Baixa a conversa atual em Markdown com dados sensíveis ocultos|' +
      'Barra lateral compacta|Diminui o espaçamento da lista para caber mais conversas na tela|Leitura ampla|Alarga a coluna do chat reduzindo quebras em código longo e diffs|Estilos CSS próprios|/* Digite CSS próprio (máx. 8192 car., URLs externas bloqueadas) */|Aplicar CSS|Limpar CSS|CSS próprio validado e aplicado|' +
      'Pacotes e coletor de termos|Auto (3s)|{n} rascunhos|Defina limite, modo de disparo e prioridades ao executar /compact|Status da fila|Adicione próximos prompts enquanto a IA responde para envio automático|Favoritos e cofre|Use Ctrl/Cmd+Shift+B para buscar e exportar turnos marcados entre chats|Abrir cofre de favoritos|Protege rascunhos não enviados por 7 dias ao recarregar ou trocar de guia|' +
      'Avisa quando a resposta demora demais sem progresso|Escolha quais eventos disparam notificação|Toque e leitura por voz|Toca localmente apenas com a janela em segundo plano, sem usar rede|Desligado|Toque|Voz local|Toque + voz|Testar|Horário silencioso, ex. 22:00-08:00|Limpar|Regras próprias de permissão (riscos seguem bloqueados)|Regex permitidas (1 por linha)|Salvar regras|{n} regra(s) salva(s)|Alertas locais de uso|Alerta de 5h|Alerta semanal|' +
      'Plano travado|Checagem bloqueada|Checagem falhou|Memórias a rever: {n}|Pendentes: {n}|Bloqueios: {n}|Confirmar: {n}|Saúde {n}|Exportar|Exportar chat atual|Baixa uma cópia Markdown desta conversa sem dados sensíveis.|{n} na fila|' +
      'Citar|Usar modelo|Copiar seleção|Citar no campo|Enviar p/ modelo…|/compact com foco neste trecho|/btw Pergunta paralela|/plan Mudar para planejamento|Abrir biblioteca…|Há rascunho no campo; envie ou limpe antes|Copiar caminho do arquivo|Inserir @referência|Opções do turno (Compactar / Passagem / Reverter)|Reverter arquivos antes deste turno (agy-NOV)|Focar /compact neste turno|Copiar resumo até aqui para novo chat|' +
      'Abrir/fechar painel lateral|Ver tabela de atalhos|Abrir biblioteca e comandos|Abrir rápido a biblioteca com campo vazio|// (com campo vazio)|Ir ao turno anterior / próximo|Buscar turnos no índice do chat|Abrir cofre completo de favoritos|Percorrer prompts enviados recentemente|' +
      'Aprova ações seguras automaticamente e pede confirmação para comandos destrutivos|Escolha tema escuro, claro ou estilizado — aplicação imediata|Par auto: {name}|Óptica obsidiana|Estúdio acolhedor|Cristal diurno|Caderno matcha|Pop fantasma|Esboço a bico de pena|Terminal pixel|Aurora líquida|' +
      'Original|Obsidiana escuro|Basalto quente|Tinta meia-noite|Geada nórdica|OLED puro|Noite em Tóquio|Mocha suave|Dia cristal|Papel quente|Aurora rosada|Diário matcha|Carmesim fantasma|Rabisco a tinta|Terminal retrô|Vidro aurora|' +
      'Cor dos botões e destaque|Cor de botões principais, links e foco (contraste ajustado automaticamente)|Do tema|Cobalto|Íris roxo|Âmbar|Esmeralda|Rosa|Titânio neutro|Cartões, cantos e espaçamento|Visual das mensagens, arredondamento dos cantos e altura de linha|Estilo do cartão|Cantos|Espaçamento|' +
      'Limpo nativo|Facetas escuras|Papel e tinta|Vidro leve|Retos|Equilibrados|Suaves|Pílula|Fontes e movimento|Fontes de código e texto, revelação suave, cursor e brilho na base|Fonte de código|Fonte do chat|Padrão|Sistema sem serifa|PingFang/CJK|Noto Sans|Serifada|Opções de efeito|Brilho inferior|Mono padrão|Sarasa SC|Ligaduras|Exibição suave de texto|Cursor suave|Desligado|Sutil|Intenso|Conflito com temas externos|Ajuste tipográfico CJK|Compacto|Equilibrado|Confortável|Mostra saldo restante de 5h e semanal e avisa ao atingir limites|' +
      'Método de tradução|Tradução automática|Compatível com OpenAI|Ollama local|Quando traduzir e exibir|Traduzir automaticamente|Traduzir ao clicar|Original e tradução|Só tradução|Traduzir também títulos na barra lateral|Modelo e servidor|Conexão e cache|Chave salva.|Salvar|Remover chave|Testar conexão|Estilo de texto|Manter termos técnicos|Conciso|Limpar cache|Cache local de tradução limpo|Ajustes de tradução salvos no dispositivo|Serviço em segundo plano indisponível; reinicie a extensão e tente de novo',
  };
  const SETTINGS_STRINGS = Object.fromEntries(Object.entries(SETTINGS_COPY).map(([lang, copy]) => [
    lang, Object.freeze({
      ...(SAG_UI_PACKS[lang] || SAG_UI_PACKS.en),
      ...(SAG_UI_EXTRA_COPY[lang]
        ? Object.fromEntries(SAG_UI_EXTRA_COPY[lang].split('|').map((value, i) => [SAG_UI_EXTRA_KEYS[i], value]))
        : {}),
      ...(RNAV_COPY[lang] ? Object.fromEntries(RNAV_COPY[lang].split('|').map((value, i) => [RNAV_KEYS[i], value])) : {}),
      ...(PL_UI_COPY[lang] ? Object.fromEntries(PL_UI_COPY[lang].split('|').map((value, i) => [PL_UI_KEYS[i], value])) : {}),
      ...Object.fromEntries(copy.split('|').map((value, i) => [SETTINGS_KEYS[i], value]).filter(([k, v]) => k && v)),
      ...Object.fromEntries(SETTINGS_ACTIONS[lang].split('|').map((value, i) => [ACTION_KEYS[i], value])),
      ...Object.fromEntries(INTERACTION_COPY[lang].split('|').map((value, i) => [INTERACTION_KEYS[i], value])),
      ...Object.fromEntries((UX_COPY[lang] || UX_COPY.en).split('|').map((value, i) => [UX_KEYS[i], value])),
      ...Object.fromEntries((D3_UX_COPY[lang] || D3_UX_COPY.en).split('|').map((value, i) => [D3_UX_KEYS[i], value])),
    }),
  ]));

  function getSagStrings(lang) {
    const norm = normalizeLang(lang);
    return SETTINGS_STRINGS[norm === 'yue' ? 'zh-TW' : norm] || SETTINGS_STRINGS.en;
  }

  function normalizeLang(raw) {
    const s = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
    if (/^yue\b|^zh-(?:hk|mo)/.test(s)) return 'yue';
    if (/^zh-(?:tw|hant)/.test(s)) return 'zh-TW';
    if (/^zh/.test(s)) return 'zh-CN';
    if (/^(?:ja|jp)/.test(s)) return 'ja';
    if (/^(?:ko|kr)/.test(s)) return 'ko';
    if (/^es/.test(s)) return 'es';
    if (/^fr/.test(s)) return 'fr';
    if (/^de/.test(s)) return 'de';
    if (/^en/.test(s)) return 'en';
    if (/^ru\b/.test(s)) return 'ru';
    if (/^pt\b/.test(s)) return 'pt-BR';
    return 'zh-CN';
  }

  function detectLang(doc, win) {
    const html = doc?.documentElement;
    const raw =
      html?.getAttribute?.('data-ag-sag-lang') ||
      html?.getAttribute?.('data-ag-cs-lang') ||
      html?.getAttribute?.('lang') ||
      win?.navigator?.language ||
      'zh-CN';
    return normalizeLang(raw);
  }

  const PACKS_EXTRA = {
    ru: "agy-Sag|Контекст {pct}%|Контекст превышен: {pct}%|Контекст {pct}%|Контекст {pct}% · автосжатие через {sec} с|Нет нового вывода уже {min} мин {sec} с|Сжать|Вставить /compact|Экспорт MD|↓ .md|Скачать обезличенный Markdown (.md)|Отмена|Скрыть|Настройки сжатия|Отправлено: {cmd}|Команда {cmd} вставлена в поле ввода|Сводка Markdown скопирована ({turns} ходов)|Файл сохранён: {file} ({turns} ходов)|Нет ходов для экспорта|В поле есть черновик; автовставка пропущена|Дождитесь завершения ответа перед сжатием|Настройки agy-Sag|Автосжатие|Выкл.|При достижении|Подтвердить|Только вставка|Тихий режим|Авто (3с)|Сохранять при сжатии|По умолчанию|Код и ошибки|★ Закладки|Своё|Например: сохранить изменённые файлы и ограничения|сохранить изменённые файлы, нерешённые ошибки, ключевые команды и задачи|сохранить отмеченные решения и ограничения: |сохранить ключевые решения, ограничения и незавершённые задачи|Контроль зависания|Выкл.|Не прерывает генерацию и не затирает черновик; сбрасывается после сжатия.|Сжатие завершено · локально сохранено якорей: {n}|Вставить продолжение|Копировать якоря|Скрыть|[Якоря после сжатия] Продолжите работу с учётом сохранённых решений и ограничений:|Якоря вставлены в поле ввода; проверьте и нажмите Enter|Подсказка продолжения скопирована|Экспорт диалога Antigravity|Время экспорта|Контекст|ID чата|Ход {n}|Пользователь|Ассистент|★ В закладках|Добавить ход в закладки|Убрать из закладок|Только закладки|Показать закладки в этом чате|Закладки чата ({n})|Нажмите ☆ у сообщения, чтобы сохранить важный ход|Ход {n}|Копировать закладки|Экспорт закладок|Весь архив|Экспорт ★ ({n})|Архив закладок по всем чатам|Поиск по заголовкам, вопросам и ответам…|Локальных закладок пока нет|Подходящих закладок не найдено|Чатов: {sessions} · закладок: {items}|Копировать весь MD|Скачать .md|Очистить чат|Закрыть|Обезличенный архив скопирован ({sessions} чатов)|Архив сохранён: {file}|Архив закладок Antigravity|Все|Активные|Ожидают|Сессия Antigravity ждёт вашего подтверждения|Сессия Antigravity завершена|Похоже, ответ Antigravity завис|Модули|Хранилище черновиков|Закладки ходов|Радар чатов|Контроль зависания|Фоновые уведомления|Выкл.|Только ожидание|Ожидание и готово|· прошло {min} мин {sec} с|Напомнить через 5 мин|Повторно проверить через 5 минут (удобно для долгих сборок и тестов)|Предупреждение отложено на {min} мин|Передача в новый чат|Скопировать обезличенную сводку для нового чата|Скопирована сводка передачи ({n} якорей)|[Передача сессии] Продолжите прошлую сессию Antigravity по этим фактам:|Цель чата|Ключевые решения и закладки|Последний статус|Подтвердите контекст и продолжайте с последнего шага без повторения сделанного.|Найден черновик ({chars} симв.): «{preview}»|Восстановить|Удалить|agy-Sag|agy-Sag · статус и быстрые настройки|Контекст|Закладки|Автосжатие срабатывает при простое; /clear запускает новый чат 0% с краткой сводкой|Тихий режим: сжимает без окон; Подтвердить: показывает строку над вводом|Включайте и отключайте каждый помощник независимо|Сохраняет черновики на 7 дней при обновлении страницы и переключении чатов|Добавляет звёздочку у сообщений для быстрых переходов и поиска (Ctrl/Cmd+Shift+B)|Тихо напоминает, если ответ долго не поступает (по умолчанию 3 мин), с напоминанием через 5 мин|Фильтр Активные/Ожидающие в списке чатов и фоновые уведомления|Начать новый чат 0% в этом проекте с краткой сводкой (или введите /clear)|Быстрые действия|Очистить|Чистый перезапуск|Автосжатие|[Чистый перезапуск] Новый чат только с кратким текстом (без старых фото и логов):|Цель|Ключевой контекст|Следующий шаг|Все настройки →|Без ответа {time}|Очередь {n}|Автоподтв.|Тест|agy-NOV подключён",
    'pt-BR': "agy-Sag|Contexto em {pct}%|Contexto excedeu {pct}%|Contexto em {pct}%|Contexto {pct}% · compactando em {sec}s|Sem nova saída há {min}m {sec}s|Compactar|Inserir /compact|Exportar MD|↓ .md|Baixar resumo Markdown sem dados sensíveis (.md)|Cancelar|Dispensar|Ajustes do Compact Guard|Enviado {cmd}|{cmd} inserido no campo|Resumo Markdown copiado ({turns} turnos)|Resumo baixado: {file} ({turns} turnos)|Nenhum turno encontrado para exportar|Há um rascunho no campo; autopreenchimento ignorado|Aguarde o fim da resposta antes de compactar|Ajustes agy-Sag|Compactação automática|Desligado|Ao atingir|Barra de confirmação|Só inserir|Automático silencioso|Auto (3s)|Priorizar ao compactar|Padrão|Código e erros|★ Favoritos|Personalizado|Ex.: preservar arquivos alterados e restrições|preservar arquivos alterados, erros abertos, comandos e pendências|preservar estas decisões e restrições favoritas: |preservar decisões arquiteturais, restrições e tarefas restantes|Monitor de travamento|Desligado|Nunca interrompe respostas em curso nem apaga rascunhos; reinicia após compactar.|Compactação concluída · {n} âncoras preservadas localmente|Inserir retomada|Copiar âncoras|Dispensar|[Âncoras pós-compactação] Continue a partir destas decisões e restrições:|Âncoras inseridas no campo; revise e pressione Enter|Prompt de retomada copiado|Resumo da sessão Antigravity|Exportado em|Uso de contexto|ID da conversa|Turno {n}|Usuário|Assistente|★ Favorito|Marcar turno para acesso rápido|Remover favorito|Mostrar só turnos favoritos|Ver e ir para os turnos favoritos desta conversa|Favoritos da sessão ({n})|Clique em ☆ ao lado de qualquer pergunta para marcar turnos|Turno {n}|Copiar favoritos|Exportar favoritos|Todo o cofre|Exportar ★ ({n})|Cofre de favoritos entre conversas|Buscar títulos, perguntas ou respostas…|Nenhum favorito salvo localmente|Nenhum favorito corresponde à busca|{sessions} sessões · {items} favoritos|Copiar MD combinado|Baixar .md|Limpar sessão|Fechar|Cofre copiado sem dados sensíveis ({sessions} sessões)|Cofre baixado: {file}|Cofre de favoritos Antigravity|Todas|Ativas|Aguardando|Sessão do Antigravity aguarda sua aprovação|Sessão do Antigravity concluída|A resposta do Antigravity parece travada|Módulos|Cofre de rascunhos|Favoritos de turnos|Radar de sessões|Travamento e consumo|Alertas em segundo plano|Desligado|Só aguardando|Aguardando e concluídas|· decorrido {min}m {sec}s|Lembrar em 5 min|Verificar novamente em 5 minutos (útil em compilações ou testes longos)|Alerta de travamento adiado por {min}m|Resumo p/ novo chat|Copiar resumo seguro para colar em uma nova conversa|Resumo de passagem copiado ({n} âncoras)|[Passagem de sessão] Continue a sessão anterior do Antigravity com estes fatos:|Objetivo da sessão|Decisões e favoritos principais|Último progresso|Confirme o contexto e continue do último passo sem repetir trabalho já feito.|Rascunho recuperado ({chars} caracteres): \"{preview}\"|Restaurar|Descartar|agy-Sag|agy-Sag · Status e ajustes rápidos|Contexto|Favoritos|Compacta automaticamente quando livre; digite /clear para reiniciar em 0% com resumo|Automático silencioso: sem pop-up; Confirmar: mostra barra discreta|Ative ou desative cada recurso de forma independente|Salva rascunhos não enviados por 7 dias ao recarregar ou trocar de aba|Adiciona estrela nas mensagens para pular rápido e buscar via Ctrl/Cmd+Shift+B|Avisa com discrição se não houver resposta (padrão 3 min), com lembrete em 5 min|Adiciona filtros Ativas/Aguardando na lista lateral e alertas em segundo plano|Iniciar conversa limpa em 0% no mesmo projeto com resumo em texto (ou digite /clear)|Ferramentas rápidas|Limpar|Reinício limpo|Compactação auto|[Continuação limpa] Nova conversa apenas com texto mínimo (sem imagens nem logs):|Objetivo|Contexto principal|Próximo passo|Ajustes completos →|Sem saída {time}|Fila {n}|Auto-OK|Teste|agy-NOV conectado",
  };
  const STRINGS_EXTRA_KEYS = (
    'toastNoBookmarksExport toastClipboardFailed draftHistoryStatus draftHistoryExitBtn ' +
    'draftDiscardedUndoMsg draftUndoBtn draftTruncatedHint draftDeleteErr vaultClearSessionWithCount'
  ).split(' ');
  const STRINGS_EXTRA_COPY = {
    en: 'No bookmarked turns in this chat yet|Clipboard or download unavailable — check permissions and try again|History {n}/{total} · secrets redacted · Esc to return|Return draft|Saved draft removed|Undo| (clipped to 16k chars)|Storage error — action not saved|Remove {n} bookmarks',
    'zh-CN': '当前还没有已收藏轮次可导出|剪贴板写入或导出失败，请检查权限后重试|发送历史 {n}/{total} · 敏感信息已脱敏 · Esc 返回原草稿|返回原草稿|已删除本地保存的草稿|撤销删除|（超长已截断至 16000 字）|操作失败：本地存储不可用|移除 {n} 条收藏',
    'zh-TW': '目前還沒有已收藏輪次可匯出|剪貼簿寫入或匯出失敗，請檢查權限後重試|傳送歷史 {n}/{total} · 敏感資訊已脫敏 · Esc 返回原草稿|返回原草稿|已刪除本機儲存的草稿|復原刪除|（超長已截斷至 16000 字）|操作失敗：本機儲存不可用|移除 {n} 條收藏',
    yue: '而家仲未有已收藏輪次可以匯出|剪貼簿寫入或匯出失敗，請檢查權限後再試|傳送歷史 {n}/{total} · 敏感資料已脫敏 · Esc 返去原草稿|返去原草稿|已刪除本地儲存嘅草稿|復原刪除|（超長已截斷至 16000 字）|操作失敗：本地儲存不可用|移除 {n} 條收藏',
    ja: 'この会話にはまだブックマークがありません|クリップボードまたは保存に失敗しました|送信履歴 {n}/{total} · 機密情報は保護済み · Esc で下書きに戻る|下書きに戻る|保存された下書きを削除しました|元に戻す|（16,000文字に制限）|保存エラー：ストレージを利用できません|{n} 件の栞を削除',
    ko: '아직 이 대화에 북마크한 턴이 없습니다|클립보드 복사 또는 파일 저장에 실패했습니다|전송 기록 {n}/{total} · 민감 정보 보호됨 · Esc로 원초안 복귀|원초안 복귀|저장된 초안을 삭제했습니다|실행 취소|（16,000자로 제한됨）|저장 실패: 로컬 저장소를 사용할 수 없습니다|북마크 {n}개 삭제',
    es: 'Aún no hay turnos marcados en este chat|No se pudo copiar ni descargar; revisa los permisos|Historial {n}/{total} · secretos ocultos · Esc para volver|Volver al borrador|Borrador guardado eliminado|Deshacer| (limitado a 16 000 caracteres)|Error de almacenamiento|Quitar {n} marcadores',
    fr: 'Aucun tour favori pour le moment dans ce chat|Presse-papiers ou export indisponible|Historique {n}/{total} · secrets masqués · Échap pour revenir|Revenir au brouillon|Brouillon enregistré supprimé|Annuler| (limité à 16 000 car.)|Erreur de stockage local|Retirer {n} favoris',
    de: 'Noch keine markierten Züge in diesem Chat|Zwischenablage oder Download fehlgeschlagen|Verlauf {n}/{total} · Geheimnisse entfernt · Esc für Entwurf|Zum Entwurf|Gespeicherten Entwurf entfernt|Rückgängig| (auf 16.000 Zeichen gekürzt)|Speicherfehler|{n} Lesezeichen entfernen',
    ru: 'В этом чате пока нет закладок|Буфер обмена или экспорт недоступны|История {n}/{total} · секреты скрыты · Esc для возврата|Вернуть черновик|Сохранённый черновик удалён|Отменить| (сокращено до 16 000 симв.)|Ошибка локального хранилища|Удалить закладки ({n})',
    'pt-BR': 'Ainda não há turnos favoritos neste chat|Área de transferência ou download indisponível|Histórico {n}/{total} · dados protegidos · Esc p/ voltar|Voltar ao rascunho|Rascunho salvo removido|Desfazer| (limitado a 16.000 car.)|Erro no armazenamento local|Remover {n} favoritos',
  };
  let packExtraCache = null;
  const packResultCache = new Map();
  function getStrings(lang) {
    const norm = normalizeLang(lang);
    if (packResultCache.has(norm)) return packResultCache.get(norm);
    let base = PACKS[norm];
    if (!base && (norm === 'ru' || norm === 'pt-BR')) {
      if (!packExtraCache) {
        const keys = Object.keys(PACKS.en);
        packExtraCache = {};
        for (const l of ['ru', 'pt-BR']) {
          const vals = String(PACKS_EXTRA[l] || '').split('|');
          packExtraCache[l] = {
            ...PACKS.en,
            ...Object.fromEntries(keys.map((k, i) => [k, vals[i] || PACKS.en[k]])),
          };
        }
      }
      base = packExtraCache[norm];
    }
    if (!base) base = PACKS.en;
    const extraRaw = STRINGS_EXTRA_COPY[norm] || STRINGS_EXTRA_COPY.en;
    const extraVals = extraRaw.split('|');
    const merged = Object.freeze({
      ...base,
      ...Object.fromEntries(STRINGS_EXTRA_KEYS.map((k, i) => [k, extraVals[i] || ''])),
    });
    packResultCache.set(norm, merged);
    return merged;
  }

  function formatTemplate(tpl, vars) {
    return String(tpl || '').replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) =>
      vars && Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : ''
    );
  }

  return { PACKS, PACKS_EXTRA, SAG_UI_PACKS, SAG_UI_EXTRA_COPY, STATUS_COPY, STATUS_EXTRA_COPY, SETTINGS_COPY, SETTINGS_ACTIONS, INTERACTION_COPY, QUEUE_COPY, RNAV_COPY, PL_UI_COPY, UX_COPY, D3_UX_COPY, STRINGS_EXTRA_COPY, getQueueStrings, normalizeLang, detectLang, getStrings, getSagStrings, getStatusStrings, formatTemplate };
});
