import type { ReactNode } from "react";
import type { Brand, Glyph } from "../brands";
import { brandOfModel, brandOfTool } from "../brands";
import "../brands.css";

// Simple shapes of our own in the maker's colour, not the makers' logos.
const GLYPHS: Record<Glyph, ReactNode> = {
  spark: <path d="M8 1.5v13M2.4 4.7l11.2 6.6M2.4 11.3l11.2-6.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />,
  prompt: <path d="M3 4.5l4 3.5-4 3.5M8.5 12h4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  peak: <path d="M2 13L8 2.5 14 13M5 9.5h6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  slash: <><circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M3.5 12.5l9-9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></>,
  diamond: <path d="M8 1.8l5.4 6.2L8 14.2 2.6 8z M8 1.8v12.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />,
  dot: <circle cx="8" cy="8" r="3.4" fill="currentColor" />,
};

/** A small rounded square with the maker's colour and shape. */
export function BrandMark({ brand, size = 18 }: { brand: Brand; size?: number }) {
  return (
    <span className="maker-mark" style={{ width: size, height: size, color: brand.color }} aria-hidden="true">
      <svg viewBox="0 0 16 16" width={size * 0.66} height={size * 0.66}>{GLYPHS[brand.glyph]}</svg>
    </span>
  );
}

const Ext = ({ href, label, children }: { href: string; label: string; children: ReactNode }) => (
  <a className="maker-link" href={href} target="_blank" rel="noopener noreferrer" title={label}>
    {children}
  </a>
);

/** Mark and name of a tool, the name linking to the tool's page. */
export function ToolName({ tool, label, link = true }: { tool: string; label: string; link?: boolean }) {
  const b = brandOfTool(tool);
  if (!b) return <span className="maker-name">{label}</span>;
  return (
    <span className="maker-name">
      <BrandMark brand={b.brand} />
      {link ? <Ext href={b.url} label={`${label} · ${b.brand.name}`}>{label}</Ext> : label}
    </span>
  );
}

/** Mark and name of a model, the name linking to its maker's page when we know the maker. */
export function ModelName({ model, author, label }: { model: string; author?: string; label?: string }) {
  const b = brandOfModel(model, author);
  const text = label ?? model;
  if (!b) return <span className="maker-name">{text}</span>;
  return (
    <span className="maker-name">
      <BrandMark brand={b} />
      <Ext href={b.url} label={b.name}>{text}</Ext>
    </span>
  );
}

/** Only the mark, for buttons and chips where the name sits next to it already. */
export function ToolMark({ tool }: { tool: string }) {
  const b = brandOfTool(tool);
  return b ? <BrandMark brand={b.brand} size={16} /> : null;
}
