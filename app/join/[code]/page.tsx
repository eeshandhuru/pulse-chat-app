"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useUser } from "@clerk/nextjs";
import { Avatar } from "@/components/ui/Avatar";
import { Users } from "lucide-react";

export default function JoinGroupPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const code = params.code as string;

  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const group = useQuery(api.groups.getGroupByInviteCode, code ? { inviteCode: code } : "skip");
  const joinGroup = useMutation(api.groups.joinGroupByInviteCode);

  const handleJoin = async () => {
    if (!user?.id) return;
    setJoining(true);
    setError(null);
    try {
      const convId = await joinGroup({ inviteCode: code, clerkId: user.id });
      router.push(`/?conversation=${convId}`);
    } catch (err: any) {
      setError(err.message ?? "Failed to join group");
    } finally {
      setJoining(false);
    }
  };

  if (!isLoaded || group === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg-primary)" }}>
        <div className="flex gap-1">
          <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
        </div>
      </div>
    );
  }

  if (group === null) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: "var(--bg-primary)" }}>
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{ background: "var(--bg-tertiary)" }}>
          <Users size={28} style={{ color: "var(--text-muted)" }} />
        </div>
        <h1 className="font-display font-bold text-xl" style={{ color: "var(--text-primary)" }}>Invalid invite link</h1>
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>This link may have expired or been reset.</p>
        <button onClick={() => router.push("/")} className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white" style={{ background: "var(--brand)" }}>
          Go to Pulse
        </button>
      </div>
    );
  }

  const alreadyMember = user && group.participants?.some((p: any) => p?.clerkId === user.id);

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "var(--bg-primary)" }}>
      <div className="w-full max-w-sm rounded-2xl p-8 flex flex-col items-center gap-6 text-center"
        style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}>
        <Avatar name={group.groupName ?? "Group"} imageUrl={group.groupImage} size="lg" />
        <div>
          <h1 className="font-display font-bold text-2xl" style={{ color: "var(--text-primary)" }}>
            {group.groupName ?? "Group Chat"}
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            {group.participants?.length} members
          </p>
        </div>

        {error && (
          <p className="text-sm px-4 py-2 rounded-xl" style={{ background: "rgba(239,68,68,0.1)", color: "#fca5a5" }}>
            {error}
          </p>
        )}

        {alreadyMember ? (
          <button onClick={() => router.push("/")} className="w-full py-3 rounded-xl text-sm font-semibold text-white" style={{ background: "var(--brand)" }}>
            Open Conversation
          </button>
        ) : (
          <button onClick={handleJoin} disabled={joining} className="w-full py-3 rounded-xl text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--brand)" }}>
            {joining ? "Joining..." : "Join Group"}
          </button>
        )}
      </div>
    </div>
  );
}
