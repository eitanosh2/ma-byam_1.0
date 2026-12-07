import { useId, useState } from "react";
import { Icon } from "@/components/shared/Svg";
import { useT } from "@/lib/app";
import { cn } from "@/lib/utils";
import "@/components/profile/profile.css";

/** Text field in the profile/questionnaire grammar (legacy pfTextFieldHtml). */
export function TextField({ label, value, onChange, maxLength, placeholder, id, describedBy, invalid }:
  { label: string; value: string; onChange: (v: string) => void; maxLength?: number; placeholder?: string; id?: string; describedBy?: string; invalid?: boolean }) {
  const auto = useId(); const fid = id || auto;
  return (
    <div className="pf-field">
      <label className="pf-field-label" htmlFor={fid}>{label}</label>
      <input type="text" className="pf-input" id={fid} value={value} maxLength={maxLength} placeholder={placeholder}
        aria-describedby={describedBy} aria-invalid={invalid || undefined} onChange={e => onChange(e.target.value)} />
    </div>
  );
}

/** Select with a drawn caret instead of the platform arrow (legacy pfSelectHtml). */
export function SelectField({ label, options, value, onChange }:
  { label: string; options: string[]; value: string | null; onChange: (v: string) => void }) {
  const t = useT(); const id = useId();
  return (
    <div className="pf-field">
      <label className="pf-field-label" htmlFor={id}>{label}</label>
      <div className="pf-select-wrap">
        <select className={cn("pf-input", !value && "is-unset")} id={id} value={value || ""} onChange={e => onChange(e.target.value)}>
          <option value="">{t.selectPlaceholder}</option>
          {options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
        <Icon name="caretDown" className="pf-caret" />
      </div>
    </div>
  );
}

export function Chips({ options, selected, onToggle }: { options: string[]; selected: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="pf-chips">
      {options.map(opt => {
        const on = selected.includes(opt);
        return <button key={opt} type="button" className="pf-chip" aria-pressed={on} onClick={() => onToggle(opt)}>{on && <Icon name="check" />}{opt}</button>;
      })}
    </div>
  );
}

/** Topics the user typed themselves: dashed outline, drawn x (legacy pfCustomChipsHtml). */
export function CustomChips({ presetOptions, selected, onRemove }: { presetOptions: string[]; selected: string[]; onRemove: (v: string) => void }) {
  const custom = selected.filter(v => !presetOptions.includes(v));
  if (!custom.length) return null;
  return (
    <div className="pf-chips">
      {custom.map(v => <button key={v} type="button" className="pf-chip is-custom" aria-pressed="true" onClick={() => onRemove(v)}>{v}<Icon name="x" /></button>)}
    </div>
  );
}

/** "Add your own topic" input + plus button. */
export function AddTopic({ topics, onAdd, label, inputId }: { topics: string[]; onAdd: (v: string) => void; label?: string; inputId?: string }) {
  const t = useT(); const auto = useId(); const id = inputId || auto;
  const [v, setV] = useState("");
  const val = v.trim();
  const can = !!val && !topics.includes(val);
  const add = () => { if (!can) return; onAdd(val); setV(""); };
  return (
    <div className="pf-field">
      {label && <label className="pf-field-label" htmlFor={id}>{label}</label>}
      <div className="pf-add-row">
        <input type="text" className="pf-input" id={id} value={v} placeholder={t.addCustomTopicPlaceholder} aria-label={t.addTopicLabel}
          onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <button type="button" className="pf-add-btn" aria-label={t.addBtn} disabled={!can} onClick={add}><Icon name="plus" /></button>
      </div>
    </div>
  );
}
