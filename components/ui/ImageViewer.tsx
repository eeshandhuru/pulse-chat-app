"use client";

import { useEffect, useRef, useState } from "react";
import { X, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";

interface ImageViewerProps {
  src: string;
  alt: string;
  onClose: () => void;
}

export function ImageViewer({ src, alt, onClose }: ImageViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  // Prevent background scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((prev) => Math.min(5, Math.max(0.2, prev - e.deltaY * 0.001)));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleReset = () => { setZoom(1); setPosition({ x: 0, y: 0 }); };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setZoom(parseFloat(e.target.value));
    if (parseFloat(e.target.value) <= 1) setPosition({ x: 0, y: 0 });
  };

  const zoomPercent = Math.round(zoom * 100);

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col"
      style={{ background: "rgba(0,0,0,0.95)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Top bar */}
      <div
        className="flex items-center justify-between px-6 py-4 flex-shrink-0"
        style={{ background: "rgba(0,0,0,0.5)" }}
      >
        <p className="text-sm font-medium truncate max-w-xs" style={{ color: "rgba(255,255,255,0.7)" }}>
          {alt}
        </p>
        <button
          onClick={onClose}
          className="p-2 rounded-xl transition-colors hover:bg-white/10"
          style={{ color: "white" }}
        >
          <X size={20} />
        </button>
      </div>

      {/* Image area */}
      <div
        ref={containerRef}
        className="flex-1 overflow-hidden flex items-center justify-center"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{ cursor: zoom > 1 ? (isDragging ? "grabbing" : "grab") : "default" }}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${zoom})`,
            transition: isDragging ? "none" : "transform 0.15s ease",
            maxWidth: "90vw",
            maxHeight: "80vh",
            objectFit: "contain",
            userSelect: "none",
            borderRadius: zoom <= 1 ? "12px" : "0",
          }}
        />
      </div>

      {/* Bottom controls */}
      <div
        className="flex items-center justify-center gap-4 px-6 py-4 flex-shrink-0"
        style={{ background: "rgba(0,0,0,0.5)" }}
      >
        {/* Zoom out */}
        <button
          onClick={() => setZoom((z) => Math.max(0.2, z - 0.25))}
          className="p-2 rounded-xl transition-colors hover:bg-white/10"
          style={{ color: "white" }}
        >
          <ZoomOut size={18} />
        </button>

        {/* Slider */}
        <div className="flex items-center gap-3">
          <input
            type="range"
            min="0.2"
            max="5"
            step="0.05"
            value={zoom}
            onChange={handleSliderChange}
            className="w-40 accent-indigo-500"
            style={{ cursor: "pointer" }}
          />
          <span
            className="text-xs font-mono w-12 text-right"
            style={{ color: "rgba(255,255,255,0.6)" }}
          >
            {zoomPercent}%
          </span>
        </div>

        {/* Zoom in */}
        <button
          onClick={() => setZoom((z) => Math.min(5, z + 0.25))}
          className="p-2 rounded-xl transition-colors hover:bg-white/10"
          style={{ color: "white" }}
        >
          <ZoomIn size={18} />
        </button>

        {/* Reset */}
        <button
          onClick={handleReset}
          className="p-2 rounded-xl transition-colors hover:bg-white/10"
          style={{ color: "rgba(255,255,255,0.5)" }}
          title="Reset zoom"
        >
          <RotateCcw size={16} />
        </button>
      </div>
    </div>
  );
}
