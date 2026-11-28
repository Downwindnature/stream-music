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
  // 已收：第 1 批（2026-11-28）20 首、第 2 批（2026-11-28）20 首、第 3 批（2026-11-28）20 首、第 4 批（2026-11-28）20 首、第 5 批（2026-11-28）19 首（另 1 首與第 1 批的 You Say Run 重複，未加入），共 99 首（依歌名排序）
  battle: [
    { title: "Action Chain Challenge", artist: "SEGA", file: "music/battle/action-chain-challenge.mp3", start: 0.59, end: 276.06, lufs: -9.1, peak: 0.2 },
    { title: "Akaza vs Giyu & Tanjiro", artist: "D.Meletis（鬼滅之刃 無限城篇 cover）", file: "music/battle/akaza-vs-giyu-tanjiro.mp3", start: 0, end: 173.71, lufs: -11, peak: 0.3 },
    { title: "Akaza vs Rengoku Theme（EPIC VERSION）", artist: "Samuel Kim（鬼滅之刃 無限列車篇 cover）", file: "music/battle/akaza-vs-rengoku.mp3", start: 0.38, end: 226.24, lufs: -7.8, peak: 0.5 },
    { title: "Archangel", artist: "Two Steps From Hell", file: "music/battle/archangel.mp3", start: 0, end: 154.47, lufs: -6.5, peak: 1 },
    { title: "Bakugo vs Shigaraki", artist: "Hurakion（我的英雄學院 cover）", file: "music/battle/bakugo-vs-shigaraki.mp3", start: 0.51, end: 281.62, lufs: -8.9, peak: 0.6 },
    { title: "Battle Against A True Hero", artist: "Undertale OST", file: "music/battle/battle-against-a-true-hero.mp3", start: 1.04, end: 174.34, lufs: -10.9, peak: 0.2 },
    { title: "Battle Beat", artist: "真・女神轉生 惡魔倖存者", file: "music/battle/devil-survivor-battle-beat.mp3", start: 0.4, end: 106.18, lufs: -7, peak: 0.3 },
    { title: "Battle for Farbanti", artist: "PROJECT ACES（Ace Combat 7）", file: "music/battle/battle-for-farbanti.mp3", start: 0.63, end: 256.76, lufs: -8.7, peak: 0.5 },
    { title: "Battle on the Big Bridge", artist: "GaMetal（Final Fantasy V Remix）", file: "music/battle/battle-on-the-big-bridge.mp3", start: 0, end: 246, lufs: -10.6, peak: 0.6 },
    { title: "Battle Theme", artist: "異度神劍 2", file: "music/battle/xenoblade2-battle-theme.mp3", start: 0.41, end: 278.62, lufs: -15.4, peak: -5 },
    { title: "Battle Theme（TGS）", artist: "星海遊俠 5 Integrity and Faithlessness", file: "music/battle/star-ocean-5-battle.mp3", start: 1.01, end: 205, lufs: -9.9, peak: 0.2 },
    { title: "Battle! Legendary Trainer Red（Remix）", artist: "Zame（寶可夢 心金／魂銀）", file: "music/battle/legendary-trainer-red.mp3", start: 0, end: 151.54, lufs: -5.4, peak: 0.7 },
    { title: "Battle! Ogerpon", artist: "寶可夢 朱／紫 碧之假面", file: "music/battle/battle-ogerpon.mp3", start: 0, end: 163.79, lufs: -9.2, peak: 0.8 },
    { title: "Battleforces", artist: "Fox Sailor", file: "music/battle/battleforces.mp3", start: 0.46, end: 263.3, lufs: -16, peak: -1.6 },
    { title: "BGM", artist: "EigHt（歌名待補）", file: "music/battle/eight-bgm.mp3", start: 0.56, end: 205.09, lufs: -8.1, peak: 0.5 },
    { title: "Black & White", artist: "Arc System Works", file: "music/battle/black-and-white.mp3", start: 0.37, end: 273.99, lufs: -8.5, peak: 0.6 },
    { title: "Chase of Shadow", artist: "伊蘇 I & II Chronicles", file: "music/battle/chase-of-shadow.mp3", start: 0.51, end: 120.02, lufs: -13.6, peak: -3.1 },
    { title: "Confidence in the domination", artist: "umorenaide（BGM41）", file: "music/battle/confidence-in-the-domination.mp3", start: 1.14, end: 148.42, lufs: -13.7, peak: -3.0 },
    { title: "Cybernetic", artist: "Tak_mfk", file: "music/battle/cybernetic.mp3", start: 0, end: 159.28, lufs: -9.2, peak: 0.7 },
    { title: "Daiakuji OST", artist: "Kai（曲名待補）", file: "music/battle/daiakuji-ost.mp3", start: 0.67, end: 138.27, lufs: -13, peak: -0.2 },
    { title: "Daughter Of The Flame", artist: "HDSounDI", file: "music/battle/daughter-of-the-flame.mp3", start: 0, end: 132.7, lufs: -8.3, peak: 0.8 },
    { title: "Decisive Battle II", artist: "歧路旅人 OST", file: "music/battle/decisive-battle-2.mp3", start: 0.44, end: 201.94, lufs: -8.8, peak: 0.3 },
    { title: "Devil May Sly（Azel Battle）", artist: "God Hand OST", file: "music/battle/god-hand-azel-battle.mp3", start: 0, end: 203.15, lufs: -7.6, peak: 0.9 },
    { title: "Erza vs Erza Theme", artist: "魔導少年 OST", file: "music/battle/erza-vs-erza.mp3", start: 0.79, end: 136.85, lufs: -7.6, peak: 0.8 },
    { title: "Express Funk", artist: "Release", file: "music/battle/express-funk.mp3", start: 0, end: 116.85, lufs: -3.4, peak: 0.9 },
    { title: "Eyes of Glory", artist: "Angel Lover", file: "music/battle/eyes-of-glory.mp3", start: 0, end: 149.79, lufs: -16.5, peak: -0.7 },
    { title: "Fade To Black（B13a）", artist: "Hurakion（BLEACH cover）", file: "music/battle/fade-to-black-b13a.mp3", start: 0.32, end: 161.51, lufs: -8.2, peak: 0.3 },
    { title: "Fairy Tail Main Theme", artist: "魔導少年 BGM", file: "music/battle/fairy-tail-main-theme.mp3", start: 0.78, end: 149.27, lufs: -7, peak: 0.9 },
    { title: "fight", artist: "梶浦由記", file: "music/battle/fight-yuki-kajiura.mp3", start: 0.36, end: 122.49, lufs: -12.6, peak: 0.2 },
    { title: "Fight（Choir Rap Beat）", artist: "BeatBrothers", file: "music/battle/fight-beatbrothers.mp3", start: 0, end: 183.07, lufs: -11.3, peak: 0.7 },
    { title: "Fireworks", artist: "炎炎消防隊 OST", file: "music/battle/fire-force-fireworks.mp3", start: 0.32, end: 169.07, lufs: -10.4, peak: 0.2 },
    { title: "Flight of the Silverbird", artist: "Two Steps From Hell", file: "music/battle/flight-of-the-silverbird.mp3", start: 0, end: 200.13, lufs: -7.2, peak: 0.8 },
    { title: "For the Win", artist: "Two Steps From Hell", file: "music/battle/for-the-win.mp3", start: 0, end: 135.3, lufs: -8.3, peak: 0.5 },
    { title: "Fortuna Redux", artist: "Fractal Dreamers", file: "music/battle/fortuna-redux.mp3", start: 0, end: 250.51, lufs: -6.8, peak: 0.9 },
    { title: "Freedom", artist: "Supreme Devices", file: "music/battle/freedom-supreme-devices.mp3", start: 0.7, end: 243.91, lufs: -10.3, peak: 0.7 },
    { title: "Frieren VS Frieren", artist: "Evan Call（葬送的芙莉蓮 第 25 集 BGM cover）", file: "music/battle/frieren-vs-frieren.mp3", start: 1.51, end: 141.18, lufs: -15.9, peak: -1.1 },
    { title: "Frostwave", artist: "Vincent Moretto（Ace Combat 8 cover）", file: "music/battle/frostwave.mp3", start: 0, end: 276.17, lufs: -7.8, peak: 1 },
    { title: "Furnace of War", artist: "宵星傳奇 OST", file: "music/battle/furnace-of-war.mp3", start: 0.7, end: 166.95, lufs: -9.1, peak: 0.5 },
    { title: "Gathers Under Night...", artist: "RAITO（UNDER NIGHT IN-BIRTH）", file: "music/battle/gathers-under-night.mp3", start: 0, end: 94.35, lufs: -8.5, peak: 0.4 },
    { title: "Gaur Plain", artist: "異度神劍 OST", file: "music/battle/gaur-plain.mp3", start: 0.37, end: 254.99, lufs: -11.1, peak: 0.2 },
    { title: "GTA VI Theme（80s Metal Version）", artist: "Rocco Pezzin", file: "music/battle/gta-vi-theme-metal.mp3", start: 0, end: 68.39, lufs: -11, peak: -0.1 },
    { title: "Heartless", artist: "switch.", file: "music/battle/heartless-switch.mp3", start: 0.25, end: 139.41, lufs: -9.7, peak: 0.5 },
    { title: "Hortus Regis Alti", artist: "Lucas Ricciotti（Ace Combat 8 改編）", file: "music/battle/hortus-regis-alti.mp3", start: 0, end: 117.42, lufs: -9.1, peak: 0.4 },
    { title: "Hostile Planet", artist: "An Ancient Legend Long Forgotten", file: "music/battle/hostile-planet.mp3", start: 0, end: 162.19, lufs: -11.2, peak: 0.3 },
    { title: "Il vento d'oro（Giorno's Theme）", artist: "JoJo 的奇妙冒險 黃金之風", file: "music/battle/il-vento-doro.mp3", start: 0.47, end: 291.28, lufs: -5.7, peak: 0.7 },
    { title: "Infinite Strength", artist: "Maria Rubel", file: "music/battle/infinite-strength.mp3", start: 0, end: 146.24, lufs: -11.7, peak: 0.4 },
    { title: "Infinity Chasers", artist: "Fractal Dreamers", file: "music/battle/infinity-chasers.mp3", start: 0, end: 216.85, lufs: -4.9, peak: 1.7 },
    { title: "It's Our Attack", artist: "MrEpicOSTs", file: "music/battle/its-our-attack.mp3", start: 0, end: 145.73, lufs: -6.6, peak: 0.3 },
    { title: "Katakuri Theme（Styzmask Remix）", artist: "Styzmask（航海王）", file: "music/battle/katakuri-theme.mp3", start: 0.96, end: 152.32, lufs: -8.5, peak: 0.8 },
    { title: "King Dedede's Theme（Eurobeat Remix）", artist: "Dominic Ninmark（星之卡比 超級豪華版）", file: "music/battle/king-dedede-eurobeat.mp3", start: 0, end: 296.39, lufs: -8.5, peak: 0.4 },
    { title: "Kurogane", artist: "魔導少年 OST", file: "music/battle/kurogane.mp3", start: 1.02, end: 137.97, lufs: -8.2, peak: 0.7 },
    { title: "L'Impeto Oscuro", artist: "王國之心 3D Dream Drop Distance OST", file: "music/battle/limpeto-oscuro.mp3", start: 0.73, end: 294.34, lufs: -9.7, peak: 0.4 },
    { title: "Let It Go", artist: "Sybrid Music", file: "music/battle/let-it-go-sybrid.mp3", start: 0.94, end: 197.68, lufs: -5.8, peak: 0.5 },
    { title: "Martial Arts（Bang）", artist: "一拳超人 第二季 OST", file: "music/battle/one-punch-man-martial-arts.mp3", start: 0.72, end: 133.67, lufs: -8.8, peak: 0.4 },
    { title: "Master Of Shadows", artist: "HDSounDI", file: "music/battle/master-of-shadows.mp3", start: 0, end: 140.79, lufs: -9.6, peak: 0.7 },
    { title: "Megalovania（Epic Rock Cover）", artist: "Friedrich Habetler（Undertale cover）", file: "music/battle/megalovania-rock.mp3", start: 0, end: 173.73, lufs: -5.8, peak: 0.6 },
    { title: "Most Wanted", artist: "Bob Bradley & Steve Dymond", file: "music/battle/most-wanted.mp3", start: 0, end: 196.51, lufs: -10.2, peak: 0.3 },
    { title: "Muzan vs Hashira（Entrance to Infinity Castle）", artist: "Diego Mitre（鬼滅之刃 cover）", file: "music/battle/muzan-vs-hashira.mp3", start: 0.95, end: 303.47, lufs: -9.2, peak: 0.5 },
    { title: "Night of Nights（Orchestral Rock）", artist: "東方 Project cover／Ateam", file: "music/battle/night-of-nights.mp3", start: 1.49, end: 238.56, lufs: -16.2, peak: -5 },
    { title: "Odyssey", artist: "Sinyells", file: "music/battle/odyssey-sinyells.mp3", start: 0, end: 139.81, lufs: -6.5, peak: 1.2 },
    { title: "One Against the World × Crimson Awakening", artist: "Yohei Kuriko × MrEpicOSTs", file: "music/battle/one-against-the-world.mp3", start: 0.3, end: 282.44, lufs: -9.6, peak: 0.7 },
    { title: "One Last Fight", artist: "HDSounDI", file: "music/battle/one-last-fight.mp3", start: 0.69, end: 229.66, lufs: -9.9, peak: 0.6 },
    { title: "Onwards", artist: "7th Dimension", file: "music/battle/onwards-7th-dimension.mp3", start: 0.37, end: 239.12, lufs: -7.4, peak: 0.4 },
    { title: "Owari no Seraph Battle Theme", artist: "終結的熾天使 OST", file: "music/battle/owari-no-seraph-battle.mp3", start: 0.91, end: 184.32, lufs: -11.3, peak: 0.6 },
    { title: "Peaceful Romancer ~ It's Better To Burn Out Than To Fade Away", artist: "Demetori（東方 Project）", file: "music/battle/peaceful-romancer.mp3", start: 0.47, end: 553.74, lufs: -8, peak: 0.5 },
    { title: "Power Of Will", artist: "HDSounDI", file: "music/battle/power-of-will.mp3", start: 0.64, end: 112.48, lufs: -11.3, peak: 0.1 },
    { title: "Quick March", artist: "第五人格 監管者 BGM", file: "music/battle/idv-quick-march.mp3", start: 0, end: 90.15, lufs: -16.2, peak: -2.4 },
    { title: "Quintuple（No Vocal Version）", artist: "OST Edits", file: "music/battle/quintuple.mp3", start: 0.69, end: 162.3, lufs: -10, peak: 0.2 },
    { title: "Radioactive", artist: "Imagine Dragons", file: "music/battle/radioactive.mp3", start: 0.26, end: 185.83, lufs: -5.5, peak: 0.7 },
    { title: "Rage Awakened", artist: "王國之心 HD 2.5 ReMIX OST", file: "music/battle/rage-awakened.mp3", start: 0, end: 185.21, lufs: -10.9, peak: -0.1 },
    { title: "Rise of the Saturn", artist: "Titan Slayer", file: "music/battle/rise-of-the-saturn.mp3", start: 1.94, end: 168.05, lufs: -7.1, peak: 0.7 },
    { title: "RPG Final Battle", artist: "UltimaEpica", file: "music/battle/rpg-final-battle.mp3", start: 1.06, end: 124.04, lufs: -5.9, peak: 1 },
    { title: "Sanemi & Obanai Theme", artist: "Axel Avix（鬼滅之刃 柱訓練篇 第 1 集）", file: "music/battle/sanemi-obanai-theme.mp3", start: 0.27, end: 246.59, lufs: -10.5, peak: 0.3 },
    { title: "Seasow Battle", artist: "末廣健一郎", file: "music/battle/seasow-battle.mp3", start: 0, end: 116.1, lufs: -9.5, peak: 0.2 },
    { title: "Sky Legion", artist: "7th Dimension", file: "music/battle/sky-legion.mp3", start: 0.33, end: 181.05, lufs: -6.4, peak: 0.5 },
    { title: "Solace", artist: "Release", file: "music/battle/solace-release.mp3", start: 0, end: 139.12, lufs: -14.7, peak: 0 },
    { title: "Stand Your Ground", artist: "下村陽子", file: "music/battle/stand-your-ground.mp3", start: 0.75, end: 207.16, lufs: -8.2, peak: 0.7 },
    { title: "Star Sky & Path of Hate（HardQoo Mix）", artist: "Two Steps From Hell", file: "music/battle/star-sky-path-of-hate.mp3", start: 0.42, end: 328.15, lufs: -7.6, peak: 0.4 },
    { title: "Strategy", artist: "Ryoshi", file: "music/battle/ryoshi-strategy.mp3", start: 1.41, end: 120.38, lufs: -9.6, peak: 0.3 },
    { title: "The Avengers", artist: "Alan Silvestri", file: "music/battle/the-avengers.mp3", start: 0, end: 120.79, lufs: -14.4, peak: -4.4 },
    { title: "The theme of MEGALOBOX", artist: "mabanua（MEGALOBOX）", file: "music/battle/megalobox-theme.mp3", start: 0.8, end: 125.13, lufs: -7.3, peak: 0.8 },
    { title: "Theme of ONE PUNCH MAN（Seigi Shikkou）", artist: "一拳超人 OST", file: "music/battle/one-punch-man-theme.mp3", start: 0.75, end: 104.6, lufs: -7.8, peak: 0.5 },
    { title: "Time to Fight!", artist: "異度神劍 OST", file: "music/battle/time-to-fight.mp3", start: 0.41, end: 157.79, lufs: -9.3, peak: 0.1 },
    { title: "Titan", artist: "Starlyte", file: "music/battle/starlyte-titan.mp3", start: 0.92, end: 216.16, lufs: -6, peak: 1.2 },
    { title: "Titanium", artist: "Titan Slayer", file: "music/battle/titanium-titan-slayer.mp3", start: 1.47, end: 187.07, lufs: -8.4, peak: 2.3 },
    { title: "Together As One", artist: "James Paget", file: "music/battle/together-as-one.mp3", start: 0.26, end: 198.03, lufs: -12.0, peak: 0.2 },
    { title: "Unbroken", artist: "Supreme Devices", file: "music/battle/unbroken.mp3", start: 0.44, end: 286.83, lufs: -11.3, peak: 0.7 },
    { title: "Veiled in Black", artist: "下村陽子", file: "music/battle/veiled-in-black.mp3", start: 0.69, end: 199.16, lufs: -8.7, peak: 0.4 },
    { title: "Victory", artist: "Two Steps From Hell", file: "music/battle/victory-tsfh.mp3", start: 0.52, end: 318.04, lufs: -6.1, peak: 0.7 },
    { title: "You Say Run", artist: "林友樹（我的英雄學院 OST）", file: "music/battle/you-say-run.mp3", start: 0.48, end: 224.03, lufs: -7.4, peak: 0.6 },
    { title: "You Will Know Our Names", artist: "異度神劍 OST", file: "music/battle/you-will-know-our-names.mp3", start: 0.35, end: 138.94, lufs: -7.3, peak: 0.5 },
    { title: "Zantou kari", artist: "TheOSTManHub", file: "music/battle/zantou-kari.mp3", start: 0.41, end: 133.34, lufs: -7.8, peak: 0.4 },
    { title: "待補歌名 1", artist: "Various Artists", file: "music/battle/pending-1-various-artists.mp3", start: 0.41, end: 95.12, lufs: -8.9, peak: 0.6 },
    { title: "待補歌名 2", artist: "西木康智", file: "music/battle/pending-2-nishiki.mp3", start: 0.39, end: 180.89, lufs: -8.0, peak: 0.3 },
    { title: "待補歌名 3", artist: "西木康智", file: "music/battle/pending-3-nishiki.mp3", start: 0.4, end: 264.69, lufs: -9.8, peak: 0.3 },
    { title: "待補歌名 4", artist: "DOVA-SYNDROME（OpenTracks）", file: "music/battle/pending-4-dova.mp3", start: 1.06, end: 90.13, lufs: -8.8, peak: 1.1 },
    { title: "待補歌名 5", artist: "西木康智", file: "music/battle/pending-5-nishiki.mp3", start: 0.41, end: 231.69, lufs: -10.9, peak: -0.5 },
    { title: "待補歌名 6", artist: "黃昏邊境 Twilight Frontier", file: "music/battle/pending-6-twilight-frontier.mp3", start: 1.0, end: 102.93, lufs: -9.3, peak: 0.7 },
    { title: "待補歌名 7", artist: "ATLUS Sound Team", file: "music/battle/pending-7-atlus.mp3", start: 0.42, end: 176.82, lufs: -11.6, peak: 0.6 },
  ],

  // 散場音樂
  ending: [
    { title: "Undefined", artist: "PerVade", file: "music/pervade-undefined.mp3", start: 0.3, end: 128.1, lufs: -9.6, peak: 0.7 },
  ],

};
