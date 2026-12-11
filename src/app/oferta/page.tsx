import { OfertaPage, ofertaMetadata } from "@/components/legal/OfertaPage";

export const metadata = ofertaMetadata("uz");
// A fixed text: built ahead and served from the edge cache
export const dynamic = "force-static";

/** Public offer in Uzbek: 404 until its text is in src/content/oferta.ts. */
export default function Page() {
  return <OfertaPage locale="uz" />;
}
