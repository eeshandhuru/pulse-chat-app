"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { FileIcon, Download } from "lucide-react";
import { ImageViewer } from "@/components/ui/ImageViewer";

interface FileMessageProps {
  fileId: Id<"_storage">;
  fileName: string;
  fileSize?: number;
  mimeType?: string;
  messageType: string;
  isOwn: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileMessage({ fileId, fileName, fileSize, mimeType, messageType, isOwn }: FileMessageProps) {
  const [viewerOpen, setViewerOpen] = useState(false);
  const fileUrl = useQuery(api.files.getFileUrl, { fileId });

  if (!fileUrl) {
    return (
      <div className="w-48 h-12 rounded-lg animate-pulse" style={{ background: "rgba(255,255,255,0.1)" }} />
    );
  }

  if (messageType === "image") {
    return (
      <>
        <img
          src={fileUrl}
          alt={fileName}
          onClick={() => setViewerOpen(true)}
          className="max-w-xs max-h-64 rounded-xl object-cover cursor-pointer hover:opacity-90 transition-opacity"
          style={{ display: "block" }}
        />
        {viewerOpen && (
          <ImageViewer src={fileUrl} alt={fileName} onClose={() => setViewerOpen(false)} />
        )}
      </>
    );
  }

  if (messageType === "video") {
    return (
      <video
        src={fileUrl}
        controls
        className="max-w-xs max-h-64 rounded-xl"
        style={{ display: "block" }}
      />
    );
  }

  // Generic file
  return (
    <a
      href={fileUrl}
      download={fileName}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 px-4 py-3 rounded-xl transition-opacity hover:opacity-80"
      style={{
        background: isOwn ? "rgba(255,255,255,0.15)" : "var(--bg-hover)",
        border: `1px solid ${isOwn ? "rgba(255,255,255,0.2)" : "var(--border)"}`,
        maxWidth: "240px",
      }}
    >
      <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background: isOwn ? "rgba(255,255,255,0.2)" : "var(--brand-dim)" }}>
        <FileIcon size={18} style={{ color: isOwn ? "white" : "var(--brand-light)" }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate" style={{ color: isOwn ? "white" : "var(--text-primary)" }}>
          {fileName}
        </p>
        {fileSize && (
          <p className="text-xs" style={{ color: isOwn ? "rgba(255,255,255,0.6)" : "var(--text-muted)" }}>
            {formatBytes(fileSize)}
          </p>
        )}
      </div>
      <Download size={15} style={{ color: isOwn ? "rgba(255,255,255,0.7)" : "var(--text-muted)", flexShrink: 0 }} />
    </a>
  );
}
