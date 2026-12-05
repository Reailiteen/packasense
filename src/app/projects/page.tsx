import { Suspense } from "react";
import { ProjectGallery } from "@/components/projects/project-gallery";

export default function ProjectsPage() {
  return <Suspense fallback={<div className="page-content"><p className="subtle-copy">Opening your projects…</p></div>}><ProjectGallery /></Suspense>;
}
