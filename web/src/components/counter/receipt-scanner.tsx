"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, X, RotateCcw } from "lucide-react";
import { parseReceipt, type ReceiptRead } from "@/lib/domain/receipt";

type Phase = "camera" | "reading" | "check";

// point the camera at the receipt, we read the total. staff can still fix the number before giving points
export function ReceiptScanner({ onDone, onClose }: { onDone: (r: { bill: number; key: string | null }) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<Phase>("camera");
  const [camError, setCamError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [shot, setShot] = useState<string | null>(null);
  const [read, setRead] = useState<ReceiptRead | null>(null);
  const [bill, setBill] = useState("");

  // live back camera while we're on the camera step
  useEffect(() => {
    if (phase !== "camera") return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) video.current.srcObject = s;
      })
      .catch(() => setCamError("No camera here, or it’s blocked. Upload a photo of the receipt instead."));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [phase]);

  async function readImage(src: Blob | HTMLCanvasElement) {
    setPhase("reading");
    setProgress(0);
    // tesseract is big, only load it when someone actually scans
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng", 1, {
      logger: (m: { status: string; progress: number }) => m.status === "recognizing text" && setProgress(Math.round(m.progress * 100)),
    });
    const { data } = await worker.recognize(src);
    await worker.terminate();
    const r = parseReceipt(data.text);
    setRead(r);
    setBill(r.bill ? r.bill.toFixed(2) : "");
    setPhase("check");
  }

  function capture() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    setShot(c.toDataURL("image/jpeg", 0.8));
    readImage(c);
  }

  function upload(file: File) {
    setShot(URL.createObjectURL(file));
    readImage(file);
  }

  const billN = Number(bill.replace(/[$,\s]/g, ""));
  const edited = read?.bill != null && Math.abs(billN - read.bill) > 0.001;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-label="Scan receipt">
      <div className="flex w-full max-w-[520px] animate-rise flex-col gap-4 rounded-3xl bg-white p-5 shadow-[0_24px_60px_rgba(30,43,42,.25)]">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Scan the receipt</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex size-9 items-center justify-center rounded-xl hover:bg-hover"><X className="size-[18px]" /></button>
        </div>

        {phase === "camera" && (
          <>
            <div className="relative aspect-[3/4] max-h-[60vh] overflow-hidden rounded-2xl bg-ink">
              {camError ? (
                <p className="flex h-full items-center justify-center px-8 text-center text-sm text-[#B7C3BE]">{camError}</p>
              ) : (
                <>
                  <video ref={video} autoPlay playsInline muted className="size-full object-cover" />
                  {/* a frame to line the receipt up in */}
                  <span className="pointer-events-none absolute inset-[8%] rounded-xl border-2 border-dashed border-white/60" />
                  <span className="absolute inset-x-0 bottom-3 text-center text-xs font-semibold text-white/80">Fit the whole receipt in the frame</span>
                </>
              )}
            </div>
            <div className="flex gap-2">
              {!camError && (
                <button type="button" onClick={capture} className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-ink text-base font-extrabold text-white">
                  <Camera className="size-5" /> Take photo
                </button>
              )}
              <label className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl border border-line text-sm font-bold hover:border-ink">
                <ImageUp className="size-5" /> Upload photo
                <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </label>
            </div>
          </>
        )}

        {phase === "reading" && (
          <div className="flex flex-col items-center gap-4 py-6">
            {shot && (
              // eslint-disable-next-line @next/next/no-img-element -- a local photo, nothing to optimize
              <img src={shot} alt="" className="max-h-56 rounded-xl object-contain opacity-60" />
            )}
            <div className="h-2 w-full overflow-hidden rounded-full bg-paper">
              <div className="h-full rounded-full bg-ink transition-[width]" style={{ width: `${Math.max(6, progress)}%` }} />
            </div>
            <p className="text-sm font-semibold text-muted">Reading the receipt… {progress}%</p>
          </div>
        )}

        {phase === "check" && read && (
          <div className="flex flex-col gap-4">
            <div className="flex gap-4">
              {shot && (
                // eslint-disable-next-line @next/next/no-img-element -- a local photo, nothing to optimize
                <img src={shot} alt="The receipt" className="h-44 w-32 shrink-0 rounded-xl bg-paper object-cover" />
              )}
              <div className="flex flex-1 flex-col gap-2 text-sm">
                <p className="font-bold">{read.bill ? "Here’s what we found" : "We couldn’t find a total"}</p>
                {read.subtotal !== null && <Row k="Subtotal (used for points)" v={read.subtotal} />}
                {read.total !== null && <Row k={read.subtotal !== null ? "Total with tax" : "Total"} v={read.total} />}
                <p className="text-xs text-muted">
                  {read.key
                    ? `Receipt ${read.number ? `#${read.number}` : "recognized"}. It can only earn points once.`
                    : "No receipt number found, so we can’t stop this receipt being scanned again. Check it by eye."}
                </p>
              </div>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-bold">Bill for points, before tip</span>
              <input
                autoFocus
                inputMode="decimal"
                value={bill}
                onChange={(e) => setBill(e.target.value)}
                className="h-14 rounded-2xl border-2 border-ink px-4 font-mono text-2xl font-bold outline-none"
              />
              {edited && <span className="text-xs text-sand-ink">You changed the amount we read. That’s fine, it’s saved as you typed it.</span>}
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => { setRead(null); setShot(null); setPhase("camera"); }} className="flex h-12 items-center gap-2 rounded-2xl border border-line px-4 text-sm font-bold hover:border-ink">
                <RotateCcw className="size-4" /> Retake
              </button>
              <button
                type="button"
                disabled={!(billN > 0)}
                onClick={() => onDone({ bill: billN, key: read.key })}
                className="h-12 flex-1 rounded-2xl bg-ink text-base font-extrabold text-white disabled:opacity-40"
              >
                Use ${billN > 0 ? billN.toFixed(2) : "—"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: number }) {
  return (
    <div className="flex justify-between gap-3 rounded-lg bg-paper px-3 py-2">
      <span className="text-ink-soft">{k}</span>
      <b className="font-mono">${v.toFixed(2)}</b>
    </div>
  );
}
