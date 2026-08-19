import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Barcode, CheckCircle2, Keyboard, Loader2, Send, Smartphone } from "lucide-react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { useParams, useSearchParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sendPosRemoteScan } from "@/services/posService";

const SCANNER_FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.DATA_MATRIX,
];

const makeScannerBox = (viewfinderWidth, viewfinderHeight) => {
  const availableWidth = Math.max(180, viewfinderWidth - 24);
  const availableHeight = Math.max(180, viewfinderHeight - 24);
  const size = Math.min(320, Math.floor(Math.min(availableWidth * 0.9, availableHeight * 0.72)));

  // A large square ROI works for QR while still leaving enough horizontal room
  // for common 1D barcodes. The previous short rectangle made dense QR labels
  // unnecessarily difficult to decode from another screen.
  return {
    width: Math.max(180, size),
    height: Math.max(180, size),
  };
};

export default function RemoteScanner() {
  const { sessionId } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const scannerId = useMemo(
    () => `remote-pos-scanner-${Math.random().toString(36).slice(2, 10)}`,
    []
  );

  const scannerRef = useRef(null);
  const recentScanRef = useRef({ code: "", time: 0 });
  const [starting, setStarting] = useState(false);
  const [status, setStatus] = useState("Opening camera...");
  const [error, setError] = useState("");
  const [sentCount, setSentCount] = useState(0);
  const [lastCode, setLastCode] = useState("");
  const [manualCode, setManualCode] = useState("");

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;

    if (!scanner) return;

    try {
      if (scanner.isScanning) await scanner.stop();
      await scanner.clear();
    } catch (err) {
      console.warn("Failed to stop remote POS scanner", err);
    }
  }, []);

  const sendScan = useCallback(async (value) => {
    const code = String(value || "").trim();
    if (!code || !sessionId || !token) return;

    const now = Date.now();
    if (recentScanRef.current.code === code && now - recentScanRef.current.time < 1800) {
      return;
    }

    recentScanRef.current = { code, time: now };
    setLastCode(code);
    setStatus("Sending scan to POS...");
    setError("");

    try {
      await sendPosRemoteScan(sessionId, { token, code });
      if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(120);
      setSentCount((prev) => prev + 1);
      setStatus("Sent to POS. Ready for next scan.");
    } catch (err) {
      const response = err?.response?.data || {};
      const message = response.message || "Failed to send scan. Keep desktop scanner modal open, then try again.";

      setError(
        response.code === "PLAN_FEATURE_UNAVAILABLE"
          ? `${message} Enable POS for this company's active subscription, then reopen the scanner.`
          : message
      );
      setStatus("Code detected, but POS rejected it. Scanner is still active.");
    }
  }, [sessionId, token]);

  useEffect(() => {
    if (!sessionId || !token) {
      setError("Invalid scanner link. Please reopen scanner from POS.");
      setStatus("Scanner link invalid.");
      return undefined;
    }

    let cancelled = false;

    const startScanner = async () => {
      setStarting(true);
      setError("");
      setStatus("Opening camera...");

      try {
        const cameras = await Html5Qrcode.getCameras();
        if (cancelled) return;

        if (!Array.isArray(cameras) || cameras.length === 0) {
          setError("No camera found. Use manual input below.");
          setStatus("Camera not found.");
          return;
        }

        const preferredCamera =
          cameras.find((camera) => /back|rear|environment/i.test(camera.label || "")) ||
          cameras[cameras.length - 1] ||
          cameras[0];

        const scanner = new Html5Qrcode(scannerId, {
          formatsToSupport: SCANNER_FORMATS,
          verbose: false,
        });
        scannerRef.current = scanner;

        await scanner.start(
          preferredCamera.id,
          {
            fps: 15,
            qrbox: makeScannerBox,
            disableFlip: false,
          },
          sendScan,
          () => {}
        );

        if (!cancelled) setStatus("Camera ready. Point it at a barcode or QR code.");
      } catch (err) {
        console.error("Remote scanner camera error", err);
        if (!cancelled) {
          setError("Camera could not start. Allow camera permission or use manual input.");
          setStatus("Camera permission needed.");
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      stopScanner();
    };
  }, [scannerId, sendScan, sessionId, stopScanner, token]);

  const submitManualCode = (event) => {
    event.preventDefault();
    const code = manualCode.trim();
    if (!code) return;
    setManualCode("");
    sendScan(code);
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-5 text-white">
      <div className="mx-auto max-w-md space-y-4">
        <div className="rounded-3xl border border-white/10 bg-white/10 p-4 shadow-2xl backdrop-blur">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500 text-white">
              <Smartphone className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-lg font-black">Phone POS Scanner</h1>
              <p className="text-xs text-slate-300">Scan products for the desktop POS cart.</p>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/10 p-3 shadow-2xl">
          <div
            id={scannerId}
            className="min-h-[320px] overflow-hidden rounded-2xl bg-black [&_video]:rounded-2xl"
          />

          <div className="mt-3 rounded-2xl bg-slate-900/80 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              {starting ? (
                <Loader2 className="h-4 w-4 animate-spin text-blue-300" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              )}
              {status}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              Barcode/QR frame-এর ভিতরে রাখো, camera steady রাখো এবং reflection কমাও. New printed QR সরাসরি product code encode করে; পুরনো JSON QR-ও supported.
            </p>
            <div className="mt-2 text-xs text-slate-400">
              Sent scans: <span className="font-bold text-white">{sentCount}</span>
              {lastCode ? <> · Last: <span className="font-bold text-white">{lastCode}</span></> : null}
            </div>
          </div>

          {error && (
            <div className="mt-3 rounded-2xl bg-red-500/15 px-4 py-3 text-sm font-medium text-red-100">
              {error}
            </div>
          )}
        </div>

        <form onSubmit={submitManualCode} className="rounded-3xl border border-white/10 bg-white/10 p-4 shadow-xl">
          <label className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-200">
            <Keyboard className="h-4 w-4" />
            Manual SKU / Barcode / QR code
          </label>
          <div className="flex gap-2">
            <Input
              value={manualCode}
              onChange={(event) => setManualCode(event.target.value)}
              placeholder="Example: P50-001"
              className="h-11 border-white/10 bg-white text-slate-900 placeholder:text-slate-400"
            />
            <Button type="submit" className="h-11 shrink-0 gap-2 bg-blue-600 hover:bg-blue-700">
              <Send className="h-4 w-4" />
              Send
            </Button>
          </div>
        </form>

        <div className="rounded-2xl bg-blue-500/10 px-4 py-3 text-xs text-blue-100">
          Keep this page open on your phone. Every scan will be sent to the desktop POS scanner session.
        </div>
      </div>
    </div>
  );
}
