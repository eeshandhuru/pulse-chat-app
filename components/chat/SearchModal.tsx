"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { X, Search, MessageSquare } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { formatMessageTime } from "@/lib/utils";

interface SearchModalProps {
  clerkId: string;
  conversationId?: Id<"conversations">;
  onClose: () => void;
  onSelectConversation?: (id: Id<"conversations">) => void;
}

export function SearchModal({ clerkId, conversationId, onClose, onSelectConversation }: SearchModalProps) {
  const [query, setQuery] = useState("");

  const results = useQuery(
    api.messages.searchMessages,
    query.trim().length >= 2 ? { query, clerkId, conversationId } : "skip"
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4" style={{ background: "rgba(0,0,0,0.7)" }}>
      <div
        className="w-full max-w-lg rounded-2xl flex flex-col overflow-hidden animate-fade-in"
        style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)", maxHeight: "70vh" }}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b" style={{ borderColor: "var(--border)" }}>
          <Search size={16} style={{ color: "var(--text-muted)" }} />
          <input
            autoFocus
            type="text"
            placeholder={conversationId ? "Search in this conversation..." : "Search all messages..."}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 text-sm outline-none bg-transparent"
            style={{ color: "var(--text-primary)" }}
          />
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--bg-hover)]">
            <X size={16} style={{ color: "var(--text-muted)" }} />
          </button>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto">
          {query.trim().length < 2 ? (
            <p className="text-sm text-center py-8" style={{ color: "var(--text-muted)" }}>
              Type at least 2 characters to search
            </p>
          ) : results === undefined ? (
            <p className="text-sm text-center py-8" style={{ color: "var(--text-muted)" }}>Searching...</p>
          ) : results.length === 0 ? (
            <p className="text-sm text-center py-8" style={{ color: "var(--text-muted)" }}>No messages found</p>
          ) : (
            results.map((result: any) => {
              const isGroup = result.conversation?.isGroup;
              const convName = isGroup
                ? result.conversation?.groupName ?? "Group"
                : result.sender?.name ?? "Unknown";
              return (
                <button
                  key={result._id}
                  onClick={() => {
                    onSelectConversation?.(result.conversationId);
                    onClose();
                  }}
                  className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <Avatar name={result.sender?.name ?? "?"} imageUrl={result.sender?.imageUrl} size="sm" clickable={false} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                        {result.sender?.name}
                        {!conversationId && <span className="font-normal ml-1" style={{ color: "var(--text-muted)" }}>in {convName}</span>}
                      </p>
                      <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                        {formatMessageTime(result._creationTime)}
                      </p>
                    </div>
                    <p className="text-sm truncate" style={{ color: "var(--text-primary)" }}>
                      {highlightMatch(result.content, query)}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function highlightMatch(text: string, query: string) {
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark style={{ background: "var(--brand-dim)", color: "var(--brand-light)", borderRadius: "2px" }}>
        {text.slice(idx, idx + query.length)}
      </mark>
      {text.slice(idx + query.length)}
    </>
  );
}
