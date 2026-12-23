"use client";

import { useState } from "react";
import { CONFIDENCE_LEVELS, FOAM_LEVELS, WATER_COLOURS, type AiLabels } from "@/lib/labels";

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
    <div className="mt-5 border-t border-slate-200 pt-4">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 font-semibold">Reviewer labels</legend>
        <label className="text-sm">Water scene<select required className="mt-1 block w-full rounded border p-2" value={waterScene === null ? "" : String(waterScene)} onChange={(e) => setWaterScene(e.target.value === "" ? null : e.target.value === "true")}><option value="">Choose</option><option value="true">Yes</option><option value="false">No</option></select></label>
        <label className="text-sm">Person visible<select required className="mt-1 block w-full rounded border p-2" value={peopleVisible === null ? "" : String(peopleVisible)} onChange={(e) => setPeopleVisible(e.target.value === "" ? null : e.target.value === "true")}><option value="">Check photo</option><option value="true">Yes</option><option value="false">No</option></select></label>
        <label className="text-sm">Water colour<select required className="mt-1 block w-full rounded border p-2" value={colourChosen ? labels.water_colour : ""} onChange={(e) => { setColourChosen(true); setLabels({ ...labels, water_colour: e.target.value as AiLabels["water_colour"] }); }}><option value="">Choose</option>{WATER_COLOURS.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="text-sm">Foam<select required className="mt-1 block w-full rounded border p-2" value={foamChosen ? labels.foam : ""} onChange={(e) => { setFoamChosen(true); setLabels({ ...labels, foam: e.target.value as AiLabels["foam"] }); }}><option value="">Choose</option>{FOAM_LEVELS.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="text-sm">Outlet visible<select required className="mt-1 block w-full rounded border p-2" value={outletChosen ? String(labels.outlet_visible) : ""} onChange={(e) => { setOutletChosen(true); setLabels({ ...labels, outlet_visible: e.target.value === "cannot_tell" ? "cannot_tell" : e.target.value === "true" }); }}><option value="">Choose</option><option value="cannot_tell">cannot_tell</option><option value="true">true</option><option value="false">false</option></select></label>
        <label className="text-sm">Confidence<select required className="mt-1 block w-full rounded border p-2" value={confidenceChosen ? labels.confidence : ""} onChange={(e) => { setConfidenceChosen(true); setLabels({ ...labels, confidence: e.target.value as AiLabels["confidence"] }); }}><option value="">Choose</option>{CONFIDENCE_LEVELS.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="text-sm sm:col-span-2">Reason<textarea required maxLength={500} className="mt-1 block min-h-16 w-full rounded border p-2" value={labels.reason} onChange={(e) => setLabels({ ...labels, reason: e.target.value })} /></label>
      </fieldset>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Outlet<select disabled={newOutlet || outlets.length === 0} className="mt-1 block w-full rounded border p-2" value={outletId} onChange={(e) => setOutletId(e.target.value)}><option value="">Choose outlet</option>{outlets.map((outlet) => <option key={outlet.id} value={outlet.id}>{outlet.code}</option>)}</select></label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" checked={newOutlet} onChange={(e) => setNewOutlet(e.target.checked)} /> Create new outlet{nextOutletCode ? ` (${nextOutletCode})` : " with next code"}</label>
      </div>
      {peopleVisible && <p className="mt-3 rounded bg-red-50 p-3 text-sm text-red-900">Approval is blocked because a person is visible. Cropping is not available yet; reject this report.</p>}
      {message && <p role="alert" className="mt-3 text-sm text-red-800">{message}</p>}
      <div className="mt-4 flex gap-3">
        <button disabled={busy || peopleVisible === true} onClick={() => void submit("approve")} className="rounded bg-emerald-800 px-4 py-2 font-medium text-white disabled:opacity-50">Approve</button>
        <button disabled={busy} onClick={() => void submit("reject")} className="rounded border border-red-700 px-4 py-2 font-medium text-red-800 disabled:opacity-50">Reject</button>
      </div>
    </div>
  );
}
