/**
 * Christmas Gifts for you — 統一客製化設定檔
 * ============================================================
 * 所有畫面上顯示的文字、稱呼、卡片、兌換券與信件內容都在這裡。
 * 未來要送給對方時，只需要修改這個檔案中的文案即可完稿，不需動到程式邏輯。
 */

const GAME_CONFIG = {
  // 基本設定
  recipientName: "洪姸瑾",
  introTitle: "聖誕節限定驚喜",
  introSubtitle: "左右滑動接住星星與禮物，集滿 100 分解鎖為你準備的東西",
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
    content: "抱歉，這盒被我吃掉了。不要打我～哼"
  },

  // 禮物 2（專屬兌換券）
  gift2: {
    badge: "第 2 份驚喜",
    title: "兌換券",
    voucherName: "金莎巧克力兌換券",
    voucherDesc: "想吃甜的時候都能找我兌換，保證親手奉上。前提是我要在嘉義啦",
    voucherFooter: "截圖傳給我即可生效",
    voucherCode: "XMAS-2026-SPECIAL",
    voucherRecipientPrefix: "專屬持有人："
  },

  // 最後一份心意（第三段保留給你親自填寫）
  finalLetter: {
    envelopeLabel: "給 洪姸瑾 的聖誕信",
    greeting: "Dear 洪姸瑾：",
    paragraphs: [
      "聖誕節快樂！趁著這個節日讓我來對妳說一些話。從一開學的時候，我就很想認識妳了，只是當時比較沒勇氣，一直不敢主動。很慶幸後來有很多契機，讓我們有機會聊起來，而且一聊就聊了這麼久，謝謝妳願意一直跟我聊。",
      "我們開始聊起來，剛好是在期中考我壓力最大的時候。妳可能不知道，妳的出現，讓我在那段緊繃的日子裡少了點負面情緒，也輕鬆不少。我也很謝謝妳總在我難過或不開心的時候接住我、拉我一把，也常常告訴我我很棒。因為妳的鼓勵，我真的變得更有自信，也更有動力面對生活。",
      "而我也覺得你真的是一個很棒，很值得被好好對待的一個人，妳為我付出了很多，像是請我吃蛋糕、陪我聊天、一起散步，每一件小事我都記在心裡。認識妳之後，我的生活變得更有趣，也多了一個重心，能遇見妳真的讓我覺得很幸運。",
      "最後，祝妳聖誕節快樂。希望未來的我們都能好好的，一起進步、一起往書卷獎努力，願我們讓彼此變得更好，也陪彼此面對接下來各種大大小小的事情。"
    ],
    signature: "From 廖晉晨",
    actionButtonText: "收下這份聖誕心意",
    afterClickMessage: "記得帶著剛剛那張金莎兌換券來找我喔！"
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
    gift1TapHint: "點擊拆開這份神祕禮盒",
    gift1FlipBackHint: "等一下，下一份才是真的",
    gift2TapHint: "點開完整兌換券（方便截圖）",
    voucherModalHint: "可直接截圖保存這張專屬兌換券",
    voucherSealText: "專屬生效",
    voucherCloseText: "收起兌換券",
    reopenVoucherText: "重看兌換券",
    finalBadge: "最後一份心意",
    envelopeHint: "點擊信封拆開閱讀",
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
    gift2RevealDelayMs: 3200,
    // 按完「收下這份聖誕心意」後，延遲多久自動關掉信件彈窗（單位：毫秒）
    acceptCloseDelayMs: 1200
  }
};

window.GAME_CONFIG = GAME_CONFIG;
