import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { templates } from "@/lib/templates";

export function TemplatesBrowser() {
  return (
    <div className="page-content">
      <header className="page-heading">
        <div>
          <p className="eyebrow"><span className="eyebrow-dot" /> Project library</p>
          <h1 className="page-title">Templates</h1>
          <p className="page-description">Start a packaging brief from a practical product and material preset.</p>
        </div>
        <Link href="/projects/new" className="secondary-btn"><ArrowUpRight size={14} /> Start from scratch</Link>
      </header>
      <div className="template-browser-grid">
        {templates.map((template) => (
          <article className="template-browser-card" key={template.id}>
            <Image
              className="template-browser-image"
              src={template.image.src}
              alt={template.image.alt}
              width={800}
              height={533}
              sizes="(max-width: 680px) 95vw, (max-width: 1000px) 46vw, 31vw"
              style={{ objectPosition: template.image.position }}
            />
            <div className="template-browser-content">
              <h2>{template.name}</h2>
              <p>{template.description}</p>
              <div className="template-tags">
                <span className="badge">{template.category}</span>
                {template.tags.slice(0, 2).map((tag) => <span className="badge" key={tag}>{tag}</span>)}
              </div>
              <Link className="primary-btn" href={"/projects/new?template=" + encodeURIComponent(template.id)}>
                Use template <ArrowRight size={13} />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
