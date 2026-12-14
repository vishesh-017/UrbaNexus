"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, MapPin, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export type LivePhotoFix = {
  latitude: number;
  longitude: number;
  accuracy: number;
};

type Props = {
  disabled?: boolean;
  onCaptured: (file: File, fix: LivePhotoFix) => void;
};

export function LivePhotoCapture({ disabled, onCaptured }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fix, setFix] = useState<LivePhotoFix | null>(null);
  const [ready, setReady] = useState(false);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setReady(false);
  }

  useEffect(() => () => stopCamera(), []);

  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!open || !video || !stream) return;
    video.srcObject = stream;
    void video
      .play()
      .then(() => setReady(true))
      .catch(() => setReady(false));
  }, [open, fix]);

  async function openCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("This browser cannot open the camera");
      return;
    }
    if (!navigator.geolocation) {
      toast.error("Location is required for a live photo");
      return;
    }

    setBusy(true);
    setFix(null);
    setOpen(true);
    try {
      const [stream, position] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" } },
        }),
        new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 12000,
            maximumAge: 0,
          });
        }),
      ]);

      const nextFix = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      };
      streamRef.current = stream;
      setFix(nextFix);
    } catch {
      stopCamera();
      setOpen(false);
      toast.error("Allow camera and location to take a live photo");
    } finally {
      setBusy(false);
    }
  }

  function close() {
    stopCamera();
    setOpen(false);
    setFix(null);
  }

  function capture() {
    const video = videoRef.current;
    if (!video || !fix || !video.videoWidth) {
      toast.error("Camera is not ready yet");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          toast.error("Could not save the live photo");
          return;
        }
        const file = new File([blob], `live-location-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        onCaptured(file, fix);
        close();
      },
      "image/jpeg",
      0.9
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        onClick={() => void openCamera()}
      >
        <Camera className="h-4 w-4" />
        Take live photo
      </Button>

      {open ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-[24px] bg-[var(--surface-solid)] shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-[var(--foreground)]">
                  Live photo at your location
                </p>
                <p className="text-xs text-[var(--muted)]">
                  Camera plus GPS. This is scored as a real on-site photo.
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--foreground)] hover:bg-black/5"
                aria-label="Close camera"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative bg-slate-950">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="aspect-[4/3] w-full object-cover"
              />
              {busy || !ready ? (
                <div className="absolute inset-0 grid place-items-center text-sm text-white">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Opening camera and GPS…
                  </span>
                </div>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <p className="inline-flex items-center gap-1.5 text-xs text-[var(--foreground)]">
                <MapPin className="h-3.5 w-3.5" />
                {fix
                  ? `${fix.latitude.toFixed(5)}, ${fix.longitude.toFixed(5)} · ±${Math.round(fix.accuracy)} m`
                  : "Waiting for GPS"}
              </p>
              <Button type="button" disabled={!ready || !fix} onClick={capture}>
                Capture photo
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
