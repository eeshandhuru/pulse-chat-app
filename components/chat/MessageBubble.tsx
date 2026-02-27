"use client";

import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { Avatar } from "@/components/ui/Avatar";
import { formatMessageTime, cn } from "@/lib/utils";
import { Trash2, Smile, Search, Reply, Forward, Edit2, Star, Pin, Check, X } from "lucide-react";
import { FileMessage } from "./FileMessage";
import { ForwardModal } from "./ForwardModal";

// ─── Emoji categories (abbreviated for space) ───────────────────────────────
const EMOJI_CATEGORIES = [
  { name: "Smileys", icon: "😀", emojis: ["😀","😃","😄","😁","😆","😅","🤣","😂","🙂","🙃","😉","😊","😇","🥰","😍","🤩","😘","😗","😚","😙","🥲","😋","😛","😜","🤪","😝","🤑","🤗","🤭","🤫","🤔","🤐","🤨","😐","😑","😶","😏","😒","🙄","😬","🤥","😌","😔","😪","🤤","😴","😷","🤒","🤕","🤢","🤮","🤧","🥵","🥶","🥴","😵","🤯","🤠","🥸","😎","🤓","🧐","😕","😟","🙁","☹️","😮","😯","😲","😳","🥺","😦","😧","😨","😰","😥","😢","😭","😱","😖","😣","😞","😓","😩","😫","🥱","😤","😡","😠","🤬","😈","👿","💀","☠️","💩","🤡","👹","👺","👻","👽","👾","🤖"] },
  { name: "Gestures", icon: "👋", emojis: ["👋","🤚","🖐️","✋","🖖","👌","🤌","🤏","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","🖕","👇","☝️","👍","👎","✊","👊","🤛","🤜","👏","🙌","👐","🤲","🤝","🙏","✍️","💅","🤳","💪","🦾","🦵","🦶","👂","🦻","👃","🧠","🦷","🦴","👀","👁️","👅","👄","💋"] },
  { name: "People", icon: "👶", emojis: ["👶","🧒","👦","👧","🧑","👱","👨","🧔","👩","🧓","👴","👵","🙍","🙎","🙅","🙆","💁","🙋","🧏","🙇","🤦","🤷","👮","🕵️","💂","🥷","👷","🤴","👸","👳","👲","🧕","🤵","👰","🤰","🤱","👼","🎅","🤶","🧙","🧝","🧛","🧟","🧞","🧜","🧚"] },
  { name: "Animals", icon: "🐶", emojis: ["🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐨","🐯","🦁","🐮","🐷","🐸","🐵","🙈","🙉","🙊","🐔","🐧","🐦","🐤","🦆","🦅","🦉","🦇","🐺","🐗","🐴","🦄","🐝","🐛","🦋","🐌","🐞","🐜","🦟","🦗","🐢","🐍","🦎","🐙","🦑","🦐","🦀","🐡","🐠","🐟","🐬","🐳","🐋","🦈","🐊","🐘","🦒","🦓","🦁","🐎","🐐","🦌","🐕","🐈","🐓","🦃","🦚","🦜","🦢","🕊️","🐇","🦔"] },
  { name: "Food", icon: "🍎", emojis: ["🍎","🍐","🍊","🍋","🍌","🍉","🍇","🍓","🫐","🍒","🍑","🥭","🍍","🥥","🥝","🍅","🍆","🥑","🥦","🥬","🥒","🌶️","🧄","🧅","🥔","🍞","🥐","🥖","🥨","🧀","🥚","🍳","🧈","🥞","🧇","🥓","🥩","🍗","🍖","🌭","🍔","🍟","🍕","🌮","🌯","🥙","🍲","🥗","🍿","🍱","🍜","🍝","🍣","🍤","🍦","🍧","🍨","🍩","🍪","🎂","🍰","🧁","🍫","🍬","🍭","🥛","☕","🍵","🥤","🧋","🍺","🍻","🥂","🍷","🥃","🍸","🍹","🍾"] },
  { name: "Travel", icon: "✈️", emojis: ["🚗","🚕","🚙","🚌","🏎️","🚓","🚑","🚒","🚐","🛻","🚚","🚛","🚜","🏍️","🛵","🚲","🛴","⛵","🚤","🛥️","🚢","✈️","🛩️","🚁","🚀","🛸","🗺️","🏔️","⛰️","🌋","🏕️","🏖️","🏜️","🏝️","🏞️","🏟️","🏛️","🏗️","🏘️","🏠","🏡","🏢","🏥","🏦","🏨","🏪","🏫","🏬","🏭","🏯","🏰","💒","🗼","🗽","⛪","🕌","🕍","⛩️","🌁","🌃","🏙️","🌄","🌅","🌆","🌇","🌉","🌌"] },
  { name: "Activities", icon: "⚽", emojis: ["⚽","🏀","🏈","⚾","🥎","🎾","🏐","🏉","🥏","🎱","🏓","🏸","🏒","🥍","🏑","🏏","🪃","🥅","⛳","🪁","🎣","🤿","🎽","🎿","🛷","🥌","🎯","🪀","🪆","🎮","🎲","♟️","🧩","🧸","🎭","🎨","🎰","🎪","🤹","🎠","🎡","🎢","🎤","🎧","🎼","🎹","🥁","🎷","🎺","🎸","🎻","🎬","🎥"] },
  { name: "Objects", icon: "💡", emojis: ["💡","🔦","🕯️","🧨","✨","🎉","🎊","🎈","🎁","🎀","🪄","🔮","🧿","📱","💻","🖥️","⌨️","🖱️","💾","💿","📷","📸","📹","📺","📻","⏱️","⏰","⌚","⏳","📡","🔋","🔌","💰","💳","💎","⚖️","🧲","🔧","🔨","⚒️","🛠️","🔑","🗝️","🔒","🔓","🚪","🛏️","🛋️","🚽","🚿","🛁","🧴","🧷","🧹","🧺","🧻","🧼","🧯","🔭","🔬","💊","🩹","🩺"] },
  { name: "Symbols", icon: "❤️", emojis: ["❤️","🧡","💛","💚","💙","💜","🖤","🤍","🤎","💔","❤️‍🔥","❤️‍🩹","💕","💞","💓","💗","💖","💘","💝","💟","☮️","✝️","☪️","🕉️","☸️","✡️","🔯","☯️","🛐","⭐","🌟","💫","✨","🌈","☀️","🌤️","⛅","☁️","🌧️","⛈️","🌩️","🌨️","❄️","☃️","⛄","🌬️","💨","🌊","🌀","🌁","❗","❕","❓","❔","‼️","⁉️","⚠️","♻️","✅","❌","⭕","🛑","💯","🔔","💬","💭","🗯️","💥","🎆","🎇","🎑","🎐"] },
];

