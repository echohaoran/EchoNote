/**
 * Pure JS binary codec for ICO (ICONDIR + ICONDIRENTRY + PNG payloads) and BMP (24-bit uncompressed).
 * Pure functions taking Uint8Array PNG bytes so they can be unit-tested in Node without DOM.
 */

export interface IcoImageEntry {
  width: number; // 256 represented as 0 in header
  height: number;
  pngBytes: Uint8Array;
}

/** Build a valid multi-image Windows ICO file from PNG-encoded image buffers. */
export function buildIco(entries: IcoImageEntry[]): Uint8Array {
  if (!entries.length) throw new Error('至少需要一个图像尺寸');
  for (const e of entries) {
    if (e.width < 1 || e.width > 256 || e.height < 1 || e.height > 256) {
      throw new Error('ICO 尺寸必须在 1–256 像素之间');
    }
    if (!e.pngBytes.length) throw new Error('图像数据为空');
  }
  const count = entries.length;
  const headerSize = 6 + count * 16;
  const totalSize = headerSize + entries.reduce((s, e) => s + e.pngBytes.length, 0);
  const out = new Uint8Array(totalSize);
  const dv = new DataView(out.buffer);
  // ICONDIR: reserved=0, type=1 (icon), count
  dv.setUint16(0, 0, true);
  dv.setUint16(2, 1, true);
  dv.setUint16(4, count, true);
  let offset = headerSize;
  entries.forEach((e, i) => {
    const base = 6 + i * 16;
    out[base] = e.width === 256 ? 0 : e.width;
    out[base + 1] = e.height === 256 ? 0 : e.height;
    out[base + 2] = 0; // palette colors
    out[base + 3] = 0; // reserved
    dv.setUint16(base + 4, 1, true); // planes
    dv.setUint16(base + 6, 32, true); // bit count (RGBA)
    dv.setUint32(base + 8, e.pngBytes.length, true);
    dv.setUint32(base + 12, offset, true);
    out.set(e.pngBytes, offset);
    offset += e.pngBytes.length;
  });
  return out;
}

/** Build 24-bit uncompressed BMP from raw RGBA pixels. */
export function rgbaToBmp(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Uint8Array {
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixelDataSize = rowSize * height;
  const fileSize = 54 + pixelDataSize;
  const out = new Uint8Array(fileSize);
  const dv = new DataView(out.buffer);
  out[0] = 0x42; out[1] = 0x4d; // 'BM'
  dv.setUint32(2, fileSize, true);
  dv.setUint32(10, 54, true);
  dv.setUint32(14, 40, true); // BITMAPINFOHEADER size
  dv.setInt32(18, width, true);
  dv.setInt32(22, height, true); // bottom-up
  dv.setUint16(26, 1, true);
  dv.setUint16(28, 24, true); // 24 bpp
  dv.setUint32(34, pixelDataSize, true);
  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    const dstRow = 54 + y * rowSize;
    for (let x = 0; x < width; x++) {
      const si = srcRow + x * 4;
      const di = dstRow + x * 3;
      out[di] = rgba[si + 2]; out[di + 1] = rgba[si + 1]; out[di + 2] = rgba[si];
    }
  }
  return out;
}

/** Escape WiFi QR payload special chars: \ ; , : " */
export function wifiQrPayload(ssid: string, password: string, encryption: 'WPA' | 'WEP' | 'nopass' = 'WPA', hidden = false): string {
  const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
  if (!ssid.trim()) throw new Error('请输入 WiFi 名称（SSID）');
  if (encryption !== 'nopass' && !password) throw new Error('请输入 WiFi 密码（开放网络请选择「无密码」）');
  return `WIFI:T:${encryption};S:${esc(ssid)};P:${encryption === 'nopass' ? '' : esc(password)};${hidden ? 'H:true;' : ''};`;
}
