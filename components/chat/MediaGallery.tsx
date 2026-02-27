"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { ImageViewer } from "@/components/ui/ImageViewer";
import { useState } from "react";
import { X, Image as ImageIcon } from "lucide-react";

interface MediaGalleryProps {
  conversationId: Id<"conversations">;
  onClose: () => void;
}

export function MediaGallery({ conversationId, onClose }: MediaGalleryProps) {
  const [viewingUrl, setViewingUrl] = useState<string | null>(null);
  const mediaMessages = useQuery(api.messages.getConversationMedia, { conversationId });

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.7)" }}>
        <div
          className="w-full max-w-lg rounded-2xl flex flex-col overflow-hidden"
          style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)", maxHeight: "80vh" }}
        >
          <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "var(--border)" }}>
            <h2 className="font-display font-bold text-base" style={{ color: "var(--text-primary)" }}>
              Media Gallery
            </h2>
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--bg-hover)] transition-colors">
              <X size={18} style={{ color: "var(--text-secondary)" }} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {!mediaMessages || mediaMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3">
                <ImageIcon size={36} style={{ color: "var(--text-muted)" }} />
                <p className="text-sm" style={{ color: "var(--text-muted)" }}>No media shared yet</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {mediaMessages.map((msg) => (
                  <MediaItem key={msg._id} message={msg} onView={setViewingUrl} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {viewingUrl && (
        <ImageViewer src={viewingUrl} alt="Media" onClose={() => setViewingUrl(null)} />
      )}
    </>
  );
}

function MediaItem({ message, onView }: { message: any; onView: (url: string) => void }) {
  const fileUrl = useQuery(api.files.getFileUrl, message.fileId ? { fileId: message.fileId } : "skip");

  if (!fileUrl) {
    return <div className="aspect-square rounded-xl animate-pulse" style={{ background: "var(--bg-tertiary)" }} />;
  }

  if (message.messageType === "video") {
    return (
      <div className="aspect-square rounded-xl overflow-hidden relative cursor-pointer group" onClick={() => onView(fileUrl)}>
        <video src={fileUrl} className="w-full h-full object-cover" />
        <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/50 transition-colors">
          <div className="w-8 h-8 rounded-full bg-white/80 flex items-center justify-center">
            <div className="w-0 h-0 border-t-4 border-b-4 border-l-8 border-transparent border-l-black ml-1" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <img
      src={fileUrl}
      alt="Media"
      onClick={() => onView(fileUrl)}
      className="aspect-square rounded-xl object-cover cursor-pointer hover:opacity-80 transition-opacity w-full"
    />
  );
}
