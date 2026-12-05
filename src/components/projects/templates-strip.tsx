import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { templates } from "@/lib/templates";

export function TemplatesStrip() {
  return (
    <section className="template-section" aria-label="Project templates">
      <div className="template-heading">
        <div>
          <h2 className="panel-heading">Start with a template</h2>
          <p className="subtle-copy" style={{ margin: "4px 0 0" }}>Build a project around a packaging type.</p>
        </div>
        <Link href="/templates" className="tool-btn">
          Browse templates <ArrowRight size={13} />
        </Link>
      </div>
      <div className="template-grid">
        {templates.map((template) => (
          <Link
            href={"/projects/new?template=" + encodeURIComponent(template.id)}
            className="template-card"
            key={template.id}
          >
            <div className="template-thumb">
              <Image src={template.image.src} alt="" width={90} height={84} />
            </div>
            <div style={{ minWidth: 0 }}>
              <strong>{template.name}</strong>
              <span>{template.shortDescription}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
