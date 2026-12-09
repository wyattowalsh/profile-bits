import {
  type GitlabProject,
  gitlabProjects,
} from "../../../../../integrations/src/gitlab/payload.ts";

export const NO_PROJECTS = "No projects";

export type ProjectsViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      items: readonly { title: string; meta?: string }[];
    };

function item(project: GitlabProject): { title: string; meta?: string } {
  if (project.starCount === undefined) {
    return { title: project.name };
  }
  return { title: project.name, meta: String(project.starCount) };
}

export function projectsViewModel(payload: unknown): ProjectsViewModel {
  const projects = gitlabProjects(payload);
  if (projects.length < 1) {
    return { empty: true, title: NO_PROJECTS };
  }
  return { empty: false, title: "", items: projects.map(item) };
}
