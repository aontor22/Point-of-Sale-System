import React, { useEffect, useMemo, useRef, useState } from "react";
import { Barcode, Camera, Keyboard, Loader2, X } from "lucide-react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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

export default function PosScannerModal({ open, onClose, onScanSuccess }) {
  const scannerId = useMemo(
    () => `pos-scanner-${Math.random().toString(36).slice(2, 10)}`,
    []
  );
  const scannerRef = useRef(null);
  const hasScannedRef = useRef(false);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [manualCode, setManualCode] = useState("");

  const stopScanner = async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;

    if (!scanner) return;

    try {
      if (scanner.isScanning) {
        await scanner.stop();
      }
      await scanner.clear();
    } catch (error) {
      console.warn("Failed to stop POS scanner", error);
    }
  };

  const handleDecodedText = async (decodedText) => {
    const code = String(decodedText || "").trim();
    if (!code || hasScannedRef.current) return;

    hasScannedRef.current = true;
    await stopScanner();
    onScanSuccess?.(code);
    onClose?.();
  };

  useEffect(() => {
    if (!open) {
      hasScannedRef.current = false;
      setManualCode("");
      setCameraError("");
      stopScanner();
      return undefined;
    }

    let cancelled = false;

    const startScanner = async () => {
      setStarting(true);
      setCameraError("");
      hasScannedRef.current = false;

      try {
        const cameras = await Html5Qrcode.getCameras();

        if (cancelled) return;

        if (!Array.isArray(cameras) || cameras.length === 0) {
          setCameraError("No camera found. You can enter SKU / barcode manually below.");
          return;
        }

        const preferredCamera =
          cameras.find((camera) => /back|rear|environment/i.test(camera.label || "")) ||
          cameras[0];

        const scanner = new Html5Qrcode(scannerId, {
          formatsToSupport: SCANNER_FORMATS,
          verbose: false,
        });

        scannerRef.current = scanner;

        await scanner.start(
          preferredCamera.id,
          {
            fps: 10,
            qrbox: { width: 260, height: 260 },
            aspectRatio: 1,
          },
          handleDecodedText,
          () => {}
        );
      } catch (error) {
        console.error("Failed to start POS scanner", error);
        setCameraError(
          "Camera could not start. Allow camera permission or enter SKU / barcode manually."
        );
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      stopScanner();
    };
  }, [open, scannerId]);

  const submitManualCode = (event) => {
    event.preventDefault();
    const code = manualCode.trim();
    if (!code) return;
    handleDecodedText(code);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                <Barcode className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Scan Product
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Use phone camera to scan barcode or QR code.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950">
            <div
              id={scannerId}
              className="min-h-[280px] overflow-hidden rounded-xl bg-black [&_video]:rounded-xl"
            />

            {starting && (
              <div className="mt-3 flex items-center justify-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" />
                Opening camera...
              </div>
            )}

            {cameraError && (
              <div className="mt-3 rounded-lg bg-orange-50 px-3 py-2 text-xs font-medium text-orange-700 dark:bg-orange-950/40 dark:text-orange-200">
                {cameraError}
              </div>
            )}
          </div>

          <form onSubmit={submitManualCode} className="space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <Keyboard className="h-4 w-4" />
              Manual SKU / Barcode / QR code
            </label>
            <div className="flex gap-2">
              <Input
                value={manualCode}
                onChange={(event) => setManualCode(event.target.value)}
                placeholder="Example: PT001, CODE128, item code"
                className="h-10"
              />
              <Button type="submit" className="h-10 shrink-0 bg-blue-600 hover:bg-blue-700">
                Add
              </Button>
            </div>
          </form>

          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
            <Camera className="h-4 w-4" />
            Camera works best on HTTPS and with enough light.
          </div>
        </div>
      </div>
    </div>
  );
}
