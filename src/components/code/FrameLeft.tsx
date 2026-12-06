import { ShieldAlert } from "lucide-react";

/**
 * In place of a student's page that went to another address inside its frame (useFrameGuard). Both languages:
 * thumbnails and the public portfolio have no dictionary at hand, and the text is rare.
 */
export function FrameLeft({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  return (
    <div role="status" className={`flex flex-col items-center justify-center gap-2 bg-surface p-4 text-center text-muted ${className}`}>
      <ShieldAlert size={compact ? 20 : 28} className="shrink-0 text-warning" />
      {!compact && (
        <p className="max-w-sm text-sm">
          Sahifa boshqa manzilga o‘tmoqchi bo‘ldi, shuning uchun ko‘rsatish to‘xtatildi.
          <br />
          Страница попыталась перейти на другой адрес, поэтому показ остановлен.
        </p>
      )}
    </div>
  );
}
