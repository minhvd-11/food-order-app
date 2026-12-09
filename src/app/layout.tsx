import type { Metadata } from "next";
import { Navbar } from "@/components";
import "./globals.css";
import { Toaster } from "sonner";
import { UserProvider } from "@/contexts/UserContext";
import { MusicProvider } from "@/contexts/MusicContext";
import { MusicDock } from "@/components/MusicControls";
import { RECAP_MUSIC } from "@/lib/recap/promo";
import { ThemeProvider } from "@/components/theme-provider";

export const metadata: Metadata = {
  title: "Daily Lunch",
  description: "Just like in home",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <UserProvider>
            <MusicProvider src={RECAP_MUSIC.src} title={RECAP_MUSIC.title}>
              <Navbar />
              {children}
              <MusicDock />
            </MusicProvider>
            <Toaster position="top-right" richColors />
          </UserProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
