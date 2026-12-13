// Read raster dimensions before asking the browser to allocate a decoded image.
// Only self-contained raster formats are accepted by the local reader.
function imageHeader(bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const length = bytes.byteLength;
  const tag = i => d.getUint32(i);
  if (length >= 24 && tag(0) === 0x89504e47 && tag(4) === 0x0d0a1a0a && tag(12) === 0x49484452) {
    return {type: 'image/png', width: tag(16), height: tag(20)};
  }
  if (length >= 10 && tag(0) === 0x47494638 && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) {
    return {type: 'image/gif', width: d.getUint16(6, true), height: d.getUint16(8, true)};
  }
  if (length >= 30 && tag(0) === 0x52494646 && tag(8) === 0x57454250) {
    const chunk = tag(12);
    if (chunk === 0x56503858) { // VP8X: 24-bit canvas sizes, stored minus one.
      return {type: 'image/webp', width: 1 + (d.getUint32(24, true) & 0xffffff), height: 1 + (d.getUint32(26, true) >>> 8)};
    }
    if (chunk === 0x56503820 && bytes[23] === 0x9d && bytes[24] === 1 && bytes[25] === 0x2a) {
      return {type: 'image/webp', width: d.getUint16(26, true) & 0x3fff, height: d.getUint16(28, true) & 0x3fff};
    }
    if (chunk === 0x5650384c && bytes[20] === 0x2f) {
      const sizes = d.getUint32(21, true);
      return {type: 'image/webp', width: 1 + (sizes & 0x3fff), height: 1 + ((sizes >>> 14) & 0x3fff)};
    }
  }
  if (length >= 11 && d.getUint16(0) === 0xffd8) {
    for (let i = 2; i < length && bytes[i] === 0xff;) {
      while (i < length && bytes[i] === 0xff) i++;
      const marker = bytes[i++];
      if (marker === 0xd9 || marker === 0xda || i + 2 > length) break;
      if (marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      const size = d.getUint16(i);
      if (size < 2 || i + size > length) break;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && size >= 8) {
        return {type: 'image/jpeg', width: d.getUint16(i + 5), height: d.getUint16(i + 3)};
      }
      i += size;
    }
  }
  throw new Error('This image could not be read. Try a JPEG, PNG, WebP or GIF.');
}

export async function readPhoto(data) {
  const {type, width, height} = imageHeader(data);
  if (!width || !height) throw new Error('This image has no printable pixels.');
  if (Math.max(width, height) > 16384 || width * height > 50_000_000) {
    throw new Error('This image is too large to print here. Resize it to 50 megapixels or less and a maximum side of 16,384 pixels.');
  }
  const image = new Image();
  const url = URL.createObjectURL(new Blob([data], {type}));
  let sheet;
  try {
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1440 / Math.max(image.naturalWidth, image.naturalHeight));
    sheet = document.createElement('canvas');
    sheet.fullBleed = true;
    sheet.width = Math.max(1, Math.round(image.naturalWidth * scale));
    sheet.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ink = sheet.getContext('2d', {alpha: false});
    ink.fillStyle = 'white';
    ink.fillRect(0, 0, sheet.width, sheet.height);
    ink.imageSmoothingQuality = 'high';
    // Flatten transparent pixels on neutral white and use the first GIF frame.
    ink.drawImage(image, 0, 0, sheet.width, sheet.height);
  } catch {
    throw new Error('This image could not be decoded. Try saving a fresh JPEG or PNG copy.');
  } finally {
    URL.revokeObjectURL(url);
    image.removeAttribute('src');
  }
  return {kind: 'Image', pages: 1, async page() { return sheet; }, close() { sheet = null; }};
}
