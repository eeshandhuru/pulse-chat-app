"use client";

import { useState } from "react";
import { getInitials, cn } from "@/lib/utils";
import { ImageViewer } from "./ImageViewer";

interface AvatarProps {
  name: string;
  imageUrl?: string | null;
  isOnline?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  clickable?: boolean; // enable image viewer on click
}

const sizeClasses = {
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-12 h-12 text-base",
};

const indicatorClasses = {
  sm: "w-2 h-2 border",
  md: "w-2.5 h-2.5 border-2",
  lg: "w-3 h-3 border-2",
};

export function Avatar({ name, imageUrl, isOnline, size = "md", className, clickable = true }: AvatarProps) {
  const [viewerOpen, setViewerOpen] = useState(false);

  const handleClick = (e: React.MouseEvent) => {
    if (!imageUrl || !clickable) return;
    e.stopPropagation(); // don't trigger parent button (e.g. conversation select)
    setViewerOpen(true);
  };

  return (
    <>
      <div className={cn("relative flex-shrink-0", className)}>
        <div
          onClick={handleClick}
          className={cn(
            "rounded-full overflow-hidden flex items-center justify-center font-display font-semibold",
            sizeClasses[size],
            imageUrl && clickable ? "cursor-pointer hover:opacity-80 transition-opacity" : ""
          )}
          style={{
            background: imageUrl ? undefined : generateColor(name),
            color: "white",
          }}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={name}
              className="w-full h-full object-cover"
              draggable={false}
            />
          ) : (
            getInitials(name)
          )}
        </div>
        {isOnline !== undefined && (
          <span
            className={cn(
              "absolute bottom-0 right-0 rounded-full",
              indicatorClasses[size],
              isOnline ? "bg-green-500" : "bg-gray-500"
            )}
            style={{ borderColor: "var(--bg-secondary)", borderStyle: "solid" }}
          />
        )}
      </div>

      {viewerOpen && imageUrl && (
        <ImageViewer
          src={imageUrl}
          alt={name}
          onClose={() => setViewerOpen(false)}
        />
      )}
    </>
  );
}

function generateColor(name: string): string {
  const colors = [
    "#6366f1", "#8b5cf6", "#ec4899", "#f59e0b",
    "#10b981", "#3b82f6", "#ef4444", "#14b8a6",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}
