import type { Metadata } from "next";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { ConvexClientProvider } from "@/components/ConvexClientProvider";

export const metadata: Metadata = {
  title: "Pulse — Real-time Chat",
  description: "A beautiful real-time messaging app",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="h-full">
        <ClerkProvider
          appearance={{
            variables: {
              colorPrimary: "#6366f1",
              colorBackground: "#111118",
              colorText: "#f0f0ff",
              colorInputBackground: "#0a0a0f",
              colorInputText: "#f0f0ff",
              colorNeutral: "#f0f0ff",
            },
            elements: {
              // Auth screen - social buttons
              socialButtonsBlockButton: {
                backgroundColor: "#1e1e2a",
                border: "1px solid #2a2a3a",
                color: "#f0f0ff",
              },
              socialButtonsBlockButtonText: {
                color: "#f0f0ff",
                fontWeight: "500",
              },
              providerIcon__google: {
                filter: "brightness(0) invert(1)",
              },

              // UserButton dropdown popup
              userButtonPopoverCard: {
                backgroundColor: "#16161f",
                border: "1px solid #2a2a3a",
                boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
              },
              userButtonPopoverActionButton: {
                color: "#f0f0ff",
                "&:hover": {
                  backgroundColor: "#1e1e2a",
                },
              },
              userButtonPopoverActionButtonText: {
                color: "#f0f0ff",
              },
              userButtonPopoverActionButtonIcon: {
                color: "#8888aa",
              },
              userButtonPopoverFooter: {
                borderTop: "1px solid #2a2a3a",
              },
              userPreviewMainIdentifier: {
                color: "#f0f0ff",
              },
              userPreviewSecondaryIdentifier: {
                color: "#8888aa",
              },
            },
          }}
        >
          <ConvexClientProvider>{children}</ConvexClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}