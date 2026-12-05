"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Expand, ImagePlus, Minus, Plus, RotateCw, Ruler, RotateCcw } from "lucide-react";
import type { ProjectCreationDraft } from "@/lib/project";
import { geometryOptions } from "@/lib/project-creation";

type Props = {
  draft: ProjectCreationDraft;
  onChange: (next: ProjectCreationDraft) => void;
  onUpload: (file: File) => Promise<void>;
};

const viewOptions = [
  ["product", "Product"],
  ["complete", "Complete pack"],
  ["open", "Open assembly"],
  ["exploded", "Component view"],
] as const;

function previewSource(draft: ProjectCreationDraft) {
  const product = draft.products[0];
  if (draft.mode === "discover") {
    if (draft.previewMode === "applications") return "/images/pulp-insert.webp";
    return draft.previewImage ?? "/images/material-date-palm-fiber.webp";
  }
  if (draft.previewMode === "product") {
    return product?.image ?? draft.previewImage ?? (product
      ? geometryOptions.find((option) => option.id === product.geometry)?.image ?? "/images/product-glass.webp"
      : draft.category.toLowerCase().includes("electronic") ? "/images/product-laptop.webp" : "/images/product-glass.webp");
  }
  if (draft.previewMode === "open") {
    return draft.templateId === "electronics-shipper" || draft.category.toLowerCase().includes("electronic")
      ? "/images/laptop-shipper.webp" : draft.previewImage ?? "/images/bottle-carton.webp";
  }
  if (draft.previewMode === "exploded") return "/images/pulp-insert.webp";
  return draft.previewImage ?? (draft.templateId === "electronics-shipper" || draft.category.toLowerCase().includes("electronic")
    ? "/images/laptop-shipper.webp" : draft.mode === "improve" ? "/images/bottle-carton.webp" : "/images/blank-kraft.webp");
}

export async function imageFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a product or packaging image.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Choose an image smaller than 8 MB.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot prepare the image.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.78));
  if (!blob) throw new Error("This image could not be prepared.");
  if (blob.size > 900 * 1024) throw new Error("This image is too detailed to store locally. Choose a smaller image.");
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("This image could not be read."));
    reader.onerror = () => reject(new Error("This image could not be read."));
    reader.readAsDataURL(blob);
  });
}

