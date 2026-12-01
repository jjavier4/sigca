/** Content-Disposition con soporte para acentos y ñ (RFC 5987/6266) */
export function contentDisposition(filename, type = 'inline') {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '');
  const encoded = encodeURIComponent(filename);
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
