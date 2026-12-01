import {useEffect, useRef, useState} from "react";
import {Camera, RefreshCw, X} from "lucide-react";

/**
 * Live camera for laptops and desktops (phones use their own camera app instead).
 * Shows a preview, takes one picture, and hands it back as a JPEG File.
 * The camera is switched off as soon as the window closes.
 */
export default function CameraCapture({onCapture, onClose}) {
  const video = useRef(null);
  const stream = useRef(null);
  const [facing, setFacing] = useState("environment");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setReady(false); setError("");
    navigator.mediaDevices.getUserMedia({video: {facingMode: facing, width: {ideal: 1600}}, audio: false})
      .then(s => {
        if (cancelled) { s.getTracks().forEach(t => t.stop()); return; }
        stream.current = s;
        if (video.current) { video.current.srcObject = s; video.current.play?.().catch(() => {}); }
      })
      .catch(err => {
        if (cancelled) return;
        setError(err?.name === "NotAllowedError"
          ? "Camera access is blocked. Allow the camera for this site in your browser settings, or choose a file instead."
          : "No camera could be opened on this device. Choose a file instead.");
      });
    return () => { cancelled = true; stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  }, [facing]);

  function capture() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth; canvas.height = v.videoHeight;
    canvas.getContext("2d").drawImage(v, 0, 0);
    canvas.toBlob(blob => {
      if (!blob) { setError("The picture could not be taken. Try again or choose a file."); return; }
      onCapture(new File([blob], `photo-${Date.now()}.jpg`, {type: "image/jpeg"}));
    }, "image/jpeg", 0.9);
  }

  return <div className="camera-overlay" role="dialog" aria-modal="true" aria-label="Take a photo">
    <div className="camera-box">
      <header className="camera-head">
        <strong>Take a photo</strong>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close camera"><X size={20}/></button>
      </header>
      {error
        ? <p className="inline-error" role="alert">{error}</p>
        : <div className="camera-view">
            <video ref={video} playsInline muted autoPlay onLoadedData={() => setReady(true)} aria-label="Camera preview"/>
            {!ready && <span className="camera-wait">Starting the camera…</span>}
          </div>}
      <footer className="camera-foot">
        {!error && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFacing(f => (f === "environment" ? "user" : "environment"))}><RefreshCw size={16} aria-hidden="true"/>Switch camera</button>}
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        {!error && <button type="button" className="btn btn-primary" onClick={capture} disabled={!ready}><Camera size={18} aria-hidden="true"/>Take photo</button>}
      </footer>
    </div>
  </div>;
}

/** Phones and tablets open their own camera app; laptops get the live camera window. */
export const prefersNativeCamera = () =>
  typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || !navigator.mediaDevices?.getUserMedia);
