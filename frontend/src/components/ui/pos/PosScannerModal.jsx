import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Barcode, Camera, CheckCircle2, Keyboard, Loader2, Minimize2, MonitorSmartphone, Smartphone, X } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";

import { Button } from "@/components/ui/button";
import { getPosOwner, samePosOwner } from "@/lib/offlinePosQueue";
import { can } from "@/utils/permissions";
import { Input } from "@/components/ui/input";
import {
  createPosScanSession,
  getPosScanSession,
} from "@/services/posService";

const makePhoneScannerUrl = (session) => {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/pos/remote-scanner/${session.id}?token=${session.token}`;
};

const canPairPhoneScanner = () => can("pos.view") && can("pos.scanner.manage");

export default function PosScannerModal({ open, onClose, onScanSuccess, revealKey = 0 }) {
  const scannerId = useMemo(
    () => `pos-scanner-${Math.random().toString(36).slice(2, 10)}`,
    []
  );
  const scannerRef = useRef(null);
  const hasScannedRef = useRef(false);
  const lastRemoteScanIdRef = useRef("");
  const lastRemoteScanCountRef = useRef(0);
  const remoteSessionRef = useRef(null);
  const onScanSuccessRef = useRef(onScanSuccess);
  const onCloseRef = useRef(onClose);

  const phoneScannerAllowed = canPairPhoneScanner();
  const [mode, setMode] = useState(() => canPairPhoneScanner() ? "phone" : "device");
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState("");
  const [remoteSession, setRemoteSession] = useState(null);
  const [remoteScanCount, setRemoteScanCount] = useState(0);
  const [isHidden, setIsHidden] = useState(false);

  useEffect(() => {
    onScanSuccessRef.current = onScanSuccess;
  }, [onScanSuccess]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const stopScanner = useCallback(async () => {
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
  }, []);

  const closeRemoteSession = useCallback(async () => {
    // Keep the backend session alive until its TTL expires. This avoids accidental
    // session deletion after the first successful remote scan while the phone scanner
    // page is still open.
    remoteSessionRef.current = null;
    setRemoteSession(null);
  }, []);

  const handleDecodedText = useCallback(async (decodedText, shouldClose = true) => {
    const code = String(decodedText || "").trim();
    if (!code || hasScannedRef.current) return;

    hasScannedRef.current = true;
    await stopScanner();
    onScanSuccessRef.current?.(code);
    if (shouldClose) onCloseRef.current?.();
  }, [stopScanner]);

  useEffect(() => {
    if (!open) {
      hasScannedRef.current = false;
      lastRemoteScanIdRef.current = "";
      lastRemoteScanCountRef.current = 0;
      setManualCode("");
      setCameraError("");
      setRemoteError("");
      setRemoteScanCount(0);
      setIsHidden(false);
      stopScanner();
      closeRemoteSession();
      return undefined;
    }

    setMode(canPairPhoneScanner() ? "phone" : "device");
    hasScannedRef.current = false;
    lastRemoteScanIdRef.current = "";
    lastRemoteScanCountRef.current = 0;
    setManualCode("");
    setCameraError("");
    setRemoteError("");
    setRemoteScanCount(0);
    setIsHidden(false);

    return undefined;
  }, [closeRemoteSession, open, stopScanner]);

  useEffect(() => {
    if (open && mode === "phone" && !phoneScannerAllowed) setMode("device");
  }, [open, mode, phoneScannerAllowed]);

  useEffect(() => {
    if (open) setIsHidden(false);
  }, [revealKey, open]);

  useEffect(() => {
    if (!open || mode !== "device" || isHidden) {
      stopScanner();
      return undefined;
    }

    let cancelled = false;

    const startScanner = async () => {
      setStarting(true);
      setCameraError("");
      hasScannedRef.current = false;

      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        const formatsToSupport = [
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
          formatsToSupport,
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
          (decodedText) => handleDecodedText(decodedText, true),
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
  }, [handleDecodedText, isHidden, mode, open, scannerId, stopScanner]);

  useEffect(() => {
    if (!open || mode !== "phone" || !phoneScannerAllowed) {
      closeRemoteSession();
      return undefined;
    }

    let cancelled = false;
    let pollTimer = null;
    let terminal = false;
    const owner = getPosOwner();
    const ownerIsCurrent = () => samePosOwner(owner, getPosOwner()) && canPairPhoneScanner();
    const stopPairing = (message) => {
      terminal = true;
      if (pollTimer) window.clearTimeout(pollTimer);
      remoteSessionRef.current = null;
      setRemoteSession(null);
      setRemoteError(message);
    };

    const startPhoneSession = async () => {
      setRemoteLoading(true);
      setRemoteError("");
      setRemoteSession(null);
      remoteSessionRef.current = null;
      lastRemoteScanIdRef.current = "";
      lastRemoteScanCountRef.current = 0;

      try {
        if (!ownerIsCurrent()) {
          stopPairing("POS account or scanner permission changed. Reopen scanner.");
          return;
        }
        const session = await createPosScanSession(owner);
        if (cancelled) return;
        if (!ownerIsCurrent()) {
          stopPairing("POS account or scanner permission changed. Reopen scanner.");
          return;
        }

        const sessionWithUrl = {
          ...session,
          scannerUrl: makePhoneScannerUrl(session),
        };

        remoteSessionRef.current = sessionWithUrl;
        setRemoteSession(sessionWithUrl);

        const pollRemoteSession = async () => {
          if (cancelled || terminal) return;
          if (!ownerIsCurrent()) {
            stopPairing("POS account or scanner permission changed. Reopen scanner.");
            return;
          }
          try {
            const latestSession = await getPosScanSession(session.id);
            if (cancelled || terminal) return;
            if (!ownerIsCurrent()) {
              stopPairing("POS account or scanner permission changed. Reopen scanner.");
              return;
            }

            const latestCount = Number(latestSession.scanCount || 0);
            setRemoteScanCount(latestCount);

            const lastScan = latestSession.lastScan;
            const scanMarker = lastScan?.id || (lastScan?.code ? `${latestCount}:${lastScan.code}:${lastScan.createdAt || ""}` : "");
            const hasNewScan = Boolean(lastScan?.code && scanMarker && scanMarker !== lastRemoteScanIdRef.current);
            const countIncreased = latestCount > lastRemoteScanCountRef.current;

            if (hasNewScan && (countIncreased || latestCount > 0)) {
              lastRemoteScanIdRef.current = scanMarker;
              onScanSuccessRef.current?.(lastScan.code);
            }

            lastRemoteScanCountRef.current = Math.max(lastRemoteScanCountRef.current, latestCount);
            setRemoteError("");
          } catch (error) {
            if (cancelled) return;
            const message = error?.response?.data?.message || "Phone scanner session expired. Reopen scanner.";
            if ([401, 402, 403, 404, 409].includes(error?.response?.status) || !ownerIsCurrent()) {
              stopPairing(message);
              return;
            }
            setRemoteError(message);
          } finally {
            if (!cancelled && !terminal) pollTimer = window.setTimeout(pollRemoteSession, 700);
          }
        };

        await pollRemoteSession();
      } catch (error) {
        console.error("Failed to create phone scanner session", error);
        if (!cancelled) {
          setRemoteError(
            error?.response?.data?.message || "Could not create phone scanner session."
          );
        }
      } finally {
        if (!cancelled) setRemoteLoading(false);
      }
    };

    startPhoneSession();

    return () => {
      cancelled = true;
      if (pollTimer) window.clearTimeout(pollTimer);
      closeRemoteSession();
    };
  }, [closeRemoteSession, mode, open, phoneScannerAllowed]);

  const submitManualCode = (event) => {
    event.preventDefault();
    const code = manualCode.trim();
    if (!code) return;
    handleDecodedText(code, true);
  };

  if (!open) return null;

  if (isHidden) return null;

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
                  Pair phone camera or use this device camera.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {mode === "phone" && remoteSession && (
              <button
                type="button"
                onClick={() => setIsHidden(true)}
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                title="Hide scanner and keep scanning"
              >
                <Minimize2 className="h-4 w-4" />
                Hide
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-4 px-5 py-5">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              disabled={!phoneScannerAllowed}
              title={!phoneScannerAllowed ? "Phone scanner permission required" : undefined}
              onClick={() => { if (canPairPhoneScanner()) setMode("phone"); }}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                mode === "phone"
                  ? "bg-white text-blue-700 shadow-sm dark:bg-slate-950 dark:text-blue-300"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <Smartphone className="h-4 w-4" />
              Phone Scanner
            </button>
            <button
              type="button"
              onClick={() => setMode("device")}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                mode === "device"
                  ? "bg-white text-blue-700 shadow-sm dark:bg-slate-950 dark:text-blue-300"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <MonitorSmartphone className="h-4 w-4" />
              This Device
            </button>
          </div>

          {mode === "phone" && phoneScannerAllowed ? (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
              {remoteLoading ? (
                <div className="flex min-h-[260px] items-center justify-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating phone scanner...
                </div>
              ) : remoteSession ? (
                <>
                  <div className="flex justify-center rounded-2xl bg-white p-4 dark:bg-white">
                    <QRCodeCanvas value={remoteSession.scannerUrl} size={210} level="M" includeMargin />
                  </div>
                  <div className="space-y-2 text-center">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Scan this QR with your phone
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Phone camera will scan products and add them to this POS cart.
                    </p>
                    <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Connected scans: {remoteScanCount}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => { if (canPairPhoneScanner()) window.open(remoteSession.scannerUrl, "_blank"); }}
                  >
                    Open scanner link
                  </Button>
                </>
              ) : (
                <div className="min-h-[220px] rounded-xl bg-orange-50 px-4 py-6 text-sm font-medium text-orange-700 dark:bg-orange-950/40 dark:text-orange-200">
                  {remoteError || "Phone scanner is not ready."}
                </div>
              )}

              {remoteError && remoteSession && (
                <div className="rounded-lg bg-orange-50 px-3 py-2 text-xs font-medium text-orange-700 dark:bg-orange-950/40 dark:text-orange-200">
                  {remoteError}
                </div>
              )}
            </div>
          ) : (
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
          )}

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
            Phone scanner works best when both devices have internet access.
          </div>
        </div>
      </div>
    </div>
  );
}
