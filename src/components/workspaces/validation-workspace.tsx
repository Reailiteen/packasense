"use client";

import { useEffect, useState, type FormEvent } from "react";
import { resolveTwinSnapshot } from "@/lib/digital-twin";
import { validationDisplayStatus } from "@/lib/validation-status";
import { resolveRevision, type Project, type Validation, type ValidationResult } from "@/lib/project";
import { useProjectStore } from "@/lib/store";
import { ValidationRecords } from "@/components/workspaces/engineering-records";

export function ValidationWorkspace({ project, revisionId, componentId }: { project: Project; revisionId?: string; componentId?: string }) {
  const initialRevision = project.revisions.find((item) => item.id === revisionId) ?? resolveRevision(project);
  const [revision, setRevision] = useState<string>(initialRevision.id);
  const [scope, setScope] = useState(() => resolveTwinSnapshot(project, initialRevision.id).components.some((item) => item.id === componentId) ? componentId! : "");
  const [name, setName] = useState("");
  const [method, setMethod] = useState("");
  const [criterion, setCriterion] = useState("");
  const [requirements, setRequirements] = useState<Validation["requirementIds"]>([]);
  const [message, setMessage] = useState("");
  const plan = useProjectStore((state) => state.planValidation);
  const snapshot = resolveTwinSnapshot(project, revision);
  const selectedRevision = project.revisions.find((item) => item.id === revision) ?? resolveRevision(project);

  useEffect(() => {
    const showLinkedCheck = () => {
      try {
        const id = decodeURIComponent(window.location.hash.slice(1));
        if (id && project.validation.some((item) => item.id === id)) document.getElementById(id)?.scrollIntoView({ block: "start" });
      } catch { /* Ignore malformed or unrelated links. */ }
    };
    showLinkedCheck();
    window.addEventListener("hashchange", showLinkedCheck);
    return () => window.removeEventListener("hashchange", showLinkedCheck);
  }, [project.validation]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (plan(project.id, { name, revisionId: selectedRevision.id, componentId: scope || undefined, requirementIds: requirements, method, successCriterion: criterion })) {
      setName(""); setMethod(""); setCriterion(""); setMessage("Check planned.");
    } else setMessage("The check could not be saved. Check the selected revision and required fields.");
  }

  return <div className="workspace-content-column">
    <section className="panel"><div className="panel-header"><div><h2 className="panel-heading">Plan a check</h2><span className="panel-subheading">Describe what the test will establish for a saved revision.</span></div></div>
      <form className="panel-body validation-form" onSubmit={submit}>
        <label>Check name<input className="form-input" value={name} onChange={(e) => setName(e.target.value)} required /></label>
        <label>Revision<select className="form-select" value={revision} onChange={(e) => { setRevision(e.target.value); setScope(""); }}>{project.revisions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label>Scope<select className="form-select" value={scope} onChange={(e) => setScope(e.target.value)}><option value="">Whole assembly</option>{snapshot.components.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Method<textarea className="form-textarea" value={method} onChange={(e) => setMethod(e.target.value)} required /></label>
        <label>Success criterion<textarea className="form-textarea" value={criterion} onChange={(e) => setCriterion(e.target.value)} required /></label>
        {project.requirements.length > 0 && <fieldset><legend>Linked requirements (optional)</legend>{project.requirements.map((item) => <label className="validation-checkbox" key={item.id}><input type="checkbox" checked={requirements.includes(item.id)} onChange={(e) => setRequirements((current) => e.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))} /> {item.name}</label>)}</fieldset>}
        <div><button className="primary-btn" type="submit" disabled={project.status === "archived"}>Plan check</button></div><p role="status">{message}</p>
      </form>
    </section>
    {project.validation.filter((item) => item.check).map((check) => <CheckCard key={check.id} project={project} check={check} />)}
    {project.validation.some((item) => !item.check) && <ValidationRecords project={{ ...project, validation: project.validation.filter((item) => !item.check) }} />}
  </div>;
}

function CheckCard({ project, check }: { project: Project; check: Validation }) {
  const details = check.check!;
  const [date, setDate] = useState("");
  const [outcome, setOutcome] = useState<ValidationResult["outcome"]>("met");
  const [observation, setObservation] = useState("");
  const [source, setSource] = useState("");
  const [prior, setPrior] = useState("");
  const [message, setMessage] = useState("");
  const record = useProjectStore((state) => state.recordValidationResult);
  const referenceResult = useProjectStore((state) => state.referenceValidationResult);
  const snapshot = project.revisions.some((item) => item.id === check.revisionId) ? resolveTwinSnapshot(project, check.revisionId) : undefined;
  const status = validationDisplayStatus(project, check);
  const revision = project.revisions.find((item) => item.id === check.revisionId);
  const currentIndex = project.revisions.findIndex((item) => item.id === check.revisionId);
  const earlier = project.validation.flatMap((item) => (item.check?.results ?? []).filter((result) => { const index = project.revisions.findIndex((revision) => revision.id === result.revisionId); return index >= 0 && index < currentIndex; }).map((result) => ({ check: item, result })));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (record(project.id, check.id, { testedAt: date, outcome, observation, sourceReference: source })) {
      setObservation(""); setSource(""); setMessage("Result recorded against the saved revision.");
    } else setMessage("The result could not be saved. Check the required fields and scope.");
  }
  return <section className="panel" id={check.id}><div className="panel-header"><div><h2 className="panel-heading">{check.name}</h2><span className="panel-subheading">{revision?.label ?? "Unavailable revision"} · {details.componentId ? snapshot?.components.find((item) => item.id === details.componentId)?.name ?? "Missing component" : "Whole assembly"} · {check.source === "demonstration" ? "Demonstration" : "Project"}</span></div><span className="badge">{status === "retest-required" ? "Retest required" : status === "revision-unavailable" ? "Revision unavailable" : status === "planned" ? "Planned" : status.replaceAll("-", " ")}</span></div>
    <div className="panel-body validation-form"><p><strong>Method:</strong> {details.method}</p><p><strong>Success criterion:</strong> {details.successCriterion}</p>
      {check.requirementIds.length > 0 && <p><strong>Requirements:</strong> {check.requirementIds.map((id) => project.requirements.find((item) => item.id === id)?.name ?? "Unavailable requirement").join(", ")}</p>}
      {details.results.length > 0 && <div><h3>Result history</h3>{details.results.map((result) => <p key={result.id}><strong>{result.testedAt} · {result.outcome.replaceAll("-", " ")}</strong> — {result.observation} <span className="subtle-copy">Source: {result.sourceReference} · {project.revisions.find((item) => item.id === result.revisionId)?.label ?? "Earlier revision"}</span></p>)}</div>}
      {(details.priorResults?.length ?? 0) > 0 && <div><h3>Evidence from earlier designs</h3>{details.priorResults?.map((reference) => {
        const sourceCheck = project.validation.find((item) => item.id === reference.checkId);
        const result = sourceCheck?.check?.results.find((item) => item.id === reference.resultId);
        return <p key={`${reference.checkId}-${reference.resultId}`}>{result ? <><strong>{sourceCheck?.name} · {result.testedAt}</strong> · {project.revisions.find((item) => item.id === result.revisionId)?.label ?? "Earlier revision"} · {result.outcome.replaceAll("-", " ")} · Source: {result.sourceReference}. This evidence applies to the earlier design.</> : "Referenced result is unavailable."}</p>;
      })}</div>}
      {earlier.length > 0 && <div className="validation-form"><label>Reference an earlier result<select className="form-select" value={prior} onChange={(event) => setPrior(event.target.value)}><option value="">Choose earlier evidence</option>{earlier.map(({ check: sourceCheck, result }) => <option key={`${sourceCheck.id}-${result.id}`} value={JSON.stringify([sourceCheck.id, result.id])}>{sourceCheck.name} · {project.revisions.find((item) => item.id === result.revisionId)?.label ?? "Earlier revision"} · {result.testedAt}</option>)}</select></label><div><button className="tool-btn" type="button" disabled={!prior || project.status === "archived"} onClick={() => {
        const selected = earlier.find(({ check: sourceCheck, result }) => JSON.stringify([sourceCheck.id, result.id]) === prior);
        if (selected && referenceResult(project.id, check.id, selected.check.id, selected.result.id)) { setPrior(""); setMessage("Earlier evidence referenced."); } else setMessage("That evidence is already referenced or unavailable.");
      }}>Reference result</button></div></div>}
      <details><summary>Record a result</summary><form className="validation-form" onSubmit={submit}>
        <p className="subtle-copy">Results capture the saved design. Save any Anatomy edits before recording.</p>
        <label>Test date<input className="form-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
        <label>Outcome<select className="form-select" value={outcome} onChange={(e) => setOutcome(e.target.value as ValidationResult["outcome"])}><option value="met">Met</option><option value="did-not-meet">Did not meet</option><option value="inconclusive">Inconclusive</option></select></label>
        <label>Observation<textarea className="form-textarea" value={observation} onChange={(e) => setObservation(e.target.value)} required /></label>
        <label>Source reference<input className="form-input" value={source} onChange={(e) => setSource(e.target.value)} required /></label>
        <div><button className="primary-btn" type="submit" disabled={project.status === "archived"}>Save result</button></div>
      </form></details>
      <p role="status">{message}</p>
    </div></section>;
}
