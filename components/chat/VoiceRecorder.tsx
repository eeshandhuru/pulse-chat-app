"use client";

import { useState, useRef, useEffect } from "react";
import { Square, Send, X } from "lucide-react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

interface VoiceRecorderProps {
  conversationId: Id<"conversations">;
  clerkId: string;
  onClose: () => void;
}

export function VoiceRecorder({ conversationId, clerkId, onClose }: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const startedRef = useRef(false); // guard against strict mode double-invoke

  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const sendVoiceMessage = useMutation(api.files.sendVoiceMessage);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startRecording = async () => {
    if (startedRef.current) return;
    startedRef.current = true;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      chunksRef.current = [];

      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mr.onstop = () => {
        stopTimer();
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        blobRef.current = blob;
        setAudioUrl(URL.createObjectURL(blob));
        setIsRecording(false);
        setIsPreviewing(true);
        stream.getTracks().forEach((t) => t.stop());
      };

      mr.start();
      setIsRecording(true);
      setDuration(0);

      // Start a single interval
      timerRef.current = setInterval(() => {
        setDuration((d) => d + 1);
      }, 1000);
    } catch {
      alert("Microphone access denied");
      onClose();
    }
  };

  const stopRecording = () => {
    stopTimer(); // stop timer immediately on button press
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const handleCancel = () => {
    stopTimer();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    onClose();
  };

  const handleSend = async () => {
    if (!blobRef.current) return;
    setSending(true);
    try {
      const uploadUrl = await generateUploadUrl();
      const res = await fetch(uploadUrl, {
        method: "POST",
        body: blobRef.current,
        headers: { "Content-Type": "audio/webm" },
      });
      const { storageId } = await res.json();
      await sendVoiceMessage({ conversationId, clerkId, fileId: storageId, duration });
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    startRecording();
    return () => {
      stopTimer();
    };
  }, []);

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-2xl"
      style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)" }}
    >
      {isPreviewing ? (
        <>
          <audio src={audioUrl ?? ""} controls className="flex-1 h-8" style={{ maxWidth: "200px" }} />
          <span className="text-xs font-mono" style={{ color: "var(--text-muted)" }}>{fmt(duration)}</span>
          <button
            onClick={handleSend}
            disabled={sending}
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: "var(--brand)" }}
          >
            {sending
              ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <Send size={14} className="text-white" />}
          </button>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--bg-hover)]">
            <X size={16} style={{ color: "var(--text-muted)" }} />
          </button>
        </>
      ) : (
        <>
          <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse flex-shrink-0" />
          <span className="text-sm font-mono w-10" style={{ color: "var(--text-primary)" }}>{fmt(duration)}</span>
          <div className="flex-1 flex items-center gap-0.5 h-5 overflow-hidden">
            {Array.from({ length: 24 }).map((_, i) => (
              <div
                key={i}
                className="flex-1 rounded-full bg-red-400"
                style={{
                  height: `${30 + Math.sin(Date.now() / 300 + i) * 60}%`,
                  opacity: 0.5 + Math.abs(Math.sin(i * 0.7)) * 0.5,
                }}
              />
            ))}
          </div>
          <button
            onClick={stopRecording}
            className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: "var(--brand)" }}
          >
            <Square size={14} className="text-white" fill="white" />
          </button>
          <button onClick={handleCancel} className="p-1 rounded-lg hover:bg-[var(--bg-hover)] flex-shrink-0">
            <X size={16} style={{ color: "var(--text-muted)" }} />
          </button>
        </>
      )}
    </div>
  );
}
