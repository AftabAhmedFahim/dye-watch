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
    .number("Drop a pin to send this report.")
    .min(DHAKA_AREA.minLat, "The pin must be inside the Dhaka area.")
    .max(DHAKA_AREA.maxLat, "The pin must be inside the Dhaka area."),
  lng: z
    .number("Drop a pin to send this report.")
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
    error: "Tick the box to send this report.",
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

type FieldErrors = {
  photo?: string;
  pin?: string;
  takenAt?: string;
  note?: string;
  isAdult?: string;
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

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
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
    setFieldErrors((prev) => ({ ...prev, photo: undefined }));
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
    setFieldErrors((prev) => ({ ...prev, pin: undefined }));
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
        setFieldErrors((prev) => ({ ...prev, pin: undefined }));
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

    const nextErrors: FieldErrors = {};
    if (!photo) {
      nextErrors.photo = "Add a photo to send this report.";
    }
    if (!pin) {
      nextErrors.pin = "Drop a pin to send this report.";
    } else if (!isInsideDhaka(pin)) {
      nextErrors.pin = "The pin must be inside the Dhaka area.";
    }
    if (!takenAt || Number.isNaN(new Date(takenAt).getTime())) {
      nextErrors.takenAt = "Choose a valid date and time.";
    }
    if (note.length > MAX_NOTE_LENGTH) {
      nextErrors.note = `The note can have up to ${MAX_NOTE_LENGTH} characters.`;
    }
    if (!isAdult) {
      nextErrors.isAdult = "Tick the box to send this report.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    const parsed = reportFormSchema.safeParse({
      lat: pin!.lat,
      lng: pin!.lng,
      takenAt,
      note,
      isAdult,
    });

    if (!parsed.success) {
      setSubmitError(
        parsed.error.issues[0]?.message ??
          "Please check the form and try again.",
      );
      return;
    }

    setFieldErrors({});
    const takenAtIso = new Date(parsed.data.takenAt).toISOString();

    const body = new FormData();
    body.set("photo", photo!.file, photo!.file.name);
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
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      // Keep everything the user filled in so they can retry.
      setSubmitError("Could not save. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetForAnotherReport() {
    setSubmitted(null);
    setSubmitError(null);
    setFieldErrors({});
    setPhoto(null);
    setPreviewUrl(null);
    setPhotoError(null);
    setPin(null);
    setLocationNote(null);
    setNote("");
    setIsAdult(false);
    setTakenAt(formatLocalDateTimeInput(new Date()));
  }

  if (submitted) {
    return (
      <section
        role="status"
        className="flex flex-1 flex-col justify-center bg-hero pt-[72px]"
      >
        <div className="container-site py-20 sm:py-28">
          <div className="max-w-lg">
            <h1 className="text-[38px] font-extrabold leading-[1.06] tracking-[-0.03em] text-ink sm:text-[50px]">
              Report sent
            </h1>
            {submitted.aiStatus === "failed" && (
              <p className="mt-4 text-[16px] font-bold text-ink">
                Report saved. A person will label it.
              </p>
            )}
            <p className="mt-3 max-w-[38ch] text-[16px] leading-relaxed text-[#3a4a45]">
              A person will check it before it appears on the public map. Your
              name is never asked or shown.
            </p>
            <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row">
              <Link href="/" className="btn btn-primary px-7">
                Back to map
              </Link>
              <button
                type="button"
                onClick={resetForAnotherReport}
                className="btn btn-secondary px-7"
              >
                Send another report
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const displayedPhotoError = photoError ?? fieldErrors.photo;

  return (
    <div className="flex flex-col">
      {/* Top hero band with Stay safe first card */}
      <section className="bg-hero pt-[72px]">
        <div className="container-site pb-10 pt-6 lg:pb-14 lg:pt-8">
          <Link href="/" className="back-link">
            <span aria-hidden="true">←</span>
            <span className="underline underline-offset-4">Back to map</span>
          </Link>

          <div className="mt-5 grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <h1 className="text-[38px] font-extrabold leading-[1.06] tracking-[-0.03em] text-ink sm:text-[50px]">
                Send a report
              </h1>
              <p className="mt-3 max-w-[44ch] text-[15px] leading-relaxed text-[#3a4a45]">
                A person checks every report before it appears on the public
                map. Your name is never asked or shown.
              </p>
            </div>

            <aside
              aria-label="Safety rules"
              className="rounded-xl bg-ink p-6 text-white sm:p-7 lg:col-span-5 lg:col-start-8"
            >
              <h2 className="text-[18px] font-bold text-white">
                Stay safe first
              </h2>
              <ul className="mt-3.5 list-disc space-y-2 pl-5 text-[14px] leading-snug text-[#dce4df]">
                <li>
                  Take photos from public places only (bridges, roads, ghats).
                </li>
                <li>Stay away from factory property.</li>
                <li>Don&apos;t photograph faces or number plates.</li>
                <li>Don&apos;t touch the water.</li>
              </ul>
            </aside>
          </div>
        </div>
      </section>

      {/* Open editorial 2-column form body */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="container-site space-y-12 py-12 lg:space-y-14 lg:py-16"
      >
        {/* 1. Photo */}
        <section className="grid gap-4 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4">
            <h2 className="text-[18px] font-bold text-ink">1. Photo</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
              Shrunk to 1600 px in your browser. Camera and GPS data are removed
              before saving.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-7 lg:col-start-6">
            <input
              ref={cameraRef}
              id={cameraInputId}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only"
            />
            <input
              ref={galleryRef}
              id={galleryInputId}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only"
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                disabled={photoBusy || submitting}
                className="btn btn-primary min-h-[60px] text-[15px]"
              >
                Take photo
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                disabled={photoBusy || submitting}
                className="btn btn-secondary min-h-[60px] text-[15px]"
              >
                Choose photo
              </button>
            </div>

            {photoBusy && (
              <p className="text-sm text-muted" role="status">
                Shrinking photo to 1600 px...
              </p>
            )}

            {displayedPhotoError && (
              <p className="text-[13.5px] font-bold text-alert" role="alert">
                {displayedPhotoError}
              </p>
            )}

            {photo && previewUrl && (
              <div className="space-y-2.5 pt-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Preview of the photo you chose"
                  className="max-h-72 w-full rounded-xl border border-line bg-white object-contain"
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
                    className="btn btn-secondary min-h-10 px-4 text-xs"
                  >
                    Remove photo
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 2. Place */}
        <section className="grid gap-4 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4">
            <h2 className="text-[18px] font-bold text-ink">2. Place</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
              Drop a pin on the map where you saw the water.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={locating || submitting}
                className="btn btn-secondary min-h-11 px-4 text-[13.5px]"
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
                  className="btn btn-secondary min-h-11 px-4 text-[13.5px]"
                >
                  Clear pin
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2.5 lg:col-span-7 lg:col-start-6">
            <PinPickerMap pin={pin} onChange={handlePinChange} />

            {pin ? (
              <p className="text-[13.5px] font-bold tabular-nums text-ink">
                Pin set: {pin.lat.toFixed(4)}, {pin.lng.toFixed(4)}
              </p>
            ) : (
              <p className="text-[13.5px] font-bold text-ink">
                No pin set yet.
              </p>
            )}

            {fieldErrors.pin && (
              <p className="text-[13.5px] font-bold text-alert" role="alert">
                {fieldErrors.pin}
              </p>
            )}

            {locationNote && (
              <p className="text-[13px] text-muted" role="status">
                {locationNote}
              </p>
            )}
          </div>
        </section>

        {/* 3. Time of photo */}
        <section className="grid gap-4 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4">
            <label
              htmlFor={timeInputId}
              className="block text-[18px] font-bold text-ink"
            >
              3. Time of photo
            </label>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
              Set to now by default. Change it if you took the photo earlier.
            </p>
          </div>

          <div className="lg:col-span-7 lg:col-start-6">
            <input
              id={timeInputId}
              type="datetime-local"
              value={takenAt}
              onChange={(e) => {
                setTakenAt(e.target.value);
                setSubmitError(null);
                setFieldErrors((prev) => ({ ...prev, takenAt: undefined }));
              }}
              required
              className="field max-w-[360px]"
            />
            {fieldErrors.takenAt && (
              <p
                className="mt-2 text-[13.5px] font-bold text-alert"
                role="alert"
              >
                {fieldErrors.takenAt}
              </p>
            )}
          </div>
        </section>

        {/* 4. Note (optional) */}
        <section className="grid gap-4 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4">
            <label
              htmlFor={noteInputId}
              className="block text-[18px] font-bold text-ink"
            >
              4. Note (optional)
            </label>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
              Only reviewers see this. Never shown in public. Do not write
              factory or person names.
            </p>
          </div>

          <div className="lg:col-span-7 lg:col-start-6">
            <textarea
              id={noteInputId}
              rows={4}
              maxLength={MAX_NOTE_LENGTH}
              value={note}
              onChange={(e) => {
                setNote(e.target.value.slice(0, MAX_NOTE_LENGTH));
                setSubmitError(null);
                setFieldErrors((prev) => ({ ...prev, note: undefined }));
              }}
              placeholder="Example: Dark purple water near the bridge stairs."
              className="field"
            />
            <p className="mt-1.5 text-[12.5px] text-muted">
              {note.length} / {MAX_NOTE_LENGTH}
            </p>
            {fieldErrors.note && (
              <p
                className="mt-1.5 text-[13.5px] font-bold text-alert"
                role="alert"
              >
                {fieldErrors.note}
              </p>
            )}
          </div>
        </section>

        {/* 5. Confirm */}
        <section className="grid gap-4 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4">
            <h2 className="text-[18px] font-bold text-ink">5. Confirm</h2>
          </div>

          <div className="lg:col-span-7 lg:col-start-6">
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
                  setFieldErrors((prev) => ({ ...prev, isAdult: undefined }));
                }}
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-field accent-ink"
              />
              <span className="text-[14.5px] leading-snug text-ink">
                <strong>I am 18 or older.</strong> I took this photo from a
                public place and followed the safety rules above.
              </span>
            </label>

            {fieldErrors.isAdult && (
              <p
                className="mt-2 text-[13.5px] font-bold text-alert"
                role="alert"
              >
                {fieldErrors.isAdult}
              </p>
            )}

            {submitError && (
              <div role="alert" className="notice-alert mt-4">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || photoBusy}
              className="btn btn-primary mt-6 w-full py-3.5 text-[15px]"
            >
              {submitting ? "Sending report..." : "Send report"}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
