/* =========================================================
 * 歌單設定（要加歌、換分類、調順序都只改這個檔案）
 * =========================================================
 * 四個分類：
 *   opening   開場音樂
 *   prebattle 戰鬥前音樂
 *   battle    戰鬥音樂
 *   ending    散場音樂
 *
 * 每首歌一行，排在越上面的越先播（「順序」模式）。
 *   title   歌名（顯示用）
 *   artist  演出者／說明（可省略）
 *   file    音檔位置，放在 music 資料夾裡
 *   files   很長的曲子切成好幾段時用這個，會無縫接著播，畫面上算一首
 *   lengths 每一段的秒數（跟 files 一起用）
 *   start   從第幾秒開始播（跳過開頭空白或 MV 音效，可省略）
 *   end     播到第幾秒就接下一首（跳過結尾空白，可省略）
 *   lufs    這首歌的響度，用來把每首歌音量拉平（可省略）
 *   peak    峰值 dB，避免破音（可省略）
 *   resume  true＝停下後，下次從停的地方繼續（10 分鐘以上的曲子預設就會這樣）
 *
 * start／end／lufs／peak／lengths 是量好的數值，自己加歌時可以只填 title、artist、file。
 * 同一首歌也可以同時放進好幾個分類。
 * ========================================================= */

window.MUSIC_LIBRARY = {

  // 開場音樂
  opening: [
    { title: "GODS", artist: "NewJeans（英雄聯盟 Worlds 2023 主題曲）", file: "music/gods-newjeans.mp3", start: 2.25, end: 234.0, lufs: -7.3, peak: 1.5 },
    { title: "Die For You", artist: "Grabbitz（VALORANT Champions 2021）", file: "music/die-for-you.mp3", start: 0.65, end: 213.0, lufs: -7.5, peak: 1.4 },
    { title: "超大氣開場音樂", artist: "han Jone", file: "music/hanjone-opening.mp3", start: 1.4, end: 125.5, lufs: -11.0, peak: 0.2 },
    { title: "Believer", artist: "Imagine Dragons", file: "music/believer.mp3", start: 0, end: 212.2, lufs: -8.7, peak: 0.7 },
    { title: "Go Again", artist: "King CAAN ft. ELYSA", file: "music/go-again.mp3", start: 0, end: 178.75, lufs: -8.5, peak: 0.9 },
  ],

  // 戰鬥前音樂
  prebattle: [
    {
      title: "11月28日", artist: "約 1 小時長曲",
      files: ["music/prebattle-1128-1.mp3", "music/prebattle-1128-2.mp3", "music/prebattle-1128-3.mp3", "music/prebattle-1128-4.mp3"],
      lengths: [970.867, 910.550, 868.389, 894.276],
      lufs: -14.0, peak: -0.9, resume: true,
    },
  ],

  // 戰鬥音樂（預設用「智能隨機」：每局隨機湊滿 7 分鐘）
  // 第 1 批（2026-11-28）20 首
  battle: [
    { title: "Action Chain Challenge", artist: "SEGA", file: "music/battle/action-chain-challenge.mp3", start: 0.59, end: 276.06, lufs: -9.1, peak: 0.2 },
    { title: "Akaza vs Giyu & Tanjiro", artist: "D.Meletis（鬼滅之刃 無限城篇 cover）", file: "music/battle/akaza-vs-giyu-tanjiro.mp3", start: 0, end: 173.71, lufs: -11.0, peak: 0.3 },
    { title: "Bakugo vs Shigaraki", artist: "Hurakion（我的英雄學院 cover）", file: "music/battle/bakugo-vs-shigaraki.mp3", start: 0.51, end: 281.62, lufs: -8.9, peak: 0.6 },
    { title: "Battle for Farbanti", artist: "PROJECT ACES（Ace Combat 7）", file: "music/battle/battle-for-farbanti.mp3", start: 0.63, end: 256.76, lufs: -8.7, peak: 0.5 },
    { title: "Battle on the Big Bridge", artist: "GaMetal（Final Fantasy V Remix）", file: "music/battle/battle-on-the-big-bridge.mp3", start: 0, end: 246.0, lufs: -10.6, peak: 0.6 },
    { title: "Battle Theme", artist: "異度神劍 2", file: "music/battle/xenoblade2-battle-theme.mp3", start: 0.41, end: 278.62, lufs: -15.4, peak: -5.0 },
    { title: "Battle! Legendary Trainer Red（Remix）", artist: "Zame（寶可夢 心金／魂銀）", file: "music/battle/legendary-trainer-red.mp3", start: 0, end: 151.54, lufs: -5.4, peak: 0.7 },
    { title: "Battle! Ogerpon", artist: "寶可夢 朱／紫 碧之假面", file: "music/battle/battle-ogerpon.mp3", start: 0, end: 163.79, lufs: -9.2, peak: 0.8 },
    { title: "Battleforces", artist: "Fox Sailor", file: "music/battle/battleforces.mp3", start: 0.46, end: 263.3, lufs: -16.0, peak: -1.6 },
    { title: "BGM", artist: "EigHt（歌名待補）", file: "music/battle/eight-bgm.mp3", start: 0.56, end: 205.09, lufs: -8.1, peak: 0.5 },
    { title: "Eyes of Glory", artist: "Angel Lover", file: "music/battle/eyes-of-glory.mp3", start: 0, end: 149.79, lufs: -16.5, peak: -0.7 },
    { title: "Fairy Tail Main Theme", artist: "魔導少年 BGM", file: "music/battle/fairy-tail-main-theme.mp3", start: 0.78, end: 149.27, lufs: -7.0, peak: 0.9 },
    { title: "Frostwave", artist: "Vincent Moretto（Ace Combat 8 cover）", file: "music/battle/frostwave.mp3", start: 0, end: 276.17, lufs: -7.8, peak: 1.0 },
    { title: "Hortus Regis Alti", artist: "Lucas Ricciotti（Ace Combat 8 改編）", file: "music/battle/hortus-regis-alti.mp3", start: 0, end: 117.42, lufs: -9.1, peak: 0.4 },
    { title: "Hostile Planet", artist: "An Ancient Legend Long Forgotten", file: "music/battle/hostile-planet.mp3", start: 0, end: 162.19, lufs: -11.2, peak: 0.3 },
    { title: "Night of Nights（Orchestral Rock）", artist: "東方 Project cover／Ateam", file: "music/battle/night-of-nights.mp3", start: 1.49, end: 238.56, lufs: -16.2, peak: -5.0 },
    { title: "Odyssey", artist: "Sinyells", file: "music/battle/odyssey-sinyells.mp3", start: 0, end: 139.81, lufs: -6.5, peak: 1.2 },
    { title: "Quick March", artist: "第五人格 監管者 BGM", file: "music/battle/idv-quick-march.mp3", start: 0, end: 90.15, lufs: -16.2, peak: -2.4 },
    { title: "The Avengers", artist: "Alan Silvestri", file: "music/battle/the-avengers.mp3", start: 0, end: 120.79, lufs: -14.4, peak: -4.4 },
    { title: "You Say Run", artist: "我的英雄學院 BGM", file: "music/battle/you-say-run.mp3", start: 0.48, end: 224.03, lufs: -7.4, peak: 0.6 },
  ],

  // 散場音樂
  ending: [
    { title: "Undefined", artist: "PerVade", file: "music/pervade-undefined.mp3", start: 0.3, end: 128.1, lufs: -9.6, peak: 0.7 },
  ],

};
