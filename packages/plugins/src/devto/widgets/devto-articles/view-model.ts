import { type DevtoArticleRow, devtoArticles } from "../select-dump.js";

export const NO_ARTICLES = "No articles";

export type ArticleItem = {
  title: string;
  meta?: string;
};

export type ArticlesViewModel = {
  empty: boolean;
  title: string;
  items: readonly ArticleItem[];
};

function toItem(article: DevtoArticleRow): ArticleItem {
  if (article.reactions === undefined) {
    return { title: article.title };
  }
  return { title: article.title, meta: String(article.reactions) };
}

export function articlesViewModel(payload: unknown): ArticlesViewModel {
  const items = devtoArticles(payload).map(toItem);
  if (items.length === 0) {
    return { empty: true, title: NO_ARTICLES, items: [] };
  }
  return { empty: false, title: "", items };
}
