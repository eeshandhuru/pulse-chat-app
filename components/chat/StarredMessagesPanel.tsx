"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Avatar } from "@/components/ui/Avatar";
import { X, Star } from "lucide-react";
import { formatMessageTime } from "@/lib/utils";

interface StarredMessagesPanelProps {
  clerkId: string;
  onClose: () => void;
  onSelectConversation: (id: Id<"conversations">) => void;
}

export function StarredMessagesPanel({ clerkId, onClose, onSelectConversation }: StarredMessagesPanelProps) {
  const starred = useQuery(api.messages.getStarredMessages, { clerkId });
  const toggleStar = useMutation(api.messages.toggleStarMessage);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.7)" }}>
      <div
        className="w-full max-w-md rounded-2xl flex flex-col overflow-hidden"
        style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)", maxHeight: "80vh" }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center gap-2">
            <Star size={16} className="text-yellow-400" fill="currentColor" />
            <h2 className="font-display font-bold text-base" style={{ color: "var(--text-primary)" }}>Starred Messages</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--bg-hover)] transition-colors">
            <X size={18} style={{ color: "var(--text-secondary)" }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {!starred || starred.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Star size={36} style={{ color: "var(--text-muted)" }} />
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>No starred messages yet</p>
            </div>
          ) : (
            starred.map((item: any) => (
              <div
                key={item._id}
                className="flex items-start gap-3 px-4 py-3 border-b hover:bg-[var(--bg-hover)] transition-colors"
                style={{ borderColor: "var(--border)" }}
              >
                <Avatar name={item.message?.sender?.name ?? "?"} imageUrl={item.message?.sender?.imageUrl} size="sm" clickable={false} />
                <div
                  className="flex-1 min-w-0 cursor-pointer"
                  onClick={() => { onSelectConversation(item.conversationId); onClose(); }}
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <p className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                      {item.message?.sender?.name}
                      <span className="font-normal ml-1" style={{ color: "var(--text-muted)" }}>
                        in {item.conversation?.isGroup ? item.conversation?.groupName : "DM"}
                      </span>
                    </p>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                      {formatMessageTime(item.message?._creationTime)}
                    </p>
                  </div>
                  <p className="text-sm truncate" style={{ color: "var(--text-primary)" }}>
                    {item.message?.isDeleted ? "This message was deleted" : item.message?.content}
                  </p>
                </div>
                <button
                  onClick={() => toggleStar({ messageId: item.messageId, clerkId })}
                  className="p-1 rounded flex-shrink-0"
                  title="Unstar"
                >
                  <Star size={14} className="text-yellow-400" fill="currentColor" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
