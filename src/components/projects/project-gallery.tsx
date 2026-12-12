"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Clock3, Grid2X2, List, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { ProjectActions } from "@/components/projects/project-actions";
import { StatusBadge } from "@/components/projects/status-badge";
import { TemplatesStrip } from "@/components/projects/templates-strip";
import { sortOptions, getStatusCounts, galleryProjects, filterLabels, formatDate, type ProjectFilter, type ProjectSort } from "@/lib/gallery";
import { useProjectStore } from "@/lib/store";

const filters: ProjectFilter[] = ["all", "in-progress", "in-review", "completed", "draft", "archived"];

function GalleryWorkspaceLink() {
  return (
    <><Link className="tool-btn" href="/">Explore carton case</Link><Link className="tool-btn optional-header-action" href="/workspaces">
      <SlidersHorizontal size={14} /> Workspaces
    </Link></>
  );
}

function EmptyGallery({ filter, query }: { filter: ProjectFilter; query: string }) {
  if (query.trim()) {
    return (
      <section className="panel gallery-empty">
        <Search size={19} className="empty-record-icon" />
        <h2 className="gallery-empty-title">No matching projects</h2>
        <p className="gallery-empty-copy">Try a different search, clear the current search, or choose another project status.</p>
        <ClearSearchButton />
      </section>
    );
  }

  if (filter === "archived") {
    return (
      <section className="panel gallery-empty">
        <h2 className="gallery-empty-title">Your archive is empty</h2>
        <p className="gallery-empty-copy">Projects you archive appear here so you can restore them whenever you need.</p>
        <Link className="secondary-btn" href="/projects">View projects</Link>
      </section>
    );
  }

  return (
    <section className="panel gallery-empty">
      <h2 className="gallery-empty-title">No projects yet</h2>
      <p className="gallery-empty-copy">Start with your own packaging brief or begin with a material design template.</p>
      <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 8 }}>
        <Link className="primary-btn" href="/projects/new"><Plus size={14} /> Create a project</Link>
        <Link className="secondary-btn" href="/templates">Explore templates</Link>
      </div>
    </section>
  );
}

function ClearSearchButton() {
  const setSearch = useProjectStore((state) => state.setSearchQuery);
  const router = useRouter();
  return <button className="secondary-btn" onClick={() => { setSearch(""); router.replace("/projects"); }}>Clear search</button>;
}

