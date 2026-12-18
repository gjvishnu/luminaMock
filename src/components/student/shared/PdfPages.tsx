import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// Resumes and JDs are short; this stops a huge file from drawing for ever.
const MAX_PAGES = 30;

/**
 * Draws each page of a PDF onto the page with PDF.js, so it shows in every browser, including
 * Safari with Lockdown Mode, where the browser's own PDF viewer does not work inside a page.
 * PDF.js is loaded only when a PDF is shown.
 */
export function PdfPages({ file, onError }: { file: Blob; onError: (message: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [drawing, setDrawing] = useState(true);
  const [skipped, setSkipped] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let destroy: (() => void) | null = null;

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
        // Safari Lockdown Mode blocks web fonts, WebAssembly and some newer image APIs, so
        // glyphs are drawn as shapes and images are decoded with plain JavaScript.
        const task = pdfjs.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
          disableFontFace: true,
          useWasm: false,
          isOffscreenCanvasSupported: false,
          isImageDecoderSupported: false,
        });
        destroy = () => void task.destroy();
        const pdf = await task.promise;
        if (cancelled) return;

        const pageCount = Math.min(pdf.numPages, MAX_PAGES);
        const width = container.clientWidth - 32;
        const pixelRatio = window.devicePixelRatio || 1;
        for (let number = 1; number <= pageCount; number += 1) {
          const page = await pdf.getPage(number);
          if (cancelled) return;
          const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width * pixelRatio);
          canvas.height = Math.floor(viewport.height * pixelRatio);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.className = "mx-auto mb-4 block bg-white shadow-md last:mb-0";
          canvas.setAttribute("aria-label", `Page ${number} of ${pdf.numPages}`);
          canvas.setAttribute("role", "img");
          container.appendChild(canvas);
          await page.render({
            canvas,
            viewport,
            transform: pixelRatio === 1 ? undefined : [pixelRatio, 0, 0, pixelRatio, 0, 0],
          }).promise;
          if (number === 1 && !cancelled) setDrawing(false);
        }
        if (!cancelled) {
          setDrawing(false);
          setSkipped(pdf.numPages - pageCount);
        }
      } catch {
        if (!cancelled) onError("This file could not be shown. Try downloading it instead.");
      }
    })();

    return () => {
      cancelled = true;
      destroy?.();
      container.replaceChildren();
    };
  }, [file, onError]);

  return (
    <div className="h-full overflow-auto bg-slate-200/70 p-4">
      {drawing && (
        <div className="flex h-full flex-col items-center justify-center gap-3 text-xs text-slate-500">
          <Loader2 size={28} className="animate-spin text-cyan-500" />
          Loading document...
        </div>
      )}
      <div ref={containerRef} />
      {skipped > 0 && (
        <p className="mt-3 text-center text-xs text-slate-500">
          {skipped} more page{skipped === 1 ? "" : "s"} not shown here. Download the file to see them all.
        </p>
      )}
    </div>
  );
}
