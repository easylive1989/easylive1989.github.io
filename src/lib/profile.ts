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
 * What he made, for the about page: each with its icon, one line, and where to read more (its own page and GitHub).
 * Think Space's words from its page thinkspace.page, Lorescape's from lorescape.app/zh; the icons are theirs, under public/.
 */
export const MADE: { name: string; line: string; icon: string; shots: string[]; alt: string; url: string; github: string }[] = [
  {
    name: 'Think Space',
    line: '閱讀與思考的工作區：讀進來的東西，在白板上長成想法。',
    icon: 'assets/think-space/icon.png',
    /** its page's opening, 1400 × 909 */
    shots: ['assets/think-space/hero.webp'],
    alt: 'Think Space 的首頁：讀進來的東西，在白板上長成想法',
    url: 'https://thinkspace.page/',
    github: 'https://github.com/easylive1989/think-space',
  },
  {
    name: 'Lorescape 讀景',
    line: '旅遊紀錄 App：到一個地方，按一下、拍照，就記好了。',
    icon: 'assets/lorescape/icon.png',
    /** three of its screens, 390 × 844 each (the temple photo in them: Outlookxp, CC BY-SA 4.0, Wikimedia Commons) */
    shots: ['assets/lorescape/home.webp', 'assets/lorescape/story.webp', 'assets/lorescape/trip.webp'],
    alt: 'Lorescape 的三個畫面：旅程時間軸、景點故事、旅程地圖',
    url: 'https://lorescape.app/zh',
    github: 'https://github.com/easylive1989/lorescape',
  },
];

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
