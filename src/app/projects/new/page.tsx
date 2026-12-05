import { Suspense } from "react";
import { ProjectSetupForm } from "@/components/projects/project-setup-form";

export default function NewProjectPage() {
  return <Suspense fallback={<div className="page-content"><p className="subtle-copy">Opening project setup…</p></div>}><ProjectSetupForm /></Suspense>;
}
