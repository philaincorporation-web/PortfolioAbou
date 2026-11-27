import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Inter, JetBrains_Mono } from "next/font/google";
import { profile } from "@/data/portfolio";
import { PwaRegister } from "@/components/Pwa";
import "./globals.css";

const instrument = Instrument_Sans({ variable: "--font-instrument", weight: ["400", "500", "600"], subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: `${profile.name} — ${profile.role}`,
  description: profile.about,
  applicationName: `${profile.firstName} — Portfolio`,
  appleWebApp: {
    capable: true,
    title: profile.firstName,
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#D5D6D3",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${instrument.variable} ${inter.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="h-full bg-black">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
