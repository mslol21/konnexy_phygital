export const menuPdfLimit = 4_000_000;
export const menuAssetPath = /^\/api\/tenant-assets\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;

export function isMenuPdf(bytes: Uint8Array) {
  const decoder = new TextDecoder();
  return bytes.length <= menuPdfLimit &&
    /^%PDF-\d\.\d/.test(decoder.decode(bytes.subarray(0, 8))) &&
    /%%EOF\s*$/.test(decoder.decode(bytes.subarray(-1024)));
}
