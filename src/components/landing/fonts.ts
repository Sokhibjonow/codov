import { Montserrat, Poppins } from "next/font/google";

// Brand book: headings in Poppins for Uzbek (Latin, o‘ and g‘ included) and Montserrat for Russian.
export const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700", "800"],
  display: "swap",
});

// Montserrat is a variable font: one file covers every weight (listing weights breaks the Vercel build)
export const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});
