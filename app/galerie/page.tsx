import type { Metadata } from "next";
import { Cormorant_Unicase, Geist } from "next/font/google";
import Gallery from "@/components/Gallery";
import { profile } from "@/data/portfolio";

const serif = Cormorant_Unicase({ variable: "--font-serif", weight: ["400", "500"], subsets: ["latin"] });
const geist = Geist({ variable: "--font-geist", weight: ["300", "400"], subsets: ["latin"] });

export const metadata: Metadata = {
  title: `Galerie — ${profile.name}`,
  description: "Une excursion dans le temps : galerie photo.",
};

export default function GaleriePage() {
  return (
    <div className={`${serif.variable} ${geist.variable}`}>
      <Gallery />
    </div>
  );
}