export function ProjectCreationPreview({ draft, onChange, onUpload }: Props) {
  const frameRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showDimensions, setShowDimensions] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState("");
  const product = draft.products[0];
  const source = previewSource(draft);
  useEffect(() => {
    const updateFullscreenState = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", updateFullscreenState);
    return () => document.removeEventListener("fullscreenchange", updateFullscreenState);
  }, []);
  const setMode = (previewMode: string) => {
    onChange({ ...draft, previewMode });
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const toggleFullscreen = async () => {
    if (!frameRef.current) return;
    try {
      if (!document.fullscreenElement) await frameRef.current.requestFullscreen();
      else await document.exitFullscreen();
      setFullscreen(Boolean(document.fullscreenElement));
    } catch {
      setError("Fullscreen is unavailable in this browser.");
    }
  };

  const updatePan = (x: number, y: number) => setPan((current) => ({ x: current.x + x, y: current.y + y }));
  const handleUpload = async (file?: File) => {
    if (!file) return;
    try {
      if (draft.mode !== "discover" && draft.previewMode === "product" && product) {
        const image = await imageFileToDataUrl(file);
        onChange({ ...draft, products: draft.products.map((item, index) => index === 0 ? { ...item, image } : item) });
      } else {
        await onUpload(file);
      }
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The image could not be prepared.");
    }
  };

  return (
    <section className="creation-preview" aria-label="Persistent physical product preview" ref={frameRef}>
      <div className="creation-preview-head">
        <div><p className="eyebrow"><span className="eyebrow-dot" /> Physical reference</p><h2>Project preview</h2></div>
        <span className="preview-static-label">STATIC REFERENCE</span>
      </div>
      <div className="creation-preview-image-wrap">
        <Image
          key={source}
          src={source}
          alt={draft.mode === "discover"
            ? draft.previewMode === "applications" ? "Illustrative molded fibre application concept; not made from characterized date-palm fibre" : "Illustrative date-palm fibre sample; not laboratory characterized"
            : product?.name ? "Illustrative product preview: " + product.name : "Example product reference; add your product to personalize this preview"}
          width={1200}
          height={850}
          sizes="(max-width: 800px) 95vw, 42vw"
          unoptimized={source.startsWith("data:")}
          className="creation-preview-image"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        />
        {showDimensions && product && (
          <div className="preview-dimension-card">
            <Ruler size={13} />
            <span>{product.dimensions.length ?? "—"} × {product.dimensions.width ?? "—"} × {product.dimensions.height ?? "—"} {product.dimensions.unit}</span>
            <span>{product.dimensions.weightGrams ?? "—"} g</span>
          </div>
        )}
        {product && draft.mode !== "discover" && <div className="preview-product-label"><strong>{draft.products.length > 1 ? `${draft.products.length} product types · ` : ""}{product.name || "Unnamed product"}</strong><span>Quantity {product.quantity}</span></div>}
        {draft.mode === "discover" && <div className="preview-experiment-tag">{draft.previewMode === "applications" ? "POTENTIAL APPLICATION · NOT VALIDATED" : "EXPERIMENTAL SAMPLE · NOT CHARACTERIZED"}</div>}
        {!product && draft.mode !== "discover" && (
          <div className="preview-image-note"><ImagePlus size={14} /> Example reference only · Add a product to personalize</div>
        )}
        <input ref={inputRef} className="file-input" type="file" accept="image/*" aria-label="Upload product or packaging reference image" onChange={(event) => void handleUpload(event.target.files?.[0])} />
        {error && <p className="preview-upload-error" role="alert">{error}</p>}
      </div>
      <div className="preview-mode-row" role="group" aria-label="Preview assembly mode">
        {(draft.mode === "discover" ? [["material", "Material sample"], ["applications", "Potential applications"]] : viewOptions).map(([id, label]) => (
          <button type="button" key={id} className={"preview-mode-button" + (draft.previewMode === id ? " selected" : "")} aria-pressed={draft.previewMode === id} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="preview-tools" role="group" aria-label="Static image preview controls">
        <span className="preview-tool-cluster">
          <button type="button" className="tool-btn" title="Rotation is available when a 3D assembly is added in Anatomy." aria-label="Rotate unavailable for static reference" disabled><RotateCw size={13} /></button>
          <button type="button" className="tool-btn" aria-label="Zoom in" onClick={() => setZoom((value) => Math.min(1.8, value + 0.1))}><Plus size={13} /></button>
          <button type="button" className="tool-btn" aria-label="Zoom out" onClick={() => setZoom((value) => Math.max(0.8, value - 0.1))}><Minus size={13} /></button>
          <button type="button" className="tool-btn" aria-label="Pan image left" onClick={() => updatePan(-12, 0)}><ArrowLeft size={13} /></button>
          <button type="button" className="tool-btn" aria-label="Pan image right" onClick={() => updatePan(12, 0)}><ArrowRight size={13} /></button>
          <button type="button" className="tool-btn" aria-label="Pan image up" onClick={() => updatePan(0, -12)}><ArrowUp size={13} /></button>
          <button type="button" className="tool-btn" aria-label="Pan image down" onClick={() => updatePan(0, 12)}><ArrowDown size={13} /></button>
          <button type="button" className="tool-btn" aria-label="Reset preview view" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); setShowDimensions(false); }}><RotateCcw size={13} /></button>
        </span>
        <span className="preview-tool-cluster">
          <button type="button" className={"tool-btn" + (showDimensions ? " preview-tool-active" : "")} aria-label="Toggle product dimensions" aria-pressed={showDimensions} onClick={() => setShowDimensions((value) => !value)}><Ruler size={13} /></button>
          <button type="button" className="tool-btn" aria-label="Upload product or packaging image" title="Upload a local reference image" onClick={() => inputRef.current?.click()}><ImagePlus size={13} /></button>
          <button type="button" className="tool-btn" aria-label={fullscreen ? "Exit fullscreen preview" : "Fullscreen preview"} onClick={() => void toggleFullscreen()}><Expand size={13} /></button>
        </span>
      </div>
      <p className="preview-disclosure">Photographic concept reference · This image is not an interactive model or evidence of validated performance.</p>
    </section>
  );
}
