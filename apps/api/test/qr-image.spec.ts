import { decodeQrImage, MAX_QR_IMAGE_BYTES } from '../src/common/utils/qr-image.util';

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG_HEADER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);

const dataUrl = (mime: string, bytes: Buffer) => 'data:' + mime + ';base64,' + bytes.toString('base64');

describe('UPI QR image decoder', () => {
  it('accepts a PNG and a JPEG whose bytes match the declared type', () => {
    expect(decodeQrImage(dataUrl('image/png', PNG_HEADER)).mime).toBe('image/png');
    expect(decodeQrImage(dataUrl('image/jpeg', JPEG_HEADER)).bytes.length).toBe(JPEG_HEADER.length);
  });

  it('rejects a file that lies about its type', () => {
    expect(() => decodeQrImage(dataUrl('image/png', JPEG_HEADER))).toThrow('not a valid image');
    expect(() => decodeQrImage(dataUrl('image/png', Buffer.from('<svg onload=alert(1)>')))).toThrow();
  });

  it('rejects types other than PNG, JPEG and WebP', () => {
    expect(() => decodeQrImage(dataUrl('image/svg+xml', Buffer.from('<svg/>')))).toThrow(
      'PNG, JPEG or WebP',
    );
    expect(() => decodeQrImage('https://example.com/qr.png')).toThrow();
  });

  it('rejects images over the size limit', () => {
    const big = Buffer.concat([PNG_HEADER, Buffer.alloc(MAX_QR_IMAGE_BYTES)]);
    expect(() => decodeQrImage(dataUrl('image/png', big))).toThrow('under 1 MB');
  });
});