export function ProjectGallery() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const projects = useProjectStore((state) => state.projects);
  const query = useProjectStore((state) => state.searchQuery);
  const setQuery = useProjectStore((state) => state.setSearchQuery);
  const view = useProjectStore((state) => state.preferences.galleryView);
  const setView = useProjectStore((state) => state.setGalleryView);
  const [filter, setFilter] = useState<ProjectFilter>("all");
  const [sort, setSort] = useState<ProjectSort>("modified");
  const archivedProjects = projects.some((project) => project.status === "archived");
  const counts = useMemo(() => getStatusCounts(projects), [projects]);
  const displayed = useMemo(() => galleryProjects(projects, filter, query, sort), [projects, filter, query, sort]);
  const showTemplates = filter === "all" && !query.trim() && displayed.length > 0;

  useEffect(() => {
    const initial = searchParams.get("search");
    if (initial) setQuery(initial);
  }, [searchParams, setQuery]);

  const changeFilter = (nextFilter: ProjectFilter) => {
    setFilter(nextFilter);
    if (nextFilter === "all") router.push("/projects", { scroll: false });
  };
  const clearQuery = () => {
    setQuery("");
    if (searchParams.has("search")) router.replace("/projects", { scroll: false });
  };

  return (
    <div className="page-content">
        <header className="page-heading">
          <div>
            <p className="eyebrow"><span className="eyebrow-dot" /> Packaging design</p>
            <h1 className="page-title">Projects</h1>
            <p className="page-description">Your packaging work, organised from brief to validation.</p>
          </div>
          <div className="heading-actions">
            <GalleryWorkspaceLink />
            <Link href="/projects/new" className="primary-btn">
              <Plus size={14} /> New project
            </Link>
          </div>
        </header>

        <section aria-label="Browse and sort projects">
          <div className="toolbar-row">
            <div className="toolbar-filters" role="tablist" aria-label="Filter projects by status">
              {filters.filter((item) => item !== "draft" || counts.draft > 0)
                .filter((item) => item !== "archived" || archivedProjects)
                .map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={filter === item}
                    className={"filter-button" + (filter === item ? " is-selected" : "")}
                    onClick={() => changeFilter(item)}
                  >
                    {filterLabels[item]}
                    <span className="button-count">{counts[item]}</span>
                  </button>
                ))}
            </div>
            <div className="toolbar-views">
              <label className="search-wrap">
                <Search size={14} />
                <input
                  aria-label="Search projects by name, category, description, or tag"
                  className="search-input"
                  placeholder="Search projects"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
                {query && (
                  <button type="button" className="search-clear" aria-label="Clear project search" onClick={clearQuery}>
                    <X size={13} />
                  </button>
                )}
              </label>
              <select className="sort-select" aria-label="Sort projects" value={sort} onChange={(event) => setSort(event.target.value as ProjectSort)}>
                {sortOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
              <span className="grid-divider" />
              <div className="segmented" role="group" aria-label="Project view">
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={view === "grid"}
                  onClick={() => setView("grid")}
                  className={"segmented-button" + (view === "grid" ? " is-selected" : "")}
                ><Grid2X2 size={14} /></button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={view === "list"}
                  onClick={() => setView("list")}
                  className={"segmented-button" + (view === "list" ? " is-selected" : "")}
                ><List size={15} /></button>
              </div>
            </div>
          </div>
        </section>

        {displayed.length === 0 ? <EmptyGallery filter={filter} query={query} /> : (
          view === "grid" ? (
            <section className="project-grid" aria-label="Projects">
              {displayed.map((project) => (
                <article className="project-card" data-project-id={project.id} key={project.id}>
                  <Link href={"/projects/" + encodeURIComponent(project.id) + "/overview"} className="card-visual-link" aria-label={"Open " + project.name}>
                    <Image className="card-visual" src={project.preview.src} alt={project.preview.alt} width={1152} height={768} sizes="(max-width: 680px) 94vw, (max-width: 900px) 44vw, (max-width: 1200px) 33vw, 29vw" style={{ objectPosition: project.preview.position }} unoptimized={project.preview.src.startsWith("data:")} />
                  </Link>
                  <div className="card-body">
                    <div className="card-title-row">
                      <Link href={"/projects/" + encodeURIComponent(project.id) + "/overview"} className="card-title-link">{project.name}</Link>
                      <ProjectActions project={project} />
                    </div>
                    <p className="card-subtitle">{project.product.name} <span aria-hidden="true">·</span> {project.category}</p>
                    <div className="card-footer">
                      <StatusBadge status={project.status} />
                      <span className="card-modified"><Clock3 size={12} /> Edited {formatDate(project.updatedAt)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          ) : (
            <section className="gallery-list" aria-label="Projects list">
              <div role="table" aria-label="Projects">
                {displayed.map((project) => (
                  <div className="list-row" role="row" key={project.id}>
                    <div className="list-project" role="cell">
                      <Link href={"/projects/" + encodeURIComponent(project.id) + "/overview"} aria-label={"Open " + project.name}>
                        <Image className="list-preview" src={project.preview.src} alt={project.preview.alt} width={132} height={86} sizes="66px" unoptimized={project.preview.src.startsWith("data:")} />
                      </Link>
                      <div className="list-project-info">
                        <Link className="list-project-title" href={"/projects/" + encodeURIComponent(project.id) + "/overview"}>{project.name}</Link>
                        <div className="list-project-description">{project.description}</div>
                      </div>
                    </div>
                    <div className="list-category" role="cell">{project.category}</div>
                    <div role="cell"><StatusBadge status={project.status} /></div>
                    <div className="list-date" role="cell">{formatDate(project.updatedAt)}</div>
                    <div role="cell"><ProjectActions project={project} /></div>
                  </div>
                ))}
              </div>
            </section>
          )
        )}
        {showTemplates && <TemplatesStrip />}
    </div>
  );
}
