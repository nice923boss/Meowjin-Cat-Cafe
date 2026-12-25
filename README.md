# 喵魔人咖啡館 Meowjin Cat Café

用 three.js 純程式碼做的 3D 貓咪咖啡廳。店面、家具、貓樹、十隻貓的身體與毛皮、材質、光影全部由程式產生，沒有任何模型檔或貼圖檔。電腦與手機都能玩。

線上版：https://nice923boss.github.io/Meowjin-Cat-Cafe/

![店面](public/cover.jpg)

## 怎麼玩

| | 電腦 | 手機 |
|---|---|---|
| 走動 | W A S D，或點地板走過去 | 左下角按住拖曳，或點地板 |
| 轉頭 | 拖曳畫面 | 轉動手機（iPhone 進門時要按「允許」），或拖曳畫面 |
| 摸貓 | 點貓，按住滑鼠慢慢滑 | 點貓，手指按住慢慢滑 |
| 拉近 | 拍照時用滾輪 | 拍照時用雙指 |

按下「加入我 LINE@」後，十隻貓全部開放互動：摸摸、逗貓棒、小魚乾、呼喚、抱到腿上、拍照。網頁不會檢查是否真的加入，也不會送出任何個人資料；好感與設定只存在瀏覽器裡。

## 十隻貓

奶泡（布偶貓）、焦糖（金漸層英國短毛貓）、摩卡（緬因貓）、舒芙蕾（波斯貓）、拿鐵（暹羅貓）、可頌（孟加拉貓）、布蕾（斯芬克斯貓）、伯爵（俄羅斯藍貓）、肉桂（阿比西尼亞貓）、喵魔人（孟買貓）。每隻的個性、喜歡被摸的地方、不能碰的地方都不同。

## 開發

```
npm install
npm run dev      # http://localhost:5391
npm run build    # 輸出到 dist/
```

- `src/cat/`：貓的雕塑（SDF 轉網格）、骨架、姿勢、毛皮、行為
- `src/world/`：店面、家具、烘焙光、導航
- `src/play/`：走動、摸貓、逗貓棒、零食、拍照、好感
- `src/ui/`、`src/core/`：介面、輸入、聲音、畫質調節
- `tools/fonts.py`：改過介面文字後重跑，重新產生只含用到字的字型（需要 fonttools、brotli）
- `tools/check-nav.mjs`、`tools/play.mjs`：導航檢查與瀏覽器實測
- `tools/check-play.mjs`、`tools/check-tap.mjs`：用 `tools/play.mjs` 執行，檢查貓咪行為不會出錯、看得見的貓都點得到
- `cats.html`、`world.html`、`lab.html`：開發用檢視頁，不會打包進正式版

畫質會依裝置自動調整。網址加 `?low` 可強制低畫質。

## 素材

- 3D 引擎：[three.js](https://threejs.org/)（MIT）
- 字型：粉圓 Huninn、WDXL Lubrifont TC（SIL Open Font License 1.1），已裁成只含用到的字
- 音樂與音效：取自 SoundVault 素材庫，僅供本作品使用，請勿另外取用或轉散布

製作者：黃政文
