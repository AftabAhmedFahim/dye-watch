"use client";

import { useState } from "react";
import {
  CONFIDENCE_LEVELS,
  FOAM_LEVELS,
  FOAM_TEXT,
  WATER_COLOURS,
  WATER_COLOUR_TEXT,
  type AiLabels,
  type ConfidenceLevel,
} from "@/lib/labels";

const CONFIDENCE_TEXT: Record<ConfidenceLevel, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

type Outlet = { id: string; code: string };

export function ReviewControls({ reportId, outlets, nextOutletCode, initialLabels }: {
  reportId: string;
  outlets: Outlet[];
  nextOutletCode?: string;
  initialLabels: AiLabels | null;
}) {
  const [labels, setLabels] = useState<AiLabels>(initialLabels ?? {
    is_water_scene: false,
    water_colour: "cannot_tell",
    foam: "cannot_tell",
    outlet_visible: "cannot_tell",
    people_visible: false,
    confidence: "low",
    reason: "",
  });
  const [peopleVisible, setPeopleVisible] = useState<boolean | null>(initialLabels?.people_visible ?? null);
  const [waterScene, setWaterScene] = useState<boolean | null>(initialLabels?.is_water_scene ?? null);
  const [colourChosen, setColourChosen] = useState(Boolean(initialLabels));
  const [foamChosen, setFoamChosen] = useState(Boolean(initialLabels));
  const [outletChosen, setOutletChosen] = useState(Boolean(initialLabels));
  const [confidenceChosen, setConfidenceChosen] = useState(Boolean(initialLabels));
  const [outletId, setOutletId] = useState(outlets[0]?.id ?? "");
  const [newOutlet, setNewOutlet] = useState(outlets.length === 0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(action: "approve" | "reject") {
    setBusy(true);
    setMessage("");
    if (action === "approve") {
      if (peopleVisible === true) {
        setMessage("Approval is blocked because a person is visible. Cropping is not available yet; reject this report.");
        setBusy(false);
        return;
      }
      if (peopleVisible === null || waterScene === null || !colourChosen || !foamChosen || !outletChosen || !confidenceChosen || !labels.reason.trim()) {
        setMessage("Complete every label before approval, including whether a person is visible.");
        setBusy(false);
        return;
      }
      if (!newOutlet && !outletId) {
        setMessage("Choose an existing outlet or select creating a new outlet code.");
        setBusy(false);
        return;
      }
    }
    const finalLabels = { ...labels, people_visible: peopleVisible ?? false, is_water_scene: waterScene ?? false };
    const body = action === "reject"
      ? { action }
      : { action, final_labels: finalLabels, ...(newOutlet ? { new_outlet: true } : { outlet_id: outletId }) };
    try {
      const response = await fetch(`/api/review/${reportId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save this review.");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save this review.");
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 border-t border-line pt-4">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-bold">Reviewer labels</legend>
        <label className="text-sm">Water scene<select required className="field mt-1" value={waterScene === null ? "" : String(waterScene)} onChange={(e) => setWaterScene(e.target.value === "" ? null : e.target.value === "true")}><option value="">Choose</option><option value="true">Yes</option><option value="false">No</option></select></label>
        <label className="text-sm">Person visible<select required className="field mt-1" value={peopleVisible === null ? "" : String(peopleVisible)} onChange={(e) => setPeopleVisible(e.target.value === "" ? null : e.target.value === "true")}><option value="">Check photo</option><option value="true">Yes</option><option value="false">No</option></select></label>
        <label className="text-sm">Water colour<select required className="field mt-1" value={colourChosen ? labels.water_colour : ""} onChange={(e) => { setColourChosen(true); setLabels({ ...labels, water_colour: e.target.value as AiLabels["water_colour"] }); }}><option value="">Choose</option>{WATER_COLOURS.map((v) => <option key={v} value={v}>{WATER_COLOUR_TEXT[v]}</option>)}</select></label>
        <label className="text-sm">Foam<select required className="field mt-1" value={foamChosen ? labels.foam : ""} onChange={(e) => { setFoamChosen(true); setLabels({ ...labels, foam: e.target.value as AiLabels["foam"] }); }}><option value="">Choose</option>{FOAM_LEVELS.map((v) => <option key={v} value={v}>{FOAM_TEXT[v]}</option>)}</select></label>
        <label className="text-sm">Outlet visible<select required className="field mt-1" value={outletChosen ? String(labels.outlet_visible) : ""} onChange={(e) => { setOutletChosen(true); setLabels({ ...labels, outlet_visible: e.target.value === "cannot_tell" ? "cannot_tell" : e.target.value === "true" }); }}><option value="">Choose</option><option value="cannot_tell">Cannot tell</option><option value="true">Yes</option><option value="false">No</option></select></label>
        <label className="text-sm">Confidence<select required className="field mt-1" value={confidenceChosen ? labels.confidence : ""} onChange={(e) => { setConfidenceChosen(true); setLabels({ ...labels, confidence: e.target.value as AiLabels["confidence"] }); }}><option value="">Choose</option>{CONFIDENCE_LEVELS.map((v) => <option key={v} value={v}>{CONFIDENCE_TEXT[v]}</option>)}</select></label>
        <label className="text-sm sm:col-span-2">Reason<textarea required maxLength={500} className="field mt-1 min-h-20" value={labels.reason} onChange={(e) => setLabels({ ...labels, reason: e.target.value })} /></label>
      </fieldset>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Outlet<select disabled={newOutlet || outlets.length === 0} className="field mt-1" value={outletId} onChange={(e) => setOutletId(e.target.value)}><option value="">Choose outlet</option>{outlets.map((outlet) => <option key={outlet.id} value={outlet.id}>{outlet.code}</option>)}</select></label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end text-sm"><input type="checkbox" className="h-5 w-5 shrink-0 accent-river" checked={newOutlet} onChange={(e) => setNewOutlet(e.target.checked)} /> Create new outlet{nextOutletCode ? ` (${nextOutletCode})` : " with next code"}</label>
      </div>
      {peopleVisible && <p className="notice-alert mt-4">Approval is blocked because a person is visible. Cropping is not available yet; reject this report.</p>}
      {message && <p role="alert" className="notice-alert mt-4">{message}</p>}
      <div className="mt-4 flex gap-3">
        <button disabled={busy || peopleVisible === true} onClick={() => void submit("approve")} className="btn btn-primary min-w-28">Approve</button>
        <button disabled={busy} onClick={() => void submit("reject")} className="btn btn-secondary min-w-28">Reject</button>
      </div>
    </div>
  );
}
