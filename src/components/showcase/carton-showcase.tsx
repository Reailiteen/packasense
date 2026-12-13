"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Brand } from "@/components/brand";
import { cartonCase } from "@/lib/carton-case";
import { useProjectStore } from "@/lib/store";
import { supportsWebGL2 } from "@/lib/webgl";

const DigitalTwinCanvas = dynamic(() => import("@/components/anatomy/digital-twin-canvas").then((module) => module.DigitalTwinCanvas), { ssr: false, loading: () => <p className="case-loading">Opening the 3D model…</p> });
const steps = ["Find the problem", "Try a change", "Compare the trade-off", "Decide what to test"];

export function CartonShowcase() {
  const router = useRouter();
  const [started, setStarted] = useState(false);
  const [webgl, setWebgl] = useState(false);
  const [step, setStep] = useState(0);
  const [cutout, setCutout] = useState(24);
  const [comparison, setComparison] = useState<"original" | "candidate">("candidate");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const savingRef = useRef(false);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const { original, candidate } = useMemo(() => cartonCase(cutout), [cutout]);
  const divider = candidate.components.find((item) => item.geometry.kind === "divider-grid")!;
  const display = step === 0 || (step === 2 && comparison === "original") ? original : candidate;
  const displayed = useMemo(() => ({ ...display, components: display.components.map((item) => item.name.toLowerCase().includes("top insert") ? { ...item, visible: step === 0, assembledTransform: { ...item.assembledTransform, positionMm: [item.assembledTransform.positionMm[0], item.assembledTransform.positionMm[1] + 180, item.assembledTransform.positionMm[2]] as [number, number, number] } } : item) }), [display, step]);
  const findings = candidate.findings.filter((item) => item.componentIds.includes(divider.id) && item.status === "requires-reassessment");

  useEffect(() => {
    if (started) stepHeadingRef.current?.focus({ preventScroll: true });
  }, [started, step]);

  function startCase() {
    setWebgl(supportsWebGL2());
    setStarted(true);
  }

  async function save() {
    if (savingRef.current) return;
    savingRef.current = true; setSaving(true); setError("");
    try {
      await useProjectStore.getState().rehydrate();
      const id = useProjectStore.getState().saveCartonCase(cutout);
      router.push(`/projects/${encodeURIComponent(id)}/overview`);
    } catch {
      setError("Could not save to browser storage. Your case is still here; check storage access and try again.");
      savingRef.current = false; setSaving(false);
    }
  }

  return <main className="showcase">
    <header className="showcase-header"><Link href="/" aria-label="PackaSense home"><Brand /></Link><Link className="showcase-nav" href="/projects">Open Projects <span aria-hidden="true">↗</span></Link></header>
    <div className="showcase-content">
      <section className="showcase-hero"><div><p className="showcase-kicker">A PACKAGING DECISION, MADE VISIBLE</p><h1>See what a packaging change affects before you approve it.</h1><p className="showcase-intro">Explore a real design question, make a change, and see what the team still needs to test.</p><div className="showcase-actions"><button className="showcase-primary" type="button" onClick={() => { startCase(); document.getElementById("carton-case")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); }}>Try the carton case <span aria-hidden="true">↗</span></button><Link className="showcase-secondary" href="/projects">Open Projects</Link></div><p className="showcase-time">INTERACTIVE CASE · ABOUT 90 SECONDS</p></div>
        <div className="showcase-image"><Image src="/images/bottle-carton.webp" alt="Six-bottle packaging carton" fill sizes="(max-width: 800px) 100vw, 50vw" priority /><div className="showcase-image-caption"><span>THE QUESTION</span><p>Can we make these bottles easier to unpack while keeping them secure in transit?</p></div></div>
      </section>
      <section id="carton-case" className="case-section" aria-label="Interactive carton case">
        <div className="case-heading"><div><p className="showcase-kicker">THE CARTON CASE / 01</p><h2>From a question to a test plan.</h2></div><p>Follow the four steps. The design and observations are illustrative; the physical checks are planned.</p></div>
        {!started ? <button className="case-start" type="button" onClick={startCase}>Start the case <span aria-hidden="true">↗</span></button> : <>
          <nav className="case-steps" aria-label="Case steps">{steps.map((name, index) => <button type="button" key={name} aria-current={index === step ? "step" : undefined} onClick={() => setStep(index)}><span>0{index + 1}</span>{name}</button>)}</nav>
          <div className="case-workspace"><div className="case-viewport">{webgl ? <DigitalTwinCanvas snapshot={displayed} selectedId={divider.id} setSelectedId={() => {}} viewMode={step === 0 ? "exploded" : "xray"} explosion={step === 0 ? 45 : 0} explosionKind="assembly" section={{ axis: "x", positionMm: 0, reverse: false }} projection="perspective" cameraCommand={{ serial: 0, kind: "isometric" }} layers={["structure"]} primaryLayer="structure" analysisOpacity={1} xrayOpacity={{ shell: 0.2, product: 0.75, protection: 1 }} showLabels={false} showDimensions={false} flapsOpen showGrid={false} wireframe={false} isolatedId={null} measureMode={false} measurementSnap="surface" snapToGrid={false} pendingMeasurePoint={null} measurements={[]} canEdit={false} onMeasurePoint={() => {}} onMoveComponent={() => {}} onSelectFinding={() => {}} fullscreen={false} commonExtent={step === 0 ? 0.5 : 0.4} /> : <div className="case-no-webgl" role="status"><Image src="/images/bottle-carton.webp" alt="Six-bottle carton" fill sizes="(max-width: 800px) 100vw, 60vw" /><p>3D view unavailable. Continue using the case controls and comparison.</p></div>}<p className="case-viewport-caption">{step === 0 ? "Divider highlighted · upper insert lifted out of the way" : step === 2 ? `${comparison === "original" ? "Original" : "Candidate"} · same view · carton translucent` : "Divider highlighted · carton translucent · upper insert removed"}</p></div>
            <div className="case-panel"><p className="showcase-kicker">STEP 0{step + 1} / 04</p><h3 ref={stepHeadingRef} tabIndex={-1}>{steps[step]}</h3>
              {step === 0 && <><p>The divider separates the bottles, but its height may leave little room to grip one. The upper insert is lifted away so you can see the grip area.</p><p className="case-note">Illustrative observation · not a measured finding</p></>}
              {step === 1 && <><p>Try a finger cutout in the divider. This edits the candidate while preserving the original.</p><fieldset className="case-options"><legend>Finger cutout</legend>{[16, 24, 32].map((size) => <label key={size}><input type="radio" name="cutout" checked={cutout === size} onChange={() => setCutout(size)} /> {size} mm</label>)}</fieldset></>}
              {step === 2 && <><p>Compare the original with your candidate at the same angle and scale.</p><div className="case-switch" role="group" aria-label="Compare revisions"><button type="button" aria-pressed={comparison === "original"} onClick={() => setComparison("original")}>Original</button><button type="button" aria-pressed={comparison === "candidate"} onClick={() => setComparison("candidate")}>Candidate</button></div><div className="case-metric"><span>Divider finger cutout width and depth</span><strong>0 mm → {cutout} mm</strong></div>{findings.length ? <details className="case-check"><summary><span>{findings.length} linked findings need another look</span><span>Illustrative</span></summary><ul className="case-findings">{findings.map((finding) => <li key={finding.id}><strong>{finding.title}</strong><span>{finding.origin.replaceAll("-", " ")} · reassessment needed</span></li>)}</ul></details> : <p className="case-note">Review separation and access after this change. Evidence is illustrative.</p>}</>}
              {step === 3 && <><p>A promising change still needs evidence. Open each planned check to see what it would establish.</p><details className="case-check"><summary><span>Bottle removal</span><span>Planned</span></summary><p>Compare how long removal takes, whether it is completed, and whether a neighboring bottle moves.</p></details><details className="case-check"><summary><span>Transit restraint</span><span>Planned</span></summary><p>Establish whether the changed divider keeps bottles separated and restrained during the intended shipment.</p></details><button type="button" className="showcase-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save as a project"}</button><p role="status" className="case-note">{error}</p></>}
              <div className="case-navigation">{step > 0 && <button type="button" onClick={() => setStep(step - 1)}>← Back</button>}{step < 3 && <button type="button" onClick={() => setStep(step + 1)}>Continue <span aria-hidden="true">→</span></button>}</div>
            </div></div>
        </>}
      </section>
      <footer className="showcase-footer"><span>PACKASENSE · DESIGN WITH CONTEXT</span><Link href="/projects">Open Projects ↗</Link></footer>
    </div>
  </main>;
}
