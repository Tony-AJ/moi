import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';

/** The API refuses anything bigger; see MAX_QR_IMAGE_BYTES on the server. */
const MAX_BYTES = 1024 * 1024;
/** Plenty for a QR to stay scannable, and keeps phone screenshots small. */
const MAX_SIDE = 900;

/**
 * Reads an image file into a data URL the API accepts. It is redrawn on a
 * canvas: that shrinks large phone screenshots and drops any photo metadata.
 */
export async function readQrImage(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
    throw new Error('Choose a PNG, JPEG or WebP image of the UPI QR code');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('That file could not be read as an image'));
      element.src = url;
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser cannot process images');
    // White under any transparency, so the QR keeps its contrast.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    let dataUrl = canvas.toDataURL('image/png');
    if (dataUrl.length * 0.75 > MAX_BYTES) dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    if (dataUrl.length * 0.75 > MAX_BYTES) {
      throw new Error('The QR code image is too large. Crop it to just the QR and try again.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** File picker with a preview, for the organizer's own UPI QR code. */
export function QrUploadField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string | null;
  onChange: (dataUrl: string | null) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    setError(null);
    if (!file) return;
    try {
      onChange(await readQrImage(file));
    } catch (readError) {
      onChange(null);
      setError(readError instanceof Error ? readError.message : 'Could not read the image');
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="grow">
      <label htmlFor={id}>{label}</label>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(domEvent) => void pick(domEvent.target.files?.[0])}
      />
      {error ? <div className="alert err">{error}</div> : null}
      {value ? (
        <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
          <img
            src={value}
            alt="UPI QR code preview"
            style={{ width: 120, height: 120, objectFit: 'contain', border: '1px solid #ddd', background: '#fff' }}
          />
          <button
            className="btn secondary small"
            type="button"
            onClick={() => {
              onChange(null);
              if (inputRef.current) inputRef.current.value = '';
            }}
          >
            Remove
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Thumbnail of an account's stored QR code, fetched with the admin's token. */
export function QrThumb({ accountId, version }: { accountId: string; version: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    api
      .beneficiaryQr(accountId)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch(() => setSrc(null));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [accountId, version]);

  if (!src) return <span className="muted">Loading...</span>;
  return (
    <a href={src} target="_blank" rel="noreferrer" title="Open full size">
      <img
        src={src}
        alt="UPI QR code"
        style={{ width: 72, height: 72, objectFit: 'contain', background: '#fff', border: '1px solid #ddd' }}
      />
    </a>
  );
}

