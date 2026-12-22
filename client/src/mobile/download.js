import { isAndroid, Native } from './native.js';

// Keep authenticated downloads in the existing API client. Only file saving is native.
export async function saveBlob(blob, filename) {
  if (!isAndroid) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return;
  }
  const { id } = await Native.beginExport();
  try {
    for (let offset = 0; offset < blob.size; offset += 256 * 1024) {
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob.slice(offset, offset + 256 * 1024));
      });
      await Native.appendExport({ id, data });
    }
    await Native.saveExport({ id, filename, mimeType: blob.type || 'application/octet-stream' });
  } finally {
    await Native.discardExport({ id }).catch(() => {});
  }
}