interface MessageBubbleProps {
  message: {
    _id: Id<"messages">;
    _creationTime: number;
    content: string;
    isDeleted: boolean;
    isEdited?: boolean;
    senderId: Id<"users">;
    sender?: any;
    messageType?: string;
    fileId?: Id<"_storage">;
    fileName?: string;
    fileSize?: number;
    mimeType?: string;
    mentionedUserIds?: Id<"users">[];
    replyTo?: { _id: Id<"messages">; content: string; isDeleted: boolean; sender?: any; messageType?: string; fileName?: string } | null;
    forwardedFromId?: Id<"messages"> | null;
    reactions?: Array<{ emoji: string; userIds: Id<"users">[] }>;
  };
  isOwn: boolean;
  showAvatar: boolean;
  clerkId: string;
  isGroup: boolean;
  onReply: (message: any) => void;
  conversationId: Id<"conversations">;
  isAdmin?: boolean;
  isPinned?: boolean;
  participants?: any[];
}

export function MessageBubble({
  message, isOwn, showAvatar, clerkId, isGroup, onReply, conversationId, isAdmin, isPinned, participants = [],
}: MessageBubbleProps) {
  const [showActions, setShowActions] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [activeCategory, setActiveCategory] = useState(0);
  const [emojiSearch, setEmojiSearch] = useState("");
  const [pickerOpenUpward, setPickerOpenUpward] = useState(false);
  const [showForwardModal, setShowForwardModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [showReadReceipts, setShowReadReceipts] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);

  const deleteMessage = useMutation(api.messages.deleteMessage);
  const toggleReaction = useMutation(api.messages.toggleReaction);
  const editMessage = useMutation(api.messages.editMessage);
  const toggleStar = useMutation(api.messages.toggleStarMessage);
  const pinMsg = useMutation(api.messages.pinMessage);

  const isStarred = useQuery(api.messages.isMessageStarred, { messageId: message._id, clerkId });
  const readReceipts = useQuery(
    api.messages.getMessageReadReceipts,
    showReadReceipts && isOwn ? { messageId: message._id, conversationId } : "skip"
  );

  useEffect(() => {
    if (!showReactionPicker) return;
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowReactionPicker(false); setEmojiSearch("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showReactionPicker]);

  useEffect(() => {
    if (isEditing) editRef.current?.focus();
  }, [isEditing]);

  const handleDelete = async () => { await deleteMessage({ messageId: message._id, clerkId }); setShowActions(false); };
  const handleReaction = async (emoji: string) => { await toggleReaction({ messageId: message._id, clerkId, emoji }); setShowReactionPicker(false); setEmojiSearch(""); setShowActions(false); };
  const handleEdit = async () => {
    if (editContent.trim() === message.content) { setIsEditing(false); return; }
    await editMessage({ messageId: message._id, clerkId, newContent: editContent.trim() });
    setIsEditing(false);
  };
  const handleStar = async () => { await toggleStar({ messageId: message._id, clerkId }); };
  const handlePin = async () => { await pinMsg({ conversationId, messageId: isPinned ? undefined : message._id, clerkId }); };

  const reactions = message.reactions ?? [];
  const searchResults = emojiSearch.trim() ? EMOJI_CATEGORIES.flatMap((c) => c.emojis).filter((e) => e.includes(emojiSearch)) : null;
  const displayEmojis = searchResults ?? EMOJI_CATEGORIES[activeCategory].emojis;

  // Derive mention identifiers (usernames) from participants filtered to mentioned user IDs
  const mentionNames: string[] = message.mentionedUserIds?.length
    ? participants
        .filter((p) => p && message.mentionedUserIds!.includes(p._id))
        .map((p) => (p.username || p.name.toLowerCase().replace(/[^a-z0-9]/g, "")) as string)
    : [];

  const renderContent = () => {
    if (message.isDeleted) return (
      <span style={{ color: isOwn ? "rgba(255,255,255,0.7)" : "var(--text-muted)" }}>This message was deleted</span>
    );
    if (message.fileId && message.messageType && message.messageType !== "text") {
      if (message.messageType === "audio") {
        return <AudioMessage fileId={message.fileId} isOwn={isOwn} content={message.content} />;
      }
      return (
        <FileMessage fileId={message.fileId} fileName={message.fileName ?? message.content}
          fileSize={message.fileSize} mimeType={message.mimeType} messageType={message.messageType} isOwn={isOwn} />
      );
    }
    // Render with @mentions highlighted using actual sender names from context
    if (message.mentionedUserIds?.length) {
      return <p className="whitespace-pre-wrap">{renderWithMentions(message.content, mentionNames)}</p>;
    }
    return <p className="whitespace-pre-wrap">{message.content}</p>;
  };

  return (
    <div
      className={cn("flex items-end gap-2 mb-1 group message-enter", isOwn ? "flex-row-reverse" : "flex-row")}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => { if (!showReactionPicker) setShowActions(false); }}
    >
      {!isOwn && (
        <div className="w-8 flex-shrink-0">
          {showAvatar ? <Avatar name={message.sender?.name ?? "?"} imageUrl={message.sender?.imageUrl} size="sm" /> : null}
        </div>
      )}

      <div className={cn("flex flex-col max-w-[70%]", isOwn ? "items-end" : "items-start")}>
        {!isOwn && isGroup && showAvatar && (
          <p className="text-xs font-medium mb-1 ml-1" style={{ color: "var(--text-muted)" }}>{message.sender?.name}</p>
        )}

        <div className={cn("flex items-end gap-1", isOwn ? "flex-row-reverse" : "flex-row")}>
          <div
            className={cn("px-4 py-2 rounded-2xl text-sm leading-relaxed", isOwn ? "rounded-br-sm" : "rounded-bl-sm", message.isDeleted ? "opacity-60 italic" : "")}
            style={{ background: isOwn ? "var(--brand)" : "var(--bg-tertiary)", color: isOwn ? "white" : "var(--text-primary)", maxWidth: "100%", wordBreak: "break-word" }}
          >
            {/* Reply preview */}
            {message.replyTo && !message.isDeleted && (
              <div className={cn("mb-2 px-3 py-1.5 rounded-xl text-xs border-l-2")} style={{ background: isOwn ? "rgba(255,255,255,0.15)" : "var(--bg-hover)", borderColor: isOwn ? "rgba(255,255,255,0.5)" : "var(--brand)" }}>
                <p className="font-semibold mb-0.5" style={{ color: isOwn ? "white" : "var(--brand-light)" }}>{message.replyTo.sender?.name}</p>
                <p className="truncate opacity-80">
                  {message.replyTo.isDeleted ? "Deleted" : message.replyTo.messageType === "image" ? "📷 Image" : message.replyTo.messageType === "video" ? "🎥 Video" : message.replyTo.messageType === "file" ? `📎 ${message.replyTo.fileName}` : message.replyTo.content}
                </p>
              </div>
            )}

            {/* Forwarded label */}
            {message.forwardedFromId && !message.isDeleted && (
              <p className="text-xs mb-1 italic opacity-70">↪ Forwarded</p>
            )}

            {/* Content or edit mode */}
            {isEditing ? (
              <div className="flex flex-col gap-2">
                <textarea
                  ref={editRef}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleEdit(); } if (e.key === "Escape") setIsEditing(false); }}
                  className="bg-transparent outline-none resize-none text-sm w-full"
                  style={{ color: "white", minWidth: "180px" }}
                  rows={2}
                />
                <div className="flex gap-1 justify-end">
                  <button onClick={() => setIsEditing(false)} className="p-1 rounded hover:opacity-70"><X size={12} /></button>
                  <button onClick={handleEdit} className="p-1 rounded hover:opacity-70"><Check size={12} /></button>
                </div>
              </div>
            ) : renderContent()}

            {/* Edited label */}
            {message.isEdited && !message.isDeleted && (
              <span className="text-xs opacity-50 ml-1">(edited)</span>
            )}
          </div>

          {/* Action buttons */}
          {!message.isDeleted && (showActions || showReactionPicker) && (
            <div className={cn("flex items-center gap-1", isOwn ? "flex-row-reverse" : "flex-row")}>
              {/* Emoji */}
              <div className="relative" ref={pickerRef}>
                <button ref={buttonRef} onClick={() => {
                  if (!showReactionPicker && buttonRef.current) {
                    const rect = buttonRef.current.getBoundingClientRect();
                    setPickerOpenUpward(window.innerHeight - rect.bottom < 320);
                  }
                  setShowReactionPicker(!showReactionPicker); setEmojiSearch("");
                }} className="p-1 rounded-lg transition-colors" style={{ background: showReactionPicker ? "var(--brand-dim)" : "var(--bg-tertiary)", color: showReactionPicker ? "var(--brand-light)" : "var(--text-muted)" }}>
                  <Smile size={14} />
                </button>
                {showReactionPicker && (
                  <div className={cn("absolute z-50 rounded-2xl shadow-2xl flex flex-col overflow-hidden", pickerOpenUpward ? "bottom-9" : "top-9", isOwn ? "right-0" : "left-0")} style={{ width: "320px", background: "var(--bg-secondary)", border: "1px solid var(--border)" }}>
                    <div className="p-2 border-b" style={{ borderColor: "var(--border)" }}>
                      <div className="relative">
                        <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} />
                        <input type="text" placeholder="Search emoji..." value={emojiSearch} onChange={(e) => setEmojiSearch(e.target.value)} className="w-full pl-7 pr-3 py-1.5 rounded-lg text-xs outline-none" style={{ background: "var(--bg-tertiary)", color: "var(--text-primary)", border: "1px solid var(--border)" }} />
                      </div>
                    </div>
                    {!emojiSearch && (
                      <div className="flex overflow-x-auto border-b px-1 pt-1 gap-0.5 flex-shrink-0" style={{ borderColor: "var(--border)" }}>
                        {EMOJI_CATEGORIES.map((cat, i) => (
                          <button key={cat.name} onClick={() => setActiveCategory(i)} title={cat.name} className={cn("flex-shrink-0 px-2 py-1.5 rounded-t-lg text-base transition-colors", activeCategory === i ? "border-b-2 border-brand-500" : "opacity-60 hover:opacity-100")} style={{ background: activeCategory === i ? "var(--brand-dim)" : "transparent" }}>{cat.icon}</button>
                        ))}
                      </div>
                    )}
                    {!emojiSearch && <div className="px-3 py-1"><span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>{EMOJI_CATEGORIES[activeCategory].name}</span></div>}
                    <div className="overflow-y-auto p-2" style={{ maxHeight: "200px" }}>
                      <div className="grid gap-0.5" style={{ gridTemplateColumns: "repeat(8, 1fr)" }}>
                        {displayEmojis.map((emoji, i) => (
                          <button key={`${emoji}-${i}`} onClick={() => handleReaction(emoji)} title={emoji} className="flex items-center justify-center rounded-lg transition-all hover:scale-125" style={{ aspectRatio: "1", fontSize: "1.25rem", lineHeight: 1, padding: "4px" }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--bg-hover)"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}>{emoji}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <button onClick={() => onReply(message)} className="p-1 rounded-lg transition-colors" style={{ background: "var(--bg-tertiary)", color: "var(--text-muted)" }} title="Reply"><Reply size={14} /></button>
              <button onClick={() => setShowForwardModal(true)} className="p-1 rounded-lg transition-colors" style={{ background: "var(--bg-tertiary)", color: "var(--text-muted)" }} title="Forward"><Forward size={14} /></button>
              <button onClick={handleStar} className="p-1 rounded-lg transition-colors" style={{ background: "var(--bg-tertiary)", color: isStarred ? "#facc15" : "var(--text-muted)" }} title={isStarred ? "Unstar" : "Star"}><Star size={14} fill={isStarred ? "currentColor" : "none"} /></button>
              {(isOwn || isAdmin) && (
                <button onClick={handlePin} className="p-1 rounded-lg transition-colors" style={{ background: "var(--bg-tertiary)", color: isPinned ? "var(--brand-light)" : "var(--text-muted)" }} title={isPinned ? "Unpin" : "Pin"}><Pin size={14} /></button>
              )}
              {isOwn && !message.fileId && (
                <button onClick={() => { setEditContent(message.content); setIsEditing(true); }} className="p-1 rounded-lg transition-colors" style={{ background: "var(--bg-tertiary)", color: "var(--text-muted)" }} title="Edit"><Edit2 size={14} /></button>
              )}
              {isOwn && (
                <button onClick={handleDelete} className="p-1 rounded-lg transition-colors" style={{ background: "var(--bg-tertiary)", color: "var(--text-muted)" }} title="Delete"><Trash2 size={14} /></button>
              )}
            </div>
          )}

          {showForwardModal && <ForwardModal messageId={message._id} clerkId={clerkId} onClose={() => setShowForwardModal(false)} />}
        </div>

        {/* Reactions */}
        {reactions.length > 0 && !message.isDeleted && (
          <div className={cn("flex flex-wrap gap-1 mt-1", isOwn ? "justify-end" : "justify-start")}>
            {reactions.map((reaction) => (
              <button key={reaction.emoji} onClick={() => handleReaction(reaction.emoji)} className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition-all hover:scale-105" style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}>
                <span>{reaction.emoji}</span><span>{reaction.userIds.length}</span>
              </button>
            ))}
          </div>
        )}

        {/* Timestamp + read receipts */}
        <div className={cn("flex items-center gap-1.5 mt-1 mx-1", isOwn ? "flex-row-reverse" : "flex-row")}>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>{formatMessageTime(message._creationTime)}</p>
          {isOwn && isGroup && !message.isDeleted && (
            <button onClick={() => setShowReadReceipts(!showReadReceipts)} className="text-xs hover:underline" style={{ color: "var(--text-muted)" }}>
              {showReadReceipts && readReceipts !== undefined ? (
                readReceipts.length === 0 ? "Delivered" : `Read by ${readReceipts.map((u: any) => u?.name).join(", ")}`
              ) : "✓✓"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function renderWithMentions(content: string, knownNames: string[] = []) {
  if (knownNames.length === 0) return [content];

  // Usernames are single-word (no spaces) — sort longest first
  const sorted = [...knownNames].sort((a, b) => b.length - a.length);
  const escaped = sorted.map((n) =>
    n.replace(/[-[\]{}()*+?.,^$|#]/g, "\$&")
  );
  const regex = new RegExp("@(" + escaped.join("|") + ")(?=[\s,.!?]|$)", "g");

  const parts: React.ReactNode[] = [];
  let last = 0;
  let match;
  while ((match = regex.exec(content)) !== null) {
    if (match.index > last) parts.push(content.slice(last, match.index));
    parts.push(
      <span
        key={match.index}
        style={{
          color: "var(--brand-light)",
          fontWeight: 600,
          background: "var(--brand-dim)",
          borderRadius: "4px",
          padding: "0 3px",
        }}
      >
        {"@" + match[1]}
      </span>
    );
    last = match.index + match[0].length;
  }
  if (last < content.length) parts.push(content.slice(last));
  return parts;
}

function AudioMessage({ fileId, isOwn, content }: { fileId: Id<"_storage">; isOwn: boolean; content: string }) {
  const fileUrl = useQuery(api.files.getFileUrl, { fileId });
  if (!fileUrl) return <div className="w-40 h-8 rounded-lg animate-pulse" style={{ background: "rgba(255,255,255,0.1)" }} />;
  return (
    <div className="flex flex-col gap-1">
      <audio src={fileUrl} controls className="h-8" style={{ maxWidth: "220px" }} />
      <p className="text-xs opacity-60">{content}</p>
    </div>
  );
}
