import { projectStatuses, statusLabels, type Project, type ProjectStatus } from "@/lib/project";

export type GalleryView = "grid" | "list";
export type ProjectFilter = "all" | ProjectStatus;

export const sortOptions = [
  { id: "modified", label: "Last modified" },
  { id: "oldest", label: "Oldest modified" },
  { id: "name-asc", label: "Name A–Z" },
  { id: "name-desc", label: "Name Z–A" },
  { id: "status", label: "Status" },
] as const;

export type ProjectSort = (typeof sortOptions)[number]["id"];

export function normalizeSearch(value: string) {
  return value.trim().toLowerCase();
}

export function matchesProject(project: Project, query: string) {
  const subject = [project.name, project.category, project.description, ...project.tags].join(" ").toLowerCase();
  return query.split(/\s+/).every((term) => subject.includes(term));
}

export function projectMatchesFilter(project: Project, filter: ProjectFilter) {
  return filter === "all" ? project.status !== "archived" : project.status === filter;
}

export function getStatusCounts(projects: readonly Project[]) {
  const counts: Record<ProjectFilter, number> = {
    all: 0, "in-progress": 0, "in-review": 0, completed: 0, draft: 0, archived: 0,
  };
  for (const project of projects) {
    counts[project.status]++;
    if (project.status !== "archived") counts.all++;
  }
  return counts;
}

const compareNames = new Intl.Collator("en", { sensitivity: "base", numeric: true }).compare;

export function galleryProjects(projects: Project[], filter: ProjectFilter, query: string, sort: ProjectSort) {
  return projects
    .filter((project) => projectMatchesFilter(project, filter) && matchesProject(project, normalizeSearch(query)))
    .sort((a, b) => {
      const modified = b.updatedAt.localeCompare(a.updatedAt);
      switch (sort) {
        case "oldest": return -modified || compareNames(a.name, b.name);
        case "name-asc": return compareNames(a.name, b.name) || modified;
        case "name-desc": return compareNames(b.name, a.name) || modified;
        case "status": return projectStatuses.indexOf(a.status) - projectStatuses.indexOf(b.status) || modified;
        case "modified": return modified || compareNames(a.name, b.name);
      }
    });
}

export const filterLabels: Record<ProjectFilter, string> = {
  ...statusLabels,
  all: "All Projects",
  archived: "Archive",
};

const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export const formatDate = (value: string) => shortDate.format(new Date(value));
