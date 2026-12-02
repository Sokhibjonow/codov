import { Montserrat, Poppins } from "next/font/google";

// Brand book: headings in Poppins for Uzbek (Latin, o‘ and g‘ included) and Montserrat for Russian.
// Kept small for the first screen on mobile data: headings are all extra bold, so Poppins needs one weight and
// the basic Latin set (it has ‘). Montserrat is preloaded nowhere: Uzbek pages never use it, Russian pages
// show the adjusted fallback for a moment and swap it in.
export const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["800"],
  display: "swap",
});

export const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin", "cyrillic"],
  display: "swap",
  preload: false,
});
