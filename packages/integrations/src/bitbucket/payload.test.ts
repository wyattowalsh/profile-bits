import { describe, expect, it } from "vitest";
import {
  bitbucketRepos,
  bitbucketUser,
  parseBitbucketDump,
} from "./payload.js";

const PROFILE = {
  display_name: " Atlassian ",
  nickname: "atlassian",
  links: {
    avatar: { href: "https://bitbucket.org/account/atlassian/avatar/32/" },
  },
  extra: true,
};

describe("bitbucket payload", () => {
  it("reads the display name, https avatar, and repository page", () => {
    const dump = parseBitbucketDump({
      user: "atlassian",
      profile: PROFILE,
      repos: {
        values: [
          { name: " atlas ", language: " python ", extra: true },
          { full_name: "atlassian/other" },
        ],
      },
    });
    expect(dump).toEqual({
      name: "Atlassian",
      avatar: "https://bitbucket.org/account/atlassian/avatar/32/",
      repos: [
        { title: "atlas", meta: "python" },
        { title: "atlassian/other" },
      ],
    });
    expect(bitbucketUser(dump)?.avatar).toBe(
      "https://bitbucket.org/account/atlassian/avatar/32/",
    );
    expect(bitbucketRepos(dump)?.items[0]).toEqual({
      title: "atlas",
      meta: "python",
    });
  });

  it("drops a non-https avatar and treats an empty page as no repositories", () => {
    const dump = parseBitbucketDump({
      user: "atlassian",
      profile: {
        nickname: "atlassian",
        links: { avatar: { href: "http://bitbucket.org/a.png" } },
      },
      repos: { values: [] },
    });
    expect(dump).toEqual({ name: "atlassian", repos: [] });
    expect(dump?.avatar).toBeUndefined();
    expect(bitbucketUser(dump)).toEqual({ name: "atlassian" });
    expect(bitbucketRepos(dump)).toBeNull();
  });

  it("rejects a profile with no name and a repository payload without values", () => {
    expect(
      parseBitbucketDump({
        user: "atlassian",
        profile: { links: {} },
        repos: { values: [] },
      }),
    ).toBeNull();
    expect(
      parseBitbucketDump({
        user: "atlassian",
        profile: PROFILE,
        repos: {},
      }),
    ).toBeNull();
  });
});
