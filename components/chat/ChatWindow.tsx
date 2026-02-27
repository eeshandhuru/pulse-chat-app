"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Avatar } from "@/components/ui/Avatar";
import { MessageBubble } from "./MessageBubble";
import { MessageSkeleton } from "@/components/ui/Skeleton";
import { InfoPanel } from "./InfoPanel";
import { VoiceRecorder } from "./VoiceRecorder";
import { SearchModal } from "./SearchModal";
import { MediaGallery } from "./MediaGallery";
import { ArrowLeft, Send, ChevronDown, Paperclip, X, Info, Reply, Mic, Search, Images, Pin } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatWindowProps {
  conversationId: Id<"conversations">;
  clerkId: string;
  currentUser: any;
  onBack: () => void;
}

interface PendingFile { file: File; preview?: string; }

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

export function ChatWindow({ conversationId, clerkId, currentUser, onBack }: ChatWindowProps) {
  const [messageText, setMessageText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [newMessageCount, setNewMessageCount] = useState(0);
  const [showInfo, setShowInfo] = useState(false);
  const [pendingFile, setPendingFile] = useState<PendingFile | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [replyTo, setReplyTo] = useState<any>(null);
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showMediaGallery, setShowMediaGallery] = useState(false);
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionedUserIds, setMentionedUserIds] = useState<Id<"users">[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevMessageCountRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const suppressMentionRef = useRef(false);
  const draftSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const conversation = useQuery(api.conversations.getConversationById, { conversationId, clerkId });
  const messages = useQuery(api.messages.getMessages, { conversationId });
  const typingUsers = useQuery(api.typing.getTypingUsers, { conversationId, clerkId });
  const pinnedMessage = useQuery(api.messages.getPinnedMessage, { conversationId });
  const draft = useQuery(api.drafts.getDraft, { clerkId, conversationId });

  const sendMessage = useMutation(api.messages.sendMessage);
  const sendFileMessage = useMutation(api.files.sendFileMessage);
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const setTyping = useMutation(api.typing.setTyping);
  const markAsRead = useMutation(api.readReceipts.markAsRead);
  const saveDraft = useMutation(api.drafts.saveDraft);

  // Load draft only when conversation changes, not on every draft update
  const draftLoadedRef = useRef<string | null>(null);
  useEffect(() => {
    if (draftLoadedRef.current === conversationId) return; // already loaded for this conv
    if (draft !== undefined) {
      // draft query has resolved — load it once then mark as done
      draftLoadedRef.current = conversationId;
      if (draft?.content) setMessageText(draft.content);
      else setMessageText("");
    }
  }, [draft, conversationId]);

  // Keep a ref always pointing to latest messageText so the cleanup closure is never stale
  const messageTextRef = useRef(messageText);
  useEffect(() => { messageTextRef.current = messageText; }, [messageText]);

  // Save draft when switching conversations (cleanup of previous conv)
  useEffect(() => {
    return () => {
      saveDraft({ clerkId, conversationId, content: messageTextRef.current });
    };
  }, [conversationId]); // intentionally only re-run when conversation changes

  useEffect(() => { if (conversationId && clerkId) markAsRead({ conversationId, clerkId }); }, [conversationId, clerkId]);

  useEffect(() => {
    if (messages && isAtBottom) {
      const last = messages[messages.length - 1];
      markAsRead({ conversationId, clerkId, lastReadMessageId: last?._id });
    }
  }, [messages, isAtBottom]);

  useEffect(() => {
    if (!messages) return;
    const count = messages.length;
    if (count > prevMessageCountRef.current) {
      if (isAtBottom) { scrollToBottom(); setNewMessageCount(0); }
      else setNewMessageCount((n) => n + (count - prevMessageCountRef.current));
    }
    prevMessageCountRef.current = count;
  }, [messages?.length]);

  useEffect(() => { if (messages?.length) scrollToBottom("auto"); }, [conversationId]);
  useEffect(() => { if (replyTo) textareaRef.current?.focus(); }, [replyTo]);

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => messagesEndRef.current?.scrollIntoView({ behavior });

  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const atBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
    setIsAtBottom(atBottom);
    if (atBottom) setNewMessageCount(0);
  }, []);

  const handleTyping = () => {
    setTyping({ conversationId, clerkId, isTyping: true });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => setTyping({ conversationId, clerkId, isTyping: false }), 2000);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setMessageText(val);
    messageTextRef.current = val; // keep ref in sync
    if (!pendingFile) handleTyping();

    // Debounced draft save (300ms) so sidebar always reflects the latest text
    if (draftSaveTimerRef.current) clearTimeout(draftSaveTimerRef.current);
    draftSaveTimerRef.current = setTimeout(() => {
      saveDraft({ clerkId, conversationId, content: val });
    }, 300);

    // Detect @mention
    if (suppressMentionRef.current) {
      suppressMentionRef.current = false;
      setShowMentionMenu(false);
      return;
    }
    const lastAt = val.lastIndexOf("@");
    if (lastAt !== -1 && (lastAt === 0 || val[lastAt - 1] === " " || val[lastAt - 1] === "\n")) {
      // Only capture up to the next space-after-space or end of string
      // This allows single spaces in names (e.g. "John D") but stops at word boundary after selection
      const textAfterAt = val.slice(lastAt + 1);
      // Stop query at newline or two consecutive spaces
      const stopMatch = textAfterAt.match(/\n|  /);
      const query = stopMatch ? textAfterAt.slice(0, stopMatch.index) : textAfterAt;
      setMentionQuery(query);
      setShowMentionMenu(isGroup && query.length <= 30);
    } else {
      setShowMentionMenu(false);
    }
  };

  const insertMention = (member: any) => {
    const lastAt = messageText.lastIndexOf("@");
    const before = messageText.slice(0, lastAt);
    // mentionQuery is everything after the last @, replace all of it with the chosen name
    const after = messageText.slice(lastAt + 1 + mentionQuery.length);
    const newText = `${before}@${member.name} ${after}`;
    suppressMentionRef.current = true;
    setMessageText(newText);
    setMentionedUserIds((prev) =>
      prev.includes(member._id) ? prev : [...prev, member._id]
    );
    setShowMentionMenu(false);
    setMentionQuery("");
    textareaRef.current?.focus();
  };

  const handleSend = async () => {
    if (pendingFile) { await handleFileSend(); return; }
    if (!messageText.trim() || isSending) return;
    const content = messageText.trim();
    setMessageText("");
    messageTextRef.current = ""; // keep ref in sync so unmount cleanup doesn't re-save
    setSendError(null);
    setIsSending(true);
    saveDraft({ clerkId, conversationId, content: "" });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    setTyping({ conversationId, clerkId, isTyping: false });
    const replyToId = replyTo?._id;
    const mentions = mentionedUserIds.length ? mentionedUserIds : undefined;
    setReplyTo(null);
    setMentionedUserIds([]);
    try {
      await sendMessage({ conversationId, clerkId, content, replyToId, mentionedUserIds: mentions });
    } catch {
      setSendError(content);
      setMessageText(content);
    } finally {
      setIsSending(false);
    }
  };

  const handleFileSend = async () => {
    if (!pendingFile) return;
    setIsUploading(true);
    try {
      const uploadUrl = await generateUploadUrl();
      const res = await fetch(uploadUrl, { method: "POST", body: pendingFile.file, headers: { "Content-Type": pendingFile.file.type } });
      const { storageId } = await res.json();
      await sendFileMessage({ conversationId, clerkId, fileId: storageId, fileName: pendingFile.file.name, fileSize: pendingFile.file.size, mimeType: pendingFile.file.type });
      setPendingFile(null);
    } catch (err) { console.error("Upload failed", err); }
    finally { setIsUploading(false); }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) {
      alert(`File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB.`);
      e.target.value = "";
      return;
    }
    const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
    setPendingFile({ file, preview });
    e.target.value = "";
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (showMentionMenu && (e.key === "Escape")) { setShowMentionMenu(false); return; }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const isGroup = conversation?.isGroup ?? false;
  const otherUser = !isGroup ? conversation?.participants?.find((p: any) => p?.clerkId !== clerkId) : null;
  const blockStatus = useQuery(
    api.blocks.isBlockedBetween,
    !isGroup && otherUser?._id ? { clerkId, otherUserId: otherUser._id } : "skip"
  );
  const headerName = isGroup ? conversation?.groupName ?? "Group Chat" : otherUser?.name ?? "...";
  const headerSub = isGroup ? `${conversation?.participants?.length ?? 0} members` : otherUser?.isOnline ? "Online" : otherUser?.lastSeen ? formatLastSeen(otherUser.lastSeen) : "Offline";
  const isAdmin = isGroup && conversation?.groupAdmins?.includes(currentUser?._id);
  const pinnedMsgId = pinnedMessage?._id;

  const groupMembers = isGroup ? conversation?.participants?.filter((p: any) => p?.clerkId !== clerkId) : [];
  const mentionFiltered = groupMembers?.filter((m: any) => {
    const q = mentionQuery.toLowerCase();
    const username = m?.username || m?.name?.toLowerCase().replace(/[^a-z0-9]/g, "");
    return username?.includes(q) || m?.name?.toLowerCase().includes(q);
  }) ?? [];

  return (
    <div className="flex flex-1 min-w-0 h-full overflow-hidden">
      <div className="flex flex-col flex-1 min-w-0 h-full" style={{ background: "var(--bg-primary)" }}>
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)] flex-shrink-0" style={{ background: "var(--bg-secondary)" }}>
          <button onClick={onBack} className="md:hidden p-2 rounded-lg hover:bg-[var(--bg-hover)] transition-colors">
            <ArrowLeft size={18} style={{ color: "var(--text-secondary)" }} />
          </button>
          {conversation ? (
            <>
              <Avatar name={headerName} imageUrl={isGroup ? conversation.groupImage : otherUser?.imageUrl} isOnline={isGroup ? undefined : otherUser?.isOnline} size="md" />
              <div className="flex-1 min-w-0">
                <h2 className="font-display font-semibold text-base truncate" style={{ color: "var(--text-primary)" }}>{headerName}</h2>
                <p className="text-xs" style={{ color: otherUser?.isOnline && !isGroup ? "#22c55e" : "var(--text-muted)" }}>{headerSub}</p>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full skeleton" />
              <div className="space-y-1"><div className="h-4 w-28 skeleton rounded" /><div className="h-3 w-16 skeleton rounded" /></div>
            </div>
          )}
          <div className="flex items-center gap-1">
            <button onClick={() => setShowSearch(true)} className="p-2 rounded-lg hover:bg-[var(--bg-hover)] transition-colors" title="Search"><Search size={16} style={{ color: "var(--text-secondary)" }} /></button>
            <button onClick={() => setShowMediaGallery(true)} className="p-2 rounded-lg hover:bg-[var(--bg-hover)] transition-colors" title="Media"><Images size={16} style={{ color: "var(--text-secondary)" }} /></button>
            <button onClick={() => setShowInfo(!showInfo)} className={cn("p-2 rounded-lg transition-colors", showInfo ? "bg-[var(--brand-dim)]" : "hover:bg-[var(--bg-hover)]")}><Info size={18} style={{ color: showInfo ? "var(--brand-light)" : "var(--text-secondary)" }} /></button>
          </div>
        </div>

        {/* Pinned message banner */}
        {pinnedMessage && !pinnedMessage.isDeleted && (
          <div className="flex items-center gap-2 px-4 py-2 border-b cursor-pointer hover:bg-[var(--bg-hover)]" style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}>
            <Pin size={13} style={{ color: "var(--brand-light)", flexShrink: 0 }} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold" style={{ color: "var(--brand-light)" }}>Pinned message</p>
              <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>{pinnedMessage.content}</p>
            </div>
          </div>
        )}

        {/* Messages */}
        <div ref={scrollContainerRef} onScroll={handleScroll} className="flex-1 overflow-y-auto px-4 py-4 relative">
          {messages === undefined ? (
            <div className="space-y-4">{Array.from({ length: 6 }).map((_, i) => <MessageSkeleton key={i} isOwn={i % 3 === 0} />)}</div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 opacity-60">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{ background: "var(--bg-tertiary)" }}><Send size={24} style={{ color: "var(--text-muted)" }} /></div>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>No messages yet. Say hello! 👋</p>
            </div>
          ) : (
            <div className="space-y-1">
              {messages.map((message, index) => {
                const isOwn = message.sender?.clerkId === clerkId;
                const prevMessage = messages[index - 1];
                const showAvatar = !isOwn && (!prevMessage || prevMessage.sender?._id !== message.sender?._id);
                return (
                  <MessageBubble
                    key={message._id}
                    message={message}
                    isOwn={isOwn}
                    showAvatar={showAvatar}
                    clerkId={clerkId}
                    isGroup={isGroup}
                    onReply={setReplyTo}
                    conversationId={conversationId}
                    isAdmin={isAdmin}
                    isPinned={message._id === pinnedMsgId}
                    participants={conversation?.participants ?? []}
                  />
                );
              })}
              {typingUsers && typingUsers.length > 0 && (
                <div className="flex items-end gap-2 mt-2">
                  <Avatar name={typingUsers[0]?.name ?? "?"} imageUrl={typingUsers[0]?.imageUrl} size="sm" />
                  <div className="px-4 py-3 rounded-2xl rounded-bl-sm" style={{ background: "var(--bg-tertiary)" }}>
                    <div className="flex gap-1"><span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" /></div>
                  </div>
                </div>
              )}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Scroll to bottom */}
        {!isAtBottom && (
          <div className="absolute bottom-20 right-6 z-10">
            <button onClick={() => { scrollToBottom(); setNewMessageCount(0); }} className="flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium shadow-lg hover:scale-105 transition-all" style={{ background: "var(--brand)", color: "white" }}>
              <ChevronDown size={14} />{newMessageCount > 0 ? `${newMessageCount} new` : "Scroll down"}
            </button>
          </div>
        )}

        {/* Send error */}
        {sendError && (
          <div className="mx-4 mb-2 px-4 py-2 rounded-xl flex items-center justify-between text-sm" style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)" }}>
            <span style={{ color: "#fca5a5" }}>Failed to send.</span>
            <button onClick={() => { handleSend(); setSendError(null); }} className="font-medium ml-2" style={{ color: "#f87171" }}>Retry</button>
          </div>
        )}

        {/* Voice recorder */}
        {showVoiceRecorder && (
          <div className="mx-4 mb-2">
            <VoiceRecorder conversationId={conversationId} clerkId={clerkId} onClose={() => setShowVoiceRecorder(false)} />
          </div>
        )}

        {/* Reply banner */}
        {replyTo && (
          <div className="mx-4 mb-1 px-4 py-2 rounded-xl flex items-center gap-3" style={{ background: "var(--bg-tertiary)", borderLeft: "3px solid var(--brand)" }}>
            <Reply size={14} style={{ color: "var(--brand-light)", flexShrink: 0 }} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold" style={{ color: "var(--brand-light)" }}>Replying to {replyTo.sender?.name}</p>
              <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                {replyTo.isDeleted ? "Deleted" : replyTo.messageType === "image" ? "📷 Image" : replyTo.messageType === "video" ? "🎥 Video" : replyTo.messageType === "file" ? `📎 ${replyTo.fileName}` : replyTo.content}
              </p>
            </div>
            <button onClick={() => setReplyTo(null)} className="p-1 rounded hover:bg-[var(--bg-hover)]"><X size={14} style={{ color: "var(--text-muted)" }} /></button>
          </div>
        )}

        {/* File preview */}
        {pendingFile && (
          <div className="mx-4 mb-2 p-3 rounded-xl flex items-center gap-3" style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)" }}>
            {pendingFile.preview ? (
              <img src={pendingFile.preview} alt="" className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
            ) : (
              <div className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "var(--brand-dim)" }}>
                <Paperclip size={18} style={{ color: "var(--brand-light)" }} />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>{pendingFile.file.name}</p>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>{(pendingFile.file.size / 1024).toFixed(1)} KB</p>
            </div>
            <button onClick={() => setPendingFile(null)} className="p-1 rounded-lg hover:bg-[var(--bg-hover)]"><X size={16} style={{ color: "var(--text-muted)" }} /></button>
          </div>
        )}

        {/* @mention autocomplete */}
        {showMentionMenu && mentionFiltered.length > 0 && (
          <div className="mx-4 mb-1 rounded-xl overflow-hidden shadow-lg" style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}>
            {mentionFiltered.slice(0, 5).map((member: any) => (
              <button key={member._id} onClick={() => insertMention(member)} className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-[var(--bg-hover)] transition-colors">
                <Avatar name={member.name} imageUrl={member.imageUrl} size="sm" clickable={false} />
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>@{member.username || member.name.toLowerCase().replace(/[^a-z0-9]/g, "")}</span>
                  <span className="text-xs truncate" style={{ color: "var(--text-muted)" }}>{member.name}</span>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        <div className="px-4 py-3 border-t border-[var(--border)] flex-shrink-0" style={{ background: "var(--bg-secondary)" }}>
          {blockStatus?.blocked ? (
            <div className="flex items-center justify-center py-3 rounded-xl text-sm" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#f87171" }}>
              {blockStatus.iBlockedThem
                ? "You have blocked this user. Unblock them to send messages."
                : "You cannot send messages to this user."}
            </div>
          ) : (
          <>
          <div className="flex items-end gap-2 rounded-2xl px-3 py-2" style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)" }}>
            <button onClick={() => fileInputRef.current?.click()} className="flex-shrink-0 p-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-colors mb-0.5">
              <Paperclip size={16} style={{ color: "var(--text-muted)" }} />
            </button>
            <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar" />

            <textarea
              ref={textareaRef}
              value={messageText}
              onChange={handleTextChange}
              onKeyDown={handleKeyDown}
              placeholder={pendingFile ? "Add a caption..." : replyTo ? `Reply to ${replyTo.sender?.name ?? ""}...` : isGroup ? "Message... (@ to mention)" : "Type a message..."}
              rows={1}
              className="flex-1 resize-none text-sm outline-none bg-transparent py-1 max-h-32"
              style={{ color: "var(--text-primary)" }}
            />

            {/* Voice message button */}
            {!messageText.trim() && !pendingFile && (
              <button onClick={() => setShowVoiceRecorder(!showVoiceRecorder)} className="flex-shrink-0 p-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-colors mb-0.5" style={{ color: showVoiceRecorder ? "var(--brand-light)" : "var(--text-muted)" }}>
                <Mic size={16} />
              </button>
            )}

            <button
              onClick={handleSend}
              disabled={(!messageText.trim() && !pendingFile) || isSending || isUploading}
              className={cn("flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center transition-all mb-0.5", (messageText.trim() || pendingFile) && !isSending && !isUploading ? "hover:scale-105" : "opacity-40 cursor-not-allowed")}
              style={{ background: (messageText.trim() || pendingFile) && !isSending && !isUploading ? "var(--brand)" : "var(--bg-hover)" }}
            >
              {isUploading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Send size={15} className="text-white" />}
            </button>
          </div>
          <p className="text-xs mt-1.5 ml-1" style={{ color: "var(--text-muted)" }}>Enter to send · Shift+Enter for new line</p>
          </>
          )}
        </div>
      </div>

      {showInfo && conversation && (
        <InfoPanel conversation={conversation} clerkId={clerkId} currentUser={currentUser} onClose={() => setShowInfo(false)} onLeft={() => { setShowInfo(false); onBack(); }} />
      )}

      {showSearch && <SearchModal clerkId={clerkId} conversationId={conversationId} onClose={() => setShowSearch(false)} />}
      {showMediaGallery && <MediaGallery conversationId={conversationId} onClose={() => setShowMediaGallery(false)} />}
    </div>
  );
}

function formatLastSeen(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return "Last seen just now";
  if (mins < 60) return `Last seen ${mins}m ago`;
  if (hours < 24) {
    const t = new Date(ts);
    return `Last seen today at ${t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  }
  if (days === 1) {
    const t = new Date(ts);
    return `Last seen yesterday at ${t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  }
  return `Last seen ${new Date(ts).toLocaleDateString()}`;
}
