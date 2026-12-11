import { ToolMark } from "./Brand";
import { TOOL_LABELS } from "./UsageChart";

type ToolFilterProps = {
  tools: string[];
  value: string | null;
  onChange: (tool: string | null) => void;
  allLabel: string;
  ariaLabel: string;
};

/** Segmented chips: "All" plus one per tool. */
export function ToolFilter({ tools, value, onChange, allLabel, ariaLabel }: ToolFilterProps) {
  return (
    <div className="segmented" role="group" aria-label={ariaLabel} data-tour="tools">
      <button
        type="button"
        className={`seg-btn ${value === null ? "seg-btn-active" : ""}`}
        onClick={() => onChange(null)}
      >
        {allLabel}
      </button>
      {tools.map((tool) => (
        <button
          key={tool}
          type="button"
          className={`seg-btn ${value === tool ? "seg-btn-active" : ""}`}
          onClick={() => onChange(tool)}
        >
          <ToolMark tool={tool} />
          {TOOL_LABELS[tool] ?? tool}
        </button>
      ))}
    </div>
  );
}
