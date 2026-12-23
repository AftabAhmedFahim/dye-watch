"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { DHAKA_AREA } from "@/lib/types";
import {
  isInsideDhaka,
  PinPickerMap,
  type PinCoords,
} from "./pin-picker-map";
import { shrinkPhoto, type ShrunkPhoto } from "./resize-photo";

const MAX_NOTE_LENGTH = 300;

const reportFormSchema = z.object({
  lat: z
    .number("Put a pin on the map to show the place.")
    .min(DHAKA_AREA.minLat, "The pin must be inside the Dhaka area.")
    .max(DHAKA_AREA.maxLat, "The pin must be inside the Dhaka area."),
  lng: z
    .number("Put a pin on the map to show the place.")
    .min(DHAKA_AREA.minLng, "The pin must be inside the Dhaka area.")
    .max(DHAKA_AREA.maxLng, "The pin must be inside the Dhaka area."),
  takenAt: z
    .string()
    .min(1, "Choose the date and time of the photo.")
    .refine(
      (value) => !Number.isNaN(new Date(value).getTime()),
      "Choose a valid date and time.",
    ),
  note: z
    .string()
    .max(
      MAX_NOTE_LENGTH,
      `The note can have up to ${MAX_NOTE_LENGTH} characters.`,
    ),
  isAdult: z.literal(true, {
    error: "Confirm that you are 18 or older before sending.",
  }),
});

const apiSuccessSchema = z.object({
  id: z.string(),
  ai_status: z.enum(["done", "failed"]).optional(),
});

const apiErrorSchema = z.object({
  error: z.string(),
});

function formatLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatKilobytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type SubmitSuccess = {
  id: string;
  aiStatus: "done" | "failed";
};

