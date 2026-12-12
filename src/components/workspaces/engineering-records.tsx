import { CircleCheck, PackageCheck } from "lucide-react";
import type { Project } from "@/lib/project";
import { type ReactNode } from "react";

type RecordStatusProps = { source?: string; status?: string };
export function EvidenceBadge({ source, status }: RecordStatusProps) {
  return (
    <div className="record-badges">
      {source === "demonstration" && <span className="badge">Demonstration</span>}
      {status && <span className="badge">{status}</span>}
    </div>
  );
}

export function EmptyRecordState({ name, detail }: { name: string; detail: string }) {
  return (
    <section className="panel empty-record">
      <CircleCheck size={19} className="empty-record-icon" />
      <h2 className="gallery-empty-title">{name}</h2>
      <p className="gallery-empty-copy">{detail}</p>
      <span className="badge">Ready for project evidence</span>
    </section>
  );
}

function DataRows({ titles, children }: { titles: string[]; children: ReactNode }) {
  return (
    <section className="panel workspace-record-panel">
      <div className="table-wrap"><table className="data-table">
        <thead><tr>{titles.map((title) => <th key={title}>{title}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table></div>
    </section>
  );
}

export function AlternativesRecords({ project }: { project: Project }) {
  if (!project.alternatives.length && !project.adaptations.length) {
    return <EmptyRecordState name="No design alternatives recorded" detail="Record an alternate package or material choice here when a design comparison begins." />;
  }

  return (
    <div className="workspace-content-column">
      {project.alternatives.length ? (
        <DataRows titles={["Alternative", "Compared component", "Evidence"]}>
          {project.alternatives.map((alternative) => (
            <tr key={alternative.id}><td><strong>{alternative.name}</strong><div className="table-caption">{alternative.note}</div></td><td>{project.components.find((component) => component.id === alternative.componentId)?.name ?? project.product.name}</td><td><EvidenceBadge source={alternative.source} status={alternative.status} /></td></tr>
          ))}
        </DataRows>
      ) : null}
      {project.adaptations.length ? (
        <DataRows titles={["Design adaptation", "Based on", "Evidence"]}>
          {project.adaptations.map((adaptation) => (
            <tr key={adaptation.id}><td><strong>{adaptation.name}</strong><div className="table-caption">{adaptation.note}</div></td><td>{project.alternatives.find((alternative) => alternative.id === adaptation.alternativeId)?.name ?? "Project brief"}</td><td><EvidenceBadge source={adaptation.source} status={adaptation.status} /></td></tr>
          ))}
        </DataRows>
      ) : null}
    </div>
  );
}

export function ValidationRecords({ project }: { project: Project }) {
  if (!project.validation.length) {
    return <EmptyRecordState name="No validation results recorded" detail="Validation results appear here when a requirement has been linked to test evidence for this revision." />;
  }

  return (
    <section className="panel">
      <div className="panel-header"><div><h2 className="panel-heading">Requirements and validation</h2><span className="panel-subheading">Verification evidence linked to project revisions.</span></div><span className="badge">{project.validation.length} results</span></div>
      <div className="panel-body validation-list">
        {project.validation.map((result) => (
          <article className="validation-result" key={result.id} id={result.id}>
            <span className="validation-icon"><PackageCheck size={15} /></span>
            <div className="validation-main">
              <h3>{result.name}</h3><p>{result.note}</p>
              <div className="validation-links">
                <div><strong>Requirements</strong>{result.requirementIds.map((id) => { const record = project.requirements.find((item) => item.id === id); return record ? <span key={id}>{record.name}</span> : null; })}</div>
                <div><strong>Simulation evidence</strong>{result.simulationIds.map((id) => { const record = project.simulations.find((item) => item.id === id); return record ? <span key={id}>{record.name}</span> : null; })}</div>
              </div>
            </div>
            <div className="validation-result-side"><span className="badge">{project.revisions.find((revision) => revision.id === result.revisionId)?.label ?? "Revision"}</span><EvidenceBadge source={result.source} status={result.status} /></div>
          </article>
        ))}
      </div>
    </section>
  );
}
