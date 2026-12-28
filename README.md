# Paul's Blog

使用 [Astro](https://astro.build/) 建立的靜態部落格網站，內容來源為 [Think Space](https://paul.thinkspace.page)：build 時用只讀的 API token（環境變數 / GitHub secret `THINK_TOKEN`）讀頂層資料夾「部落格」和它下一層的子資料夾（`src/lib/think-api.mjs`，markdown 由 `src/lib/think-markdown.mjs` 畫成 HTML）。子資料夾名稱就是分類、`部落格/碎碎念` 是碎碎念、`部落格/讀書筆記` 不放上部落格；沒有 `publishedOn` 的文章是草稿不發。文章裡的圖片和影片都在 build 時下載成部落格自己的檔案。

測試：`npm test`。

## 網站

https://paul-learning.dev

## 技術棧

- **框架**: Astro (靜態網站生成)
- **內容來源**: Think Space（`src/lib/think-api.mjs`、`src/lib/think.ts`）
- **樣式**: 月門水墨：粉牆、墨色、紅日，每頁頂上一片水墨山水（`src/components/Landscape.astro`，手機也顯示）
  - 山水左邊、文章欄外的遠山腳下有一間半掩在煙雨裡的水岸小書齋，只露出屋頂和左邊一片竹林（遠一點的竹子淡一些，一路長到書齋左半邊後面），小碼頭和小舟從霧下淡淡露出（夜裡燈光透出霧）。版面左邊太窄的螢幕和手機不畫它
  - 竹林跟著台中當下的風搖：風速決定往哪邊彎、彎多少、晃多快，陣風越大擺動越忽大忽小（`src/lib/bamboo.mjs`、`src/layouts/bambooSway.js`；風速跟天氣同一個 Open-Meteo 請求）。查不到時吹微風；看不到書齋、分頁在背景時動畫停下；「減少動態」時只靜靜斜著。網址加 `?wind=55`（或 `?wind=55,85,90`：風速、陣風、風從幾度吹來）可以試別的風
  - 首頁就是「所有文章」；舊的 `/archive/` 轉到首頁
  - 文章列表依年份分段，年份用中文數字直書在左邊（二〇二六，下面一枚紅印「年」），捲動時停在畫面上；分類篩選是一排方角籤條，選中的那張加兩個紅色拐子角
  - 文章列表每篇標題前有一張圓窗封面（像月門）：文章開頭（任何文字之前）的那張首圖，build 時縮成小 WebP，平常淡成水墨色、指到才恢復顏色；開頭沒有圖的文章和碎碎念用一塊淡墨暈染加小紅印代替（`leadImage` 在 `src/lib/think-markdown.mjs`，`coverOf` 在 `src/lib/think.ts`）。手機上日期和分類移到標題上面
  - 山水跟著台中的天氣變：晴、多雲、霧、雨、雷雨、夜晚（`src/layouts/weather.js`，向 Open-Meteo 查，免金鑰；結果在瀏覽器存半小時）。查天氣時訪客的 IP 會被 Open-Meteo 看到
  - 刊頭只有站名（回首頁）和 RSS，沒有分頁。文章右側和首頁列表右側有一張個人資訊卡（大頭貼、名字、一句簡介、兩項經歷），整張點了進「關於我」；窄螢幕放不下右欄時，文章標題下、首頁篩選列上改成一條作者列，文章最後再放一張完整的卡（`src/components/ProfileCard.astro`）
  - 「關於我」用推進山水轉場（`src/layouts/deskFx.js`）：任何連到關於我的連結都會觸發，從關於我離開時鏡頭拉回
- **SEO**: 每頁的 title、description、canonical、Open Graph 在 `src/components/SiteHead.astro`；結構化資料（JSON-LD：WebSite、Person、BlogPosting、CollectionPage、ProfilePage、BreadcrumbList）在 `src/lib/structuredData.ts`；sitemap 每頁帶 `<lastmod>`（文章最後修改時間，列表頁取裡面最新的一篇，`src/lib/lastmod.mjs`）
- **部署**: GitHub Pages
  - 部署成功後，`.github/workflows/medium.yml` 把新文章送到 Medium（`scripts/publish-medium.mjs`，Medium 用的 HTML 在 `scripts/medium-html.mjs`）：
    `medium-published.json` 沒列到的文章就是新的，送出後 workflow 把清單 commit 回 master，重 build 不會重發。第一次執行只把現有文章記進清單、不發。
    只發文章（碎碎念、讀書筆記不發），預設發成草稿（repo variable `MEDIUM_PUBLISH_STATUS` 可改成 `public` 或 `unlisted`），canonical URL 指回部落格，分類當 tag，一次最多 3 篇。
    需要 secret `MEDIUM_TOKEN`（Medium 的 Integration token）。手動跑 workflow 勾 `dry_run`，或本機 `node scripts/publish-medium.mjs --dry-run`，只列出會發什麼
  - `public/sw.js` 是退役用的 Service Worker：之前 3D 書房留下的快取會被它清掉並自行解除註冊，過幾個月可以刪掉

## 專案結構

```
src/
├── components/       # SiteHead、Landscape（水墨山水）、ArchiveView、Body（文章內文）、ProfileCard（通往關於我的個人資訊卡）
├── layouts/          # DeskLayout：每頁共用（粉牆、山水、刊頭：站名、RSS）
│   ├── deskFx.js     # 頁與頁之間的機關：關於我的推進山水
│   └── weather.js    # 查台中現在的天氣，決定山水上的雲、霧、雨或月亮
├── lib/              # 工具函式（Think Space、資料處理、圖片等）
│   └── profile.ts    # 他是誰：寫的書、鐵人賽、演講、聯絡方式（關於我頁）
├── pages/            # 頁面路由
│   ├── index.astro          # 首頁：所有文章
│   ├── about.astro          # 關於我：書、鐵人賽、演講、哪裡找得到他
│   ├── notes/[id].astro     # 一則碎碎念
│   ├── rss.xml.ts           # RSS feed（文章與碎碎念，附摘要）
│   └── [category]/
│       ├── index.astro      # 分類文章列表
│       └── [slug].astro     # 文章內頁
└── styles/           # broadsheet.css (設計系統)、desk.css (共用，月門水墨的色調)、
                      # 各頁樣式 (prose / archive / heat)
scripts/
└── check-blog-nav.mjs    # 建置後檢查每一頁：站名、亮著的分頁、/archive/ 轉到首頁
```

## 開發

### 環境變數

在根目錄建立 `.env` 檔案，設定 `THINK_TOKEN`（Think Space 的只讀 API token）。

### 指令

```bash
npm install          # 安裝依賴
npm run dev          # 啟動開發伺服器
npm run build        # 建置靜態網站
npm run preview      # 預覽建置結果
npm run check:nav    # 建置後檢查每頁的標題與分頁（先 npm run build）
```
