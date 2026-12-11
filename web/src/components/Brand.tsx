import type { ReactNode } from "react";
import type { Brand, Glyph } from "../brands";
import { brandOfModel, brandOfTool } from "../brands";
import "../brands.css";

// Simple shapes of our own in the maker's colour, not the makers' logos.
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const GLYPHS: Record<Glyph, ReactNode> = {
  spark: <path d="M8 1.5v13M2.4 4.7l11.2 6.6M2.4 11.3l11.2-6.6" {...stroke} strokeWidth={2} />,
  prompt: <path d="M3 4.5l4 3.5-4 3.5M8.5 12h4.5" {...stroke} strokeWidth={2} />,
  peak: <path d="M2 13L8 2.5 14 13M5 9.5h6" {...stroke} strokeWidth={2} />,
  slash: <><circle cx="8" cy="8" r="5" {...stroke} strokeWidth={1.8} /><path d="M3.5 12.5l9-9" {...stroke} strokeWidth={1.8} /></>,
  diamond: <path d="M8 1.8l5.4 6.2L8 14.2 2.6 8z M8 1.8v12.4" {...stroke} strokeWidth={1.6} />,
  // A whale swimming to the right, tail up on the left, a little spout.
  whale: (
    <>
      <path d="M1.2 6.2c.9-.1 1.7.4 2 1.2.9-1.7 2.8-2.7 5-2.7 2.4 0 4.3 1.1 5.3 3 .3.6.3 1.4-.1 2-.7 1.2-2.2 1.9-4.2 1.9H5.6C3.7 11.6 2.3 10.6 2 9c-.9-.2-1.5-1-1.5-1.9 0-.4.2-.8.7-.9z" fill="currentColor" />
      <circle cx="11.2" cy="7.6" r=".7" fill="#fff" />
      <path d="M8.2 3.8c0-1 .5-1.7 1.4-2M8.2 3.8c0-1-.5-1.7-1.4-2" {...stroke} strokeWidth={1.2} />
    </>
  ),
  moon: <path d="M12.6 10.3A5.8 5.8 0 0 1 5.7 3.4a5.8 5.8 0 1 0 6.9 6.9z" fill="currentColor" />,
  eye: <><path d="M1 8c2-3.4 4.3-5 7-5s5 1.6 7 5c-2 3.4-4.3 5-7 5S3 11.4 1 8z" {...stroke} strokeWidth={1.6} /><circle cx="8" cy="8" r="2.2" fill="currentColor" /></>,
  wave: <path d="M2 12.5V4.5l3 4.5 3-4.5 3 4.5 3-4.5v8" {...stroke} strokeWidth={1.8} />,
  penguin: (
    <>
      <path d="M8 1.7c-2 0-3.3 1.5-3.3 3.4 0 .8.2 1.4.5 1.9C4 8 3 10.2 2.6 12.3c-.1.7.4 1.1 1 .9.6-.2 1.2-.7 1.7-1.3.8 1 1.7 1.3 2.7 1.3s1.9-.3 2.7-1.3c.5.6 1.1 1.1 1.7 1.3.6.2 1.1-.2 1-.9C13 10.2 12 8 10.8 7c.3-.5.5-1.1.5-1.9 0-1.9-1.3-3.4-3.3-3.4z" fill="currentColor" />
      <ellipse cx="8" cy="9.6" rx="2.2" ry="3" fill="#fff" opacity=".85" />
      <circle cx="6.9" cy="4.8" r=".6" fill="#fff" /><circle cx="9.1" cy="4.8" r=".6" fill="#fff" />
    </>
  ),
  zed: <path d="M3.5 4h9l-9 8h9" {...stroke} strokeWidth={2} />,
  hexa: <><path d="M8 1.6l5.5 3.2v6.4L8 14.4 2.5 11.2V4.8z" {...stroke} strokeWidth={1.6} /><path d="M8 5.2l2.4 1.4v2.8L8 10.8 5.6 9.4V6.6z" fill="currentColor" /></>,
  blocks: (
    <>
      {[[2, 2], [2, 6.5], [2, 11], [11, 2], [11, 6.5], [11, 11], [6.5, 6.5]].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="3" height="3" rx=".4" fill="currentColor" />
      ))}
    </>
  ),
  loop: <path d="M4.6 10.6c-1.9 0-3.1-1.2-3.1-2.6s1.2-2.6 3.1-2.6c3.6 0 3.7 5.2 6.8 5.2 1.9 0 3.1-1.2 3.1-2.6s-1.2-2.6-3.1-2.6c-3.1 0-3.2 5.2-6.8 5.2z" {...stroke} strokeWidth={1.6} />,
  smile: <><path d="M2.5 9.5c3.2 2.6 7.8 2.6 11 0" {...stroke} strokeWidth={1.8} /><path d="M11.6 8.6l2 .8-.7 2" {...stroke} strokeWidth={1.6} /></>,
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
  if (!b) {
    return (
      <span className="maker-name">
        <Placeholder name={label} />
        {label}
      </span>
    );
  }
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
  if (!b) {
    return (
      <span className="maker-name">
        <Placeholder name={author ?? model} />
        {text}
      </span>
    );
  }
  return (
    <span className="maker-name">
      <BrandMark brand={b} />
      <Ext href={b.url} label={b.name}>{text}</Ext>
    </span>
  );
}

/** For a maker we do not know: a neutral square with the first letter, so a row never looks empty. */
function Placeholder({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <span className="maker-mark maker-ph" style={{ width: size, height: size, fontSize: size * 0.56 }} aria-hidden="true">
      {name.replace(/[^\p{L}\p{N}]/gu, "").charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** Only the mark, for buttons and chips where the name sits next to it already. */
export function ToolMark({ tool }: { tool: string }) {
  const b = brandOfTool(tool);
  return b ? <BrandMark brand={b.brand} size={16} /> : <Placeholder name={tool} size={16} />;
}
