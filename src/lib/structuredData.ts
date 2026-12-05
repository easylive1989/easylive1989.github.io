import type { SiteConfig } from './config';

/**
 * What each page tells search engines about itself in JSON-LD (https://schema.org), so that Google can tell the blog, its
 * author, its articles and where each sits apart: SiteHead puts what a page hands it into one `@graph`.
 * - every page: the blog (WebSite) and Paul (Person), who writes and publishes it
 * - an article or a 碎碎念: a BlogPosting, with its dates, picture and category
 * - a category: a CollectionPage
 * - 關於我: a ProfilePage about Paul
 * - every page below the home page: a BreadcrumbList from 所有文章 down to it
 * Only what the page itself shows goes in, as Google asks of structured data.
 */

type Node = Record<string, unknown>;

const abs = (config: SiteConfig, path: string) => new URL(path, config.site.url).href;

export const websiteId = (config: SiteConfig) => abs(config, '/#website');
export const personId = (config: SiteConfig) => abs(config, '/about/#person');

/** Paul as the about page describes him; his profiles elsewhere (not an email address) say this is the same person */
export function person(config: SiteConfig): Node {
  const sameAs = [...config.author.links, ...config.author.works]
    .map((l) => l.url)
    .filter((url) => /^https?:\/\//.test(url));
  return {
    '@type': 'Person',
    '@id': personId(config),
    name: config.author.name,
    url: abs(config, '/about/'),
    image: abs(config, `/${config.author.avatar}`),
    description: config.author.bio,
    ...(sameAs.length ? { sameAs } : {}),
  };
}

export function website(config: SiteConfig): Node {
  return {
    '@type': 'WebSite',
    '@id': websiteId(config),
    url: abs(config, '/'),
    name: config.site.title,
    description: config.site.description,
    inLanguage: 'zh-TW',
    author: { '@id': personId(config) },
    publisher: { '@id': personId(config) },
  };
}

/** 所有文章 › … › the page; each crumb is [name, path] */
export function breadcrumbs(config: SiteConfig, crumbs: [string, string][]): Node {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: abs(config, path),
    })),
  };
}

export interface PostingInput {
  path: string;
  title: string;
  description?: string;
  /** a path on this site or a full URL */
  image?: string;
  published: string;
  modified?: string;
  section?: string;
}

export function blogPosting(config: SiteConfig, p: PostingInput): Node {
  const url = abs(config, p.path);
  return {
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    mainEntityOfPage: url,
    url,
    headline: p.title,
    ...(p.description ? { description: p.description } : {}),
    image: abs(config, p.image ?? `/${config.author.avatar}`),
    datePublished: p.published,
    dateModified: p.modified ?? p.published,
    ...(p.section ? { articleSection: p.section } : {}),
    inLanguage: 'zh-TW',
    author: { '@id': personId(config) },
    publisher: { '@id': personId(config) },
    isPartOf: { '@id': websiteId(config) },
  };
}

export function collectionPage(config: SiteConfig, path: string, name: string, description?: string): Node {
  return {
    '@type': 'CollectionPage',
    '@id': abs(config, path),
    url: abs(config, path),
    name,
    ...(description ? { description } : {}),
    inLanguage: 'zh-TW',
    isPartOf: { '@id': websiteId(config) },
  };
}

export function profilePage(config: SiteConfig, path: string): Node {
  return {
    '@type': 'ProfilePage',
    '@id': abs(config, path),
    url: abs(config, path),
    name: `關於我 | ${config.site.title}`,
    inLanguage: 'zh-TW',
    mainEntity: { '@id': personId(config) },
    isPartOf: { '@id': websiteId(config) },
  };
}

/** the page's nodes, after the blog and Paul, as one JSON-LD document; `<` is escaped so no title can close the script */
export function jsonLd(config: SiteConfig, nodes: Node[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': [website(config), person(config), ...nodes] }).replace(/</g, '\\u003c');
}
