/**
 * 聖誕節 30 秒滑動接禮物互動網頁 — 統一客製化設定檔
 * ============================================================
 * 所有畫面上顯示的文字、稱呼、卡片、兌換券與信件內容都在這裡。
 * 未來要送給對方時，只需要修改這個檔案中的文案即可完稿，不需動到程式邏輯。
 */

const GAME_CONFIG = {
  // 基本設定
  recipientName: "[對方的名字或暱稱]",
  introTitle: "聖誕節限定驚喜",
  introSubtitle: "左右滑動接住星星與禮物，集滿 100 分解鎖給你準備的東西",
  startButtonText: "開始收集驚喜",

  // 遊戲視覺與專屬道具樣式（使用內建向量繪製，無 Emoji）
  // playerStyle 可選："sleigh"（雪橇） | "giftbag"（聖誕袋）
  // specialItemStyle 可選："cocoa"（熱可可杯） | "heart"（暖金愛心） | "star"（冬夜北極星）
  playerStyle: "sleigh",
  specialItemStyle: "cocoa",
  specialItemFloatText: "發現你的最愛！+15",

  // 遊戲中達標提示（不中斷遊戲的上方漂浮文字）
  milestone30Toast: "解鎖第 1 份小禮物！開始下雪囉",
  milestone65Toast: "聖誕樹全部點亮了！進入星光加倍時刻",

  // 禮物 1（小小惡作劇：打開發現是空的，接著呈現第 2、3 份真禮物）
  gift1: {
    badge: "第 1 份驚喜",
    title: "神祕聖誕禮盒",
    backTitle: "空的。",
    content: "抱歉，這盒被我吃掉了。沒關係，剩下那兩份我沒動過。"
  },

  // 禮物 2（專屬兌換券佔位）
  gift2: {
    badge: "第 2 份驚喜",
    title: "兌換券",
    voucherName: "【例：熱可可外送券 / 下次見面請客券】",
    voucherDesc: "【例：不限時間地點，隨時想喝或想見面都能使用】",
    voucherFooter: "截圖傳給我即可生效",
    voucherCode: "XMAS-2026-SPECIAL",
    voucherRecipientPrefix: "專屬持有人："
  },

  // 終極大獎（你的主信件佔位）
  finalLetter: {
    envelopeLabel: "給 [對方的名字] 的聖誕信",
    greeting: "Dear [對方的名字]：",
    paragraphs: [
      "【第一段：這裡放輕鬆的開場，例如最近變冷了、想到聖誕節就想做個小東西給你。】",
      "【第二段：這裡放你最想跟他說的話，寫一點這陣子相處開心的地方，或對他的在意。】",
      "【第三段：這裡放溫暖的收尾，或輕輕約定接下來的相處。】"
    ],
    signature: "From [你的名字]",
    actionButtonText: "收下這份聖誕心意",
    afterClickMessage: "【按鈕點完後跳出的小彩蛋字，例如：記得帶著你的兌換券來找我喔！】"
  },

  // 介面輔助文案（可依個人語氣微調，不改也完全適用）
  ui: {
    pageTitle: "聖誕節限定驚喜",
    introHint: "單指左右滑動（電腦可用滑鼠或方向鍵）",
    scoreUnit: "分",
    milestone100Toast: "集滿 100 分！所有聖誕驚喜都解鎖囉",
    starlightBanner: "星光加倍時刻",
    rewardTitle: "聖誕驚喜全部解鎖",
    rewardSubtitle: "依序打開每一份準備給你的禮物",
    giftTab1: "第 1 份",
    giftTab2: "第 2 份",
    giftTab3: "聖誕信",
    gift1TapHint: "點擊拆開這份神祕禮盒",
    gift1FlipBackHint: "等一下，下一份才是真的",
    gift2TapHint: "點開完整兌換券（方便截圖）",
    voucherModalHint: "可直接截圖保存這張專屬兌換券",
    voucherSealText: "專屬生效",
    voucherCloseText: "收起兌換券",
    finalBadge: "壓軸大獎",
    envelopeHint: "點擊信封拆開閱讀",
    skipTypewriterText: "點擊顯示全部",
    replayButtonText: "再玩一次",
    soundOnAria: "開啟音效",
    soundOffAria: "靜音"
  },

  // 遊戲節奏與互動時間設定
  gameplay: {
    targetScore: 100,
    milestone1Score: 30,
    milestone2Score: 65,
    starScore: 5,
    giftScore: 10,
    specialScore: 15,
    // 打開第 1 份（空盒）後，延遲多久浮現第 2 份禮物（單位：毫秒）
    gift2RevealDelayMs: 2200,
    // 按完「收下這份聖誕心意」後，延遲多久自動關掉信件彈窗（單位：毫秒）
    acceptCloseDelayMs: 1200
  }
};

window.GAME_CONFIG = GAME_CONFIG;
