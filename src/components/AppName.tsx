import { cn } from "../cn";

/** The app's wordmark, "YoRHa FM", the same in every language. */
export function AppName({ className }: { className?: string }) {
  return (
    <span
      className={cn("font-medium whitespace-nowrap", className)}
      dir="ltr"
      // Always the English display serif, also in the Persian interface.
      style={{ fontFamily: '"Source Serif 4 Variable", Georgia, serif' }}
      data-tauri-drag-region
    >
      YoRHa <span className="text-accent italic">FM</span>
    </span>
  );
}
