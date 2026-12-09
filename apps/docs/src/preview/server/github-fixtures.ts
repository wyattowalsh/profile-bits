import contributions from "../../../../../packages/integrations/src/github/fixtures/contributions.json";
import repository from "../../../../../packages/integrations/src/github/fixtures/repo.json";
import {
  parseGithubContributionCalendar,
  parseGithubRepository,
} from "../../../../../packages/integrations/src/github/payload";

export const galleryAsOf = "2026-01-11";
export const fixtureRepository = parseGithubRepository(repository);
export const fixtureCalendar = parseGithubContributionCalendar(contributions);
