"use client";

import { useUser } from "@clerk/nextjs";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useEffect } from "react";
import { ChatLayout } from "@/components/chat/ChatLayout";
import { LoadingScreen } from "@/components/ui/LoadingScreen";

export default function HomePage() {
  const { user, isLoaded } = useUser();
  const setOnlineStatus = useMutation(api.users.setOnlineStatus);

  const currentUser = useQuery(
    api.users.getMe,
    user?.id ? { clerkId: user.id } : "skip"
  );

  // Set online status on mount/unmount
  useEffect(() => {
    if (!user?.id) return;

    setOnlineStatus({ clerkId: user.id, isOnline: true });

    const handleVisibilityChange = () => {
      setOnlineStatus({
        clerkId: user.id,
        isOnline: !document.hidden,
      });
    };

    const handleBeforeUnload = () => {
      setOnlineStatus({ clerkId: user.id, isOnline: false });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      setOnlineStatus({ clerkId: user.id, isOnline: false });
    };
  }, [user?.id, setOnlineStatus]);

  if (!isLoaded || (user && currentUser === undefined)) {
    return <LoadingScreen />;
  }

  if (!user) return null;

  return <ChatLayout clerkId={user.id} currentUser={currentUser} />;
}
