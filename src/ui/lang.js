// The city speaks Cantonese and English at once. For a browser that asks for Japanese (or ?lang=ja) the Chinese half of
// every label and all the sentences are Japanese; street signs, places and the radio's English stay what they are.
const asked = new URLSearchParams(location.search).get('lang');
export const JA = /^ja/i.test(asked || navigator.language);
if (JA) document.documentElement.lang = 'ja';

const WORDS = {
  出發: '出発', 賽道: 'コース', 設定: '設定', 操作: '操作', 鳴謝: 'クレジット', 源碼: 'ソース', 其他世界: 'ほかの世界', 選單: 'メニュー',
  暫停: '一時停止', 繼續: '続ける', 重新開始: 'やり直す', 結束賽道: 'コースをやめる', 返回街道: '通りに戻る', 返回: '戻る', 影相: '写真',
  畫質: '画質', 雨量: '雨', 主音量: '音量', 音樂: '音楽', 視野: '視野', 介面: '画面表示', 鏡頭晃動: '画面の揺れ',
  地圖: '地図', 關閉: '閉じる', 你: '自分', 賽道起點: 'コースの出発点', 晶片: 'シャード', 天頂: '天頂', 導航點: '目的地',
  再來: 'もう一度', 下戰書: '友だちに挑戦', 回敬: 'やり返す', 已複製: 'コピーしました', 對手: '相手', 新紀錄: '新記録', 完成: '完走',
  街市衝刺: '市場ダッシュ', 航道: '空の車線', 登頂: '登頂', 俯衝: '急降下', 空中: '空中', 地面: '地上', 雲層: '雲',
  油門: 'アクセル', 轉向: 'ハンドル', 駕駛: '運転', 上升: '上昇', 升降: '上下', 加速: 'ブースト', 鏡頭: '視点', '油門 · 剎車': 'アクセル・ブレーキ', '上升 · 下降': '上昇・下降',
  '油門 · 轉向': 'アクセル・ハンドル', '升降 · 加速': '上下・ブースト', 城市就緒後自動開始: '街の準備ができしだい始まります', 馬上輪到你駕駛: 'まもなく運転を代わります',
  此地: 'この場所', 再影: 'もう一枚', 分享: '共有', 儲存: '保存', 開始: '開始', 此刻: '今ここで', 影: '撮', 雨夜: '雨の夜', 'PRESS ENTER': 'ENTER で出発', 已到達: '到着',
  電台開: 'ラジオ オン', 電台關: 'ラジオ オフ', 全城點亮: '街じゅうに灯がともった',
  載入城市: '街を読み込み中', 生成城市: '街を建てています', 交通與天氣: '車と天気', 編譯著色器: '描画の準備中', 點火: '点火',
  '拖動取景 DRAG TO FRAME · 雙指縮放 PINCH TO ZOOM': 'ドラッグで構図 · 二本指で拡大', '拖動取景 DRAG TO FRAME · 滾輪遠近 WHEEL TO ZOOM': 'ドラッグで構図 · ホイールで遠近',
  // the controls: one line in two languages becomes one line in one
  '油門 / 剎車 Thrust / brake': 'アクセル／ブレーキ', '轉向 Steer': 'ハンドル', '上升 Climb': '上昇', '下降 Descend': '下降', '上升 / 下降 Climb / descend': '上昇／下降',
  '加速 Boost': 'ブースト', '漂移 Drift': 'ドリフト', '鏡頭 Camera': '視点の切り替え', '地圖 Map': '地図', '影相 Photo': '写真', '重置 Reset to street': '通りに戻る',
  '響號 Horn': 'クラクション', '電台 Radio on/off': 'ラジオ', '選單 Menu': 'メニュー', '手掣 Gamepad': 'ゲームパッド',
  'SHIFT + turn at speed': 'SHIFT ＋ 速いまま曲がる', 'RT/LT · L-stick · R-stick lift · RB boost': 'RT/LT · 左スティック · 右で上下 · RB',
  '搖桿 stick ↕': 'スティック ↕', '搖桿 stick ↔': 'スティック ↔', 'BOOST + 急轉 turn': 'BOOST ＋ 急ハンドル',
  'CLICK TO SET A WAYPOINT · DRAG TO PAN · WHEEL TO ZOOM': 'クリックで目的地 · ドラッグで移動 · ホイールで拡大',
  // the runs
  'Street level through the Temple night market. Keep it on the tarmac, keep left.': '廟街の夜市を地上すれすれで駆け抜ける。浮き上がらず、左側通行で。',
  'North on the 168 m lane, across at 236 m, south past the Zenith. Mind the traffic.': '168 m の車線を北へ、236 m で横切り、天頂の脇を南へ。ほかの車に注意。',
  'Spiral up the Zenith, through the cloud deck, and land on the pad at 1,418 m.': '天頂タワーのまわりを昇り、雲を抜けて、高さ 1,418 m の発着場へ。',
  'Off the pad, corkscrew down through the storm, then flat out to the harbour.': '発着場から嵐の中をらせんに落ち、最後は港まで全速力。',
  // the radio's second line
  '九號，航道已開放。靠左，亮燈。': '9号機、車線への進入を許可する。左側を、灯をつけて。', '雲底五二零米，請依儀表飛行。': '雲底は 520 メートル。計器で飛べ。',
  '在雲上面？幸運兒。': '今夜は雲の上？ うらやましい。', '著陸確認，一四一八米。': '着陸を確認、1,418 メートル。見事だ。', '九號，時速超過四百，請減速。': '9号機、時速 400 を超えている。車線の近くでは落とせ。',
  '九龍今晚全夜有雨。': '九龍は一晩じゅう雨。夜半すぎから強まります。', '全城晶片已集齊。': '街じゅうのシャードがそろった。見えてるよ。',
  '廟街好塞，小心小巴。': '夜市は大渋滞。廟街のミニバスに気をつけて。', '街角大牌檔仲開緊。': '角の屋台はまだやってる。当然だね。', '大廈之間有下沉氣流。': 'ビルの谷間は下降気流に注意。',
  '金鐘航道全線暢通。': '金鐘の車線はすべて順調。', '屋邨四十層，層層有燈。': '丘の団地は四十階。どの窓もまだ明るい。', '舊九龍，招牌多，電線多。': '古い九龍。屋根は低く、看板と電線だらけ。', '碼頭吊機，燈火通明。': '埠頭のクレーン。灯はついて、人はいない。',
};
export const say = (s) => (JA && WORDS[s]) || s;