export function ReportForm({ defaultTakenAt }: { defaultTakenAt: string }) {
  const cameraInputId = useId();
  const galleryInputId = useId();
  const timeInputId = useId();
  const noteInputId = useId();
  const adultInputId = useId();

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  const [photo, setPhoto] = useState<ShrunkPhoto | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [pin, setPin] = useState<PinCoords | null>(null);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const [takenAt, setTakenAt] = useState(defaultTakenAt);
  const [note, setNote] = useState("");
  const [isAdult, setIsAdult] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmitSuccess | null>(null);

  // Clean up preview object URLs when replaced or unmounted.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset input value so selecting the same file again triggers onChange.
    event.target.value = "";
    if (!file) return;

    setPhotoError(null);
    setSubmitError(null);
    setPhotoBusy(true);

    try {
      const shrunk = await shrinkPhoto(file);
      const nextPreview = URL.createObjectURL(shrunk.file);
      setPhoto(shrunk);
      setPreviewUrl(nextPreview);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not open this photo. Please try another.";
      setPhotoError(message);
    } finally {
      setPhotoBusy(false);
    }
  }

  function removePhoto() {
    setPhoto(null);
    setPreviewUrl(null);
    setPhotoError(null);
  }

  function handlePinChange(coords: PinCoords) {
    setPin(coords);
    setSubmitError(null);
    if (!isInsideDhaka(coords)) {
      setLocationNote(
        "This pin is outside the Dhaka area. Tap along the Buriganga river.",
      );
    } else {
      setLocationNote(null);
    }
  }

  function handleUseMyLocation() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocationNote(
        "Your browser cannot share location. Tap the map to drop a pin.",
      );
      return;
    }

    setLocating(true);
    setLocationNote(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const coords: PinCoords = {
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        };

        if (!isInsideDhaka(coords)) {
          setLocationNote(
            "Your location is outside the Dhaka area. Tap the map to drop a pin along the river.",
          );
          return;
        }

        setPin(coords);
        setLocationNote("Location added. You can drag the pin to adjust it.");
      },
      () => {
        setLocating(false);
        setLocationNote(
          "Location was not shared. Tap the map to drop a pin instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    if (photoBusy) {
      setSubmitError("Please wait while the photo finishes shrinking.");
      return;
    }
    if (!photo) {
      setSubmitError("Add a photo before sending.");
      return;
    }
    if (!pin) {
      setSubmitError("Put a pin on the map to show the place.");
      return;
    }

    const parsed = reportFormSchema.safeParse({
      lat: pin.lat,
      lng: pin.lng,
      takenAt,
      note,
      isAdult,
    });

    if (!parsed.success) {
      setSubmitError(
        parsed.error.issues[0]?.message ?? "Please check the form and try again.",
      );
      return;
    }

    const takenAtIso = new Date(parsed.data.takenAt).toISOString();

    const body = new FormData();
    body.set("photo", photo.file, photo.file.name);
    body.set("lat", String(parsed.data.lat));
    body.set("lng", String(parsed.data.lng));
    body.set("taken_at", takenAtIso);
    body.set("note", parsed.data.note.trim());

    setSubmitting(true);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        body,
      });

      const rawJson: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const parsedError = apiErrorSchema.safeParse(rawJson);
        setSubmitError(
          parsedError.success
            ? parsedError.data.error
            : "Could not save. Please try again.",
        );
        return;
      }

      const parsedSuccess = apiSuccessSchema.safeParse(rawJson);
      setSubmitted({
        id: parsedSuccess.success ? parsedSuccess.data.id : "",
        aiStatus:
          parsedSuccess.success && parsedSuccess.data.ai_status === "failed"
            ? "failed"
            : "done",
      });
    } catch {
      // Keep everything the user filled in so they can retry.
      setSubmitError("Could not save. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetForAnotherReport() {
    setSubmitted(null);
    setSubmitError(null);
    setPhoto(null);
    setPreviewUrl(null);
    setPhotoError(null);
    setPin(null);
    setLocationNote(null);
    setNote("");
    setTakenAt(formatLocalDateTimeInput(new Date()));
  }

  if (submitted) {
    return (
      <div
        role="status"
        className="rounded-lg border border-river/40 bg-white p-6"
      >
        <p className="text-lg font-bold text-river">
          {submitted.aiStatus === "failed"
            ? "Report saved. A person will label it."
            : "Report saved. A person will check it before it appears on the map."}
        </p>
        {submitted.aiStatus === "failed" && (
          <p className="mt-2 text-sm text-ink">
            A person will check it before it appears on the map.
          </p>
        )}
        <p className="mt-2 text-sm text-muted">
          Thank you for helping record suspected wastewater along the river.
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={resetForAnotherReport}
            className="min-h-12 rounded-lg bg-river px-5 text-sm font-semibold text-white hover:opacity-95"
          >
            Send another report
          </button>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-lg border border-line bg-paper px-5 text-sm font-semibold text-ink hover:bg-line/40"
          >
            Back to map
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <section
        aria-label="Safety rules"
        className="rounded-lg border border-river/30 bg-white p-4"
      >
        <h2 className="text-base font-bold text-ink">Stay safe first</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
          <li>Take photos from public places only (bridges, roads, ghats).</li>
          <li>Stay away from factory property.</li>
          <li>Don&apos;t photograph faces or number plates.</li>
          <li>Don&apos;t touch the water.</li>
        </ul>
      </section>

      <section className="rounded-lg border border-line bg-white p-4 space-y-3">
        <div>
          <h2 className="text-base font-bold text-ink">1. Photo</h2>
          <p className="mt-0.5 text-sm text-muted">
            Shrunk to 1600 px in your browser. Camera and GPS data are removed
            before saving.
          </p>
        </div>

        <input
          ref={cameraRef}
          id={cameraInputId}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="sr-only"
        />
        <input
          ref={galleryRef}
          id={galleryInputId}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="sr-only"
        />

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            disabled={photoBusy || submitting}
            className="min-h-12 rounded-lg bg-river px-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            Take photo
          </button>
          <button
            type="button"
            onClick={() => galleryRef.current?.click()}
            disabled={photoBusy || submitting}
            className="min-h-12 rounded-lg border border-line bg-paper px-3 text-sm font-semibold text-ink hover:bg-line/40 disabled:opacity-60"
          >
            Choose photo
          </button>
        </div>

        {photoBusy && (
          <p className="text-sm text-muted" role="status">
            Shrinking photo to 1600 px...
          </p>
        )}

        {photoError && (
          <p className="text-sm font-medium text-alert" role="alert">
            {photoError}
          </p>
        )}

        {photo && previewUrl && (
          <div className="space-y-2 pt-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Preview of the photo you chose"
              className="max-h-72 w-full rounded-lg border border-line bg-paper object-contain"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>
                Ready to send ({photo.width} × {photo.height} px,{" "}
                {formatKilobytes(photo.bytes)})
              </span>
              <button
                type="button"
                onClick={removePhoto}
                disabled={submitting}
                className="min-h-10 rounded-md border border-line px-3 font-medium text-ink hover:bg-paper"
              >
                Remove photo
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-lg border border-line bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-ink">2. Place</h2>
            <p className="mt-0.5 text-sm text-muted">
              Drop a pin on the map where you saw the water.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating || submitting}
              className="min-h-11 rounded-lg border border-line bg-paper px-3.5 text-sm font-medium text-ink hover:bg-line/40 disabled:opacity-60"
            >
              {locating ? "Finding location..." : "Use my location (optional)"}
            </button>
            {pin && (
              <button
                type="button"
                onClick={() => {
                  setPin(null);
                  setLocationNote(null);
                }}
                disabled={submitting}
                className="min-h-11 rounded-lg border border-line bg-white px-3 text-sm text-muted hover:bg-paper"
              >
                Clear pin
              </button>
            )}
          </div>
        </div>

        <PinPickerMap pin={pin} onChange={handlePinChange} />

        {pin ? (
          <p className="text-sm font-medium text-river">
            Pin set: {pin.lat.toFixed(4)}, {pin.lng.toFixed(4)}
          </p>
        ) : (
          <p className="text-sm text-muted">No pin set yet.</p>
        )}

        {locationNote && (
          <p className="text-sm text-muted" role="status">
            {locationNote}
          </p>
        )}
      </section>

      <section className="rounded-lg border border-line bg-white p-4 space-y-4">
        <div>
          <label
            htmlFor={timeInputId}
            className="block text-base font-bold text-ink"
          >
            3. Time of photo
          </label>
          <p className="mt-0.5 text-sm text-muted">
            Set to now by default. Change it if you took the photo earlier.
          </p>
          <input
            id={timeInputId}
            type="datetime-local"
            value={takenAt}
            onChange={(e) => {
              setTakenAt(e.target.value);
              setSubmitError(null);
            }}
            required
            className="mt-2 min-h-12 w-full rounded-lg border border-line bg-white px-3 text-base text-ink"
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor={noteInputId}
              className="block text-base font-bold text-ink"
            >
              4. Note (optional)
            </label>
            <span className="text-xs text-muted">
              {note.length} / {MAX_NOTE_LENGTH}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-muted">
            Only reviewers see this. Never shown in public. Do not write factory
            or person names.
          </p>
          <textarea
            id={noteInputId}
            rows={3}
            maxLength={MAX_NOTE_LENGTH}
            value={note}
            onChange={(e) => {
              setNote(e.target.value.slice(0, MAX_NOTE_LENGTH));
              setSubmitError(null);
            }}
            placeholder="Example: Dark purple water near the bridge stairs."
            className="mt-2 w-full rounded-lg border border-line bg-white p-3 text-base text-ink"
          />
        </div>
      </section>

      <section className="rounded-lg border border-line bg-white p-4">
        <label
          htmlFor={adultInputId}
          className="flex min-h-11 cursor-pointer items-start gap-3"
        >
          <input
            id={adultInputId}
            type="checkbox"
            checked={isAdult}
            onChange={(e) => {
              setIsAdult(e.target.checked);
              setSubmitError(null);
            }}
            className="mt-1 h-5 w-5 shrink-0 accent-river"
          />
          <span className="text-sm text-ink">
            <strong>I am 18 or older.</strong> I took this photo from a public
            place and followed the safety rules above.
          </span>
        </label>
      </section>

      {submitError && (
        <div
          role="alert"
          className="rounded-lg border border-alert bg-alert/10 px-4 py-3 text-sm font-medium text-alert"
        >
          {submitError}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || photoBusy}
        className="min-h-12 w-full rounded-lg bg-river px-5 text-base font-semibold text-white hover:opacity-95 disabled:opacity-60"
      >
        {submitting ? "Sending report..." : "Send report"}
      </button>
    </form>
  );
}
