/**
 * The cover of a book: page 1 of its PDF as a JPEG, made in the administrator's browser at upload time.
 * Returns null when the page cannot be drawn, so the book itself is still saved.
 */
export async function renderPdfCover(file: Blob, width = 600): Promise<Blob | null> {
  try {
    const pdfjs = await import('pdfjs-dist')
    const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    pdfjs.GlobalWorkerOptions.workerSrc = worker
    // Decoders for pictures some designed covers use (JPEG 2000, JBIG2); copied into the build by vite.config.ts.
    const wasmUrl = import.meta.env.DEV
      ? '/node_modules/pdfjs-dist/wasm/'
      : `${import.meta.env.BASE_URL}pdfjs-wasm/`
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl })
    try {
      const page = await (await task.promise).getPage(1)
      const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      await page.render({ canvas, viewport }).promise
      return await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    } finally {
      await task.destroy()
    }
  } catch {
    return null
  }
}
