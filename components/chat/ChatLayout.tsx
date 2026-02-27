"use client";

import { useState } from "react";
import { Sidebar } from "./Sidebar";
import { ChatWindow } from "./ChatWindow";
import { Id } from "@/convex/_generated/dataModel";

interface ChatLayoutProps {
  clerkId: string;
  currentUser: any;
}

export function ChatLayout({ clerkId, currentUser }: ChatLayoutProps) {
  const [activeConversationId, setActiveConversationId] =
    useState<Id<"conversations"> | null>(null);
  const [showChat, setShowChat] = useState(false); // for mobile

  const handleSelectConversation = (id: Id<"conversations">) => {
    setActiveConversationId(id);
    setShowChat(true);
  };

  const handleBack = () => {
    setShowChat(false);
  };

  return (
    <div className="h-full flex overflow-hidden" style={{ background: "var(--bg-primary)" }}>
      {/* Sidebar */}
      <div
        className={`
          w-full md:w-80 lg:w-96 flex-shrink-0
          flex flex-col
          border-r border-[var(--border)]
          ${showChat ? "hidden md:flex" : "flex"}
        `}
        style={{ background: "var(--bg-secondary)" }}
      >
        <Sidebar
          clerkId={clerkId}
          currentUser={currentUser}
          activeConversationId={activeConversationId}
          onSelectConversation={handleSelectConversation}
        />
      </div>

      {/* Chat window */}
      <div
        className={`
          flex-1 flex flex-col min-w-0
          ${showChat ? "flex" : "hidden md:flex"}
        `}
      >
        {activeConversationId ? (
          <ChatWindow
            conversationId={activeConversationId}
            clerkId={clerkId}
            currentUser={currentUser}
            onBack={handleBack}
          />
        ) : (
          <EmptyState />
        )}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div
      className="flex-1 flex flex-col items-center justify-center gap-4 p-8"
      style={{ background: "var(--bg-primary)" }}
    >
      <div className="relative">
        <div className="w-20 h-20 rounded-2xl bg-brand-500/10 flex items-center justify-center">
          <svg className="w-10 h-10 text-brand-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </div>
      </div>
      <div className="text-center">
        <h3 className="font-display font-semibold text-xl" style={{ color: "var(--text-primary)" }}>
          No conversation selected
        </h3>
        <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
          Choose a conversation from the sidebar or start a new one
        </p>
      </div>
    </div>
  );
}
