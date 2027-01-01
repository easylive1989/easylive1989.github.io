import type { SiteConfig } from './config';

/**
 * Who Paul is, beyond what site.config.yaml says: the book he wrote, his iThome Ironman runs, his talks and where to find
 * him. The about page (pages/about.astro) reads it, and so does the card that leads there (components/ProfileCard.astro).
 */

/** What he does, in one line: the card beside an article says it under his name (the about page has the whole bio). */
export const TAGLINE = '十多年全端開發，近幾年專注 Flutter、自動化測試，和把 AI 帶進團隊的日常開發。';

/** Where the two iThome Ironman series live outside this site. */
export const ITHOME_SERIES: Record<string, string> = {
  '30 天輕鬆學會 Flutter 測試': 'https://ithelp.ithome.com.tw/users/20129825/ironman/5974',
  'Flutter 開發設計雜談': 'https://ithelp.ithome.com.tw/users/20129825/ironman/4992',
};

/** The book he wrote. `front` holds the lines on its cover besides the title and author. */
export const MY_BOOK = {
  title: '不可不知的 Flutter App 自動化測試實戰攻略',
  author: '吳政樺（Paul）',
  blurb: '由 2023 iThome 鐵人賽佳作改寫成書，從基礎到進階一次到位。',
  url: 'https://www.tenlong.com.tw/products/9786264140010?list_name=srh',
  /** A photo of the book from the publisher's shop, 360 × 504, under public/. Only the about page shows it. */
  cover: 'assets/my-book-cover.jpg',
  front: {
    sub: '從設計到測試、維持產品品質的高效實踐',
    head: '打造自動化測試策略，完美交付高品質 App！',
    foot: ['開發者必學自動化測試技術', '開發不只是做出功能，更要確保未來正常運作'] as [string, string],
    seal: ['2023', '佳作'] as [string, string],
  },
};

/**
 * Think Space, the reading and thinking workspace he built (with Claude) to replace Readwise + Heptabase, where this
 * blog's posts are written too. Words from his post 「Think Space 開發紀錄」; `post` is that post on this blog.
 */
export const THINK_SPACE = {
  name: 'Think Space',
  motto: ['閱讀', '思考', '寫作'] as [string, string, string],
  blurb: '在 Readwise、Heptabase、Obsidian 之間換來換去之後，請 Claude 幫我做的一站式工具：讀進來、整理好、再寫出去。這個部落格的文章也都是在這裡寫的。',
  steps: [
    ['讀', 'RSS 訂閱、網頁截取、Podcast 逐字稿'],
    ['想', '白板、心智圖、系統循環圖，加上 AI 幫忙問答與搜尋'],
    ['寫', '草擬部落格文章，用白板和同事分享'],
  ] as [string, string][],
  url: 'https://thinkspace.page/',
  github: 'https://github.com/easylive1989/think-space',
  note: '不用登入就能試玩；原始碼在 GitHub 公開，想要一份自己的，歡迎跟我索取邀請。',
  /** Pictures of it, taken from its page thinkspace.page, under public/ */
  shots: {
    hero: 'assets/think-space/hero.webp',
    read: 'assets/think-space/read.webp',
    board: 'assets/think-space/board.webp',
    ai: 'assets/think-space/ai.webp',
  },
  /** what the three pictures show, for the three-picture layout */
  panels: [
    ['read', '讀', '讀到好句子，點一下畫線留住'],
    ['board', '想', '一個主題一塊白板，卡片到處都能引用'],
    ['ai', '理', '讓 AI 讀你的白板，幫你分類整理'],
  ] as ['read' | 'board' | 'ai', string, string][],
  post: '4b3ce25e/b4f7e828-8416-46f5-ad36-551cbdb07908/',
};

/**
 * Lorescape 讀景, his travel journal app: record a place with one tap and a photo, sort it out at home, and listen to
 * an AI guide to the sight in front of you. Words from its own page, lorescape.app/zh (the lorescape repo's landing/).
 * The pictures are its screens from that page (the temple photo in them: Outlookxp, CC BY-SA 4.0, Wikimedia Commons).
 */
export const LORESCAPE = {
  name: 'Lorescape 讀景',
  kind: '旅遊紀錄 App',
  blurb: '下一次出門，從這裡開始記。到一個地方，按一下、拍照，就記好了；照片和心得，回家再慢慢整理，整趟旅程自動排成時間軸。',
  steps: [
    ['記', '到一個地方按一下「記下這裡」，地名自動填好'],
    ['理', '回家再挑照片、寫心得，旅程排成時間軸'],
    ['聽', '眼前景點的 AI 語音導覽，每天免費一個'],
  ] as [string, string][],
  url: 'https://lorescape.app/zh',
  ios: 'https://apps.apple.com/tw/app/%E8%AE%80%E6%99%AF/id6751904060',
  android: 'https://play.google.com/store/apps/details?id=com.paulchwu.instantexplore&hl=zh_TW',
  github: 'https://github.com/easylive1989/lorescape',
  note: '免費，不用先註冊。',
  /** 390 × 844 each, under public/ */
  screens: ['assets/lorescape/home.webp', 'assets/lorescape/story.webp', 'assets/lorescape/trip.webp'],
};

/** The iThome Ironman runs, oldest first: [year, result, series, url, took a prize]. */
export const IRONMAN: [string, string, string, string, boolean][] = [
  ['2020', '鐵人練成', '在 Kata 中尋找 Clean Code', 'https://ithelp.ithome.com.tw/users/20129825/ironman/3440?page=1', false],
  ['2022', '佳作', 'Flutter 開發設計雜談', ITHOME_SERIES['Flutter 開發設計雜談'], true],
  ['2023', '佳作', '30 天輕鬆學會 Flutter 測試', ITHOME_SERIES['30 天輕鬆學會 Flutter 測試'], true],
];

/** Talks, newest first: [year, title, host, url]. */
export const TALKS: [string, string, string, string][] = [
  ['2025', '實踐 Flutter 測試的眉眉角角', 'Agile.Taichung', 'https://www.accupass.com/event/2503031416141112169743'],
  ['2024', 'Flutter Widget Test 深度探索', 'iThome 鐵人講堂', 'https://itplus.ithome.com.tw/webinar-page/237'],
];

/** His GitHub username, from the GitHub link in site.config.yaml. */
export function githubUsername(config: SiteConfig): string {
  const gh = config.author.links.find((l) => l.type === 'github');
  return gh?.url.match(/github\.com\/([^/]+)/)?.[1] ?? 'easylive1989';
}

/** Where to find him: [name, what to show, url], leaving out any without a url. */
export function channels(config: SiteConfig): [string, string, string][] {
  const username = githubUsername(config);
  const gh = config.author.links.find((l) => l.type === 'github');
  const threads = config.author.links.find((l) => l.type === 'threads')?.url ?? '';
  const linkedin = config.author.links.find((l) => l.type === 'linkedin')?.url ?? '';
  return [
    ['GitHub', username, gh?.url ?? `https://github.com/${username}`],
    ['Threads', threads.match(/@[^/?]+/)?.[0] ?? '@paul.ch.wu', threads],
    ['LinkedIn', config.author.name, linkedin],
    ['Email', 'easylive1989@gmail.com', 'mailto:easylive1989@gmail.com'],
  ].filter(([, , url]) => url) as [string, string, string][];
}
