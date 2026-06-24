"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { User2, ChevronUpCircle, Info } from "lucide-react";
import { Req } from "./Req";

const MAX_UPLOAD_SIZE = 2 * 1024 * 1024;
const MAX_OUTPUT_WIDTH = 600;
const MAX_OUTPUT_HEIGHT = 600;
const OUTPUT_QUALITY = 0.72;

const compressImageFile = (file) => {
  return new Promise((resolve, reject) => {
    if (!file.type?.startsWith("image/")) {
      reject(new Error("Please upload a valid image file."));
      return;
    }

    if (file.size > MAX_UPLOAD_SIZE) {
      reject(new Error("Photo size must be less than 2MB."));
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const image = new Image();

      image.onload = () => {
        const scale = Math.min(
          MAX_OUTPUT_WIDTH / image.width,
          MAX_OUTPUT_HEIGHT / image.height,
          1
        );

        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx.drawImage(image, 0, 0, width, height);

        const compressedDataUrl = canvas.toDataURL("image/jpeg", OUTPUT_QUALITY);
        resolve(compressedDataUrl);
      };

      image.onerror = () => reject(new Error("Failed to process image."));
      image.src = String(reader.result || "");
    };

    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
};

export default function EmployeePhotoCard({ form = {}, update = () => {} }) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [preview, setPreview] = React.useState(form.photo || "");
  const [photoError, setPhotoError] = React.useState("");
  const fileInputRef = React.useRef(null);

  React.useEffect(() => {
    setPreview(form.photo || "");
  }, [form.photo]);

  const toggle = () => setCollapsed((value) => !value);

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setPhotoError("");
      const compressedPhoto = await compressImageFile(file);
      setPreview(compressedPhoto);
      update("photo", compressedPhoto);
    } catch (error) {
      setPhotoError(error.message || "Photo upload failed.");
      event.target.value = "";
    }
  };

  const handlePhotoUrlChange = (event) => {
    const value = event.target.value;
    setPhotoError("");
    setPreview(value);
    update("photo", value);
  };

  const photoValue = form.photo || "";

  return (
    <div className="rounded-md border bg-white">
      <div className="flex items-center justify-between px-4 py-2">
        <p className="text-sm flex font-semibold text-blue-800 items-center gap-1.5">
          <Info size={16} />
          Employee Photo
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={toggle}
        >
          <ChevronUpCircle
            className={`h-4 w-4 transition-transform ${collapsed ? "rotate-180" : ""}`}
          />
        </Button>
      </div>
      <Separator />

      {!collapsed && (
        <div className="p-4 space-y-4">
          <div className="flex flex-col items-center justify-center rounded-2xl border bg-slate-50 px-6 py-10">
            {preview ? (
              <img
                src={preview}
                alt="Employee preview"
                className="h-24 w-24 rounded-full object-cover border bg-white mb-4"
              />
            ) : (
              <div className="flex items-center justify-center h-24 w-24 rounded-full bg-slate-100 text-slate-400 mb-4">
                <User2 size={40} />
              </div>
            )}

            <p className="text-xs text-slate-500 mb-2">
              {preview ? "Photo selected" : "No image uploaded"}
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            <Button
              type="button"
              onClick={handleUploadClick}
              className="w-full cursor-pointer bg-blue-600 hover:bg-blue-700 text-white"
            >
              Upload Photo
            </Button>

            <Input
              value={photoValue}
              onChange={handlePhotoUrlChange}
              placeholder="Or paste photo URL"
              className="mt-3 bg-white"
            />

            {photoError ? (
              <p className="mt-2 text-[11px] text-center text-red-500">
                {photoError}
              </p>
            ) : (
              <p className="mt-2 text-[11px] text-slate-500 text-center">
                Recommended size: 400 x 400 px. Max 2MB. Image will be compressed automatically.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="empStatus">
              <Req>Employee Status</Req>
            </Label>
            <Select
              value={form.status || "ACTIVE"}
              onValueChange={(value) => update("status", value)}
            >
              <SelectTrigger id="empStatus" className="h-10 w-full">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
                <SelectItem value="TERMINATED">Terminated</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </div>
  );
}
