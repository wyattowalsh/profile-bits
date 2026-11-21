import { describe, expect, it } from "vitest";
import { loadFixture } from "./loadFixture.js";

describe("devto fixtures", () => {
  it("keeps extra keys on the user, article, and articles fixtures", () => {
    const user = loadFixture("user.json") as Record<string, unknown>;
    const article = loadFixture("article.json") as Record<string, unknown>;
    const articles = loadFixture("articles.json") as Record<string, unknown>[];
    expect(user.username).toBe("ben");
    expect(user.id).toBe(10);
    expect(user.extra_user_key).toBe("keep-user");
    expect(article.title).toBe("Hello Dev");
    expect(article.public_reactions_count).toBe(12);
    expect(article.extra_article_key).toBe("keep-article");
    expect(articles[1]?.extra_article_key).toBe("keep-zero");
    expect(articles).toHaveLength(7);
  });
});
