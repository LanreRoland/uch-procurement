"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

export default function RequirementBuilder() {
  const [rows, setRows] = useState([0, 1, 2]);
  return (
    <div className="space-y-4">
      {rows.map((key, index) => (
        <div key={key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-800">Requirement {index + 1}</p>
            {rows.length > 1 && <button type="button" onClick={() => setRows((value) => value.filter((item) => item !== key))} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700" aria-label={`Remove requirement ${index + 1}`}><Trash2 size={16} /></button>}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div><label className="form-label" htmlFor={`requirement-${key}`}>Document or requirement name</label><input id={`requirement-${key}`} name="requirement_title" className="form-input" required placeholder="e.g. Tax clearance certificate" /></div>
            <div><label className="form-label" htmlFor={`description-${key}`}>Guidance for contractors</label><input id={`description-${key}`} name="requirement_description" className="form-input" placeholder="Validity period or special instructions" /></div>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => setRows((value) => [...value, Math.max(...value) + 1])} className="btn-secondary"><Plus size={16} /> Add requirement</button>
    </div>
  );
}
