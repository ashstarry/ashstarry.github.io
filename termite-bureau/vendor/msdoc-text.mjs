// Binary text readers from @file-viewer/doc 3.4.0. MIT license in msdoc-LICENSE.txt.

// ../../../tmp/termite-legacy-source/viewer/package/dist/core/utils.js
var globalBuffer = globalThis.Buffer;
function textDecoder(label = "utf-8") {
  return new TextDecoder(label, { fatal: false });
}

// ../../../tmp/termite-legacy-source/viewer/package/dist/core/binary.js
var utf16leDecoder = textDecoder("utf-16le");
var latin1Decoder = typeof TextDecoder !== "undefined" ? textDecoder("windows-1252") : textDecoder("latin1");
var BinaryReader = class {
  bytes;
  view;
  length;
  constructor(input) {
    if (input instanceof Uint8Array) {
      this.bytes = input;
    } else if (input instanceof ArrayBuffer) {
      this.bytes = new Uint8Array(input);
    } else if (ArrayBuffer.isView(input)) {
      this.bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    } else {
      throw new TypeError("BinaryReader expects ArrayBuffer or Uint8Array");
    }
    this.view = new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.byteLength);
    this.length = this.bytes.byteLength;
  }
  ensure(offset, size = 1) {
    return offset >= 0 && offset + size <= this.length;
  }
  u8(offset) {
    return this.ensure(offset, 1) ? this.view.getUint8(offset) : 0;
  }
  i8(offset) {
    return this.ensure(offset, 1) ? this.view.getInt8(offset) : 0;
  }
  u16(offset) {
    return this.ensure(offset, 2) ? this.view.getUint16(offset, true) : 0;
  }
  i16(offset) {
    return this.ensure(offset, 2) ? this.view.getInt16(offset, true) : 0;
  }
  u32(offset) {
    return this.ensure(offset, 4) ? this.view.getUint32(offset, true) : 0;
  }
  i32(offset) {
    return this.ensure(offset, 4) ? this.view.getInt32(offset, true) : 0;
  }
  u64(offset) {
    const lo = this.u32(offset);
    const hi = this.u32(offset + 4);
    return hi * 4294967296 + lo;
  }
  slice(offset, length) {
    if (!this.ensure(offset, length)) {
      return new Uint8Array(0);
    }
    return this.bytes.subarray(offset, offset + length);
  }
  array(offset, count, readFn) {
    const out = [];
    const width = readFn.byteWidth ?? 1;
    for (let i = 0; i < count; i += 1) {
      out.push(readFn.call(this, offset + i * width));
    }
    return out;
  }
  utf16le(offset, byteLength) {
    if (!this.ensure(offset, byteLength))
      return "";
    return utf16leDecoder.decode(this.slice(offset, byteLength));
  }
  latin1(offset, byteLength) {
    if (!this.ensure(offset, byteLength))
      return "";
    return latin1Decoder.decode(this.slice(offset, byteLength));
  }
  ascii(offset, byteLength) {
    if (!this.ensure(offset, byteLength))
      return "";
    let out = "";
    const view = this.slice(offset, byteLength);
    for (let i = 0; i < view.length; i += 1)
      out += String.fromCharCode(view[i] ?? 0);
    return out;
  }
  utf16z(offset, byteLength) {
    const raw = this.slice(offset, byteLength);
    let end = raw.length;
    for (let i = 0; i + 1 < raw.length; i += 2) {
      if (raw[i] === 0 && raw[i + 1] === 0) {
        end = i;
        break;
      }
    }
    return utf16leDecoder.decode(raw.subarray(0, end));
  }
};
BinaryReader.prototype.u8.byteWidth = 1;
BinaryReader.prototype.i8.byteWidth = 1;
BinaryReader.prototype.u16.byteWidth = 2;
BinaryReader.prototype.i16.byteWidth = 2;
BinaryReader.prototype.u32.byteWidth = 4;
BinaryReader.prototype.i32.byteWidth = 4;

// ../../../tmp/termite-legacy-source/viewer/package/dist/msdoc/fib.js
var FIB_FC_LCB_NAMES = [
  "StshfOrig",
  "Stshf",
  "PlcffndRef",
  "PlcffndTxt",
  "PlcfandRef",
  "PlcfandTxt",
  "PlcfSed",
  "PlcPad",
  "PlcfPhe",
  "SttbfGlsy",
  "PlcfGlsy",
  "PlcfHdd",
  "PlcfBteChpx",
  "PlcfBtePapx",
  "PlcfSea",
  "SttbfFfn",
  "PlcfFldMom",
  "PlcfFldHdr",
  "PlcfFldFtn",
  "PlcfFldAtn",
  "PlcfFldMcr",
  "SttbfBkmk",
  "PlcfBkf",
  "PlcfBkl",
  "Cmds",
  "Unused1",
  "SttbfMcr",
  "PrDrvr",
  "PrEnvPort",
  "PrEnvLand",
  "Wss",
  "Dop",
  "SttbfAssoc",
  "Clx",
  "PlcfPgdFtn",
  "AutosaveSource",
  "GrpXstAtnOwners",
  "SttbfAtnBkmk",
  "Unused2",
  "Unused3",
  "PlcSpaMom",
  "PlcSpaHdr",
  "PlcfAtnBkf",
  "PlcfAtnBkl",
  "Pms",
  "FormFldSttbs",
  "PlcfendRef",
  "PlcfendTxt",
  "PlcfFldEdn",
  "Unused4",
  "DggInfo",
  "SttbfRMark",
  "SttbfCaption",
  "SttbfAutoCaption",
  "PlcfWkb",
  "PlcfSpl",
  "PlcftxbxTxt",
  "PlcfFldTxbx",
  "PlcfHdrtxbxTxt",
  "PlcffldHdrTxbx",
  "StwUser",
  "SttbTtmbd",
  "CookieData",
  "PgdMotherOldOld",
  "BkdMotherOldOld",
  "PgdFtnOldOld",
  "BkdFtnOldOld",
  "PgdEdnOldOld",
  "BkdEdnOldOld",
  "SttbfIntlFld",
  "RouteSlip",
  "SttbSavedBy",
  "SttbFnm",
  "PlfLst",
  "PlfLfo",
  "PlcfTxbxBkd",
  "PlcfTxbxHdrBkd",
  "DocUndoWord9",
  "RgbUse",
  "Usp",
  "Uskf",
  "PlcupcRgbUse",
  "PlcupcUsp",
  "SttbGlsyStyle",
  "Plgosl",
  "Plcocx",
  "PlcfBteLvc",
  "dwLowDateTime",
  "dwHighDateTime",
  "PlcfLvcPre10",
  "PlcfAsumy",
  "PlcfGram",
  "SttbListNames",
  "SttbfUssr"
];
function parseFib(wordBytes) {
  const reader = new BinaryReader(wordBytes);
  const base = parseFibBase(reader);
  let offset = 32;
  const csw = reader.u16(offset);
  offset += 2;
  const fibRgWBytes = reader.slice(offset, csw * 2);
  offset += csw * 2;
  const cslw = reader.u16(offset);
  offset += 2;
  const fibRgLwBytes = reader.slice(offset, cslw * 4);
  offset += cslw * 4;
  const cbRgFcLcb = reader.u16(offset);
  offset += 2;
  const fibRgFcLcbBytes = reader.slice(offset, cbRgFcLcb * 8);
  offset += cbRgFcLcb * 8;
  const cswNew = reader.ensure(offset, 2) ? reader.u16(offset) : 0;
  if (reader.ensure(offset, 2))
    offset += 2;
  const fibRgCswNewBytes = cswNew ? reader.slice(offset, cswNew * 2) : new Uint8Array(0);
  const fibRgLw = parseFibRgLw(fibRgLwBytes);
  const fibRgFcLcb = parseFibRgFcLcb(fibRgFcLcbBytes, cbRgFcLcb);
  const nFibNew = cswNew ? new BinaryReader(fibRgCswNewBytes).u16(0) : 0;
  return {
    base,
    csw,
    cslw,
    cbRgFcLcb,
    cswNew,
    nFibNew,
    fibRgWBytes,
    fibRgLwBytes,
    fibRgFcLcbBytes,
    fibRgCswNewBytes,
    fibRgLw,
    fibRgFcLcb
  };
}
function parseFibBase(reader) {
  const wIdent = reader.u16(0);
  const nFib = reader.u16(2);
  const lid = reader.u16(6);
  const pnNext = reader.u16(8);
  const flags = reader.u16(10);
  const envFlags = reader.u16(18);
  return {
    wIdent,
    nFib,
    lid,
    pnNext,
    flags,
    envFlags,
    fDot: Boolean(flags & 1),
    fGlsy: Boolean(flags & 2),
    fComplex: Boolean(flags & 4),
    fHasPic: Boolean(flags & 8),
    cQuickSaves: flags >> 4 & 15,
    fEncrypted: Boolean(flags & 256),
    fWhichTblStm: flags & 512 ? 1 : 0,
    fReadOnlyRecommended: Boolean(flags & 1024),
    fWriteReservation: Boolean(flags & 2048),
    fExtChar: Boolean(flags & 4096),
    fLoadOverride: Boolean(flags & 8192),
    fFarEast: Boolean(flags & 16384),
    fObfuscated: Boolean(flags & 32768),
    nFibBack: reader.u16(12),
    lKey: reader.u32(14),
    envr: reader.u8(18),
    fMac: Boolean(envFlags & 1),
    fEmptySpecial: Boolean(envFlags & 2),
    fLoadOverridePage: Boolean(envFlags & 4)
  };
}
function parseFibRgLw(bytes) {
  const reader = new BinaryReader(bytes);
  const dwords = [];
  for (let i = 0; i + 4 <= bytes.length; i += 4)
    dwords.push(reader.i32(i));
  return {
    raw: dwords,
    cbMac: dwords[0] ?? 0,
    ccpText: dwords[3] ?? 0,
    ccpFtn: dwords[4] ?? 0,
    ccpHdd: dwords[5] ?? 0,
    ccpMcr: dwords[6] ?? 0,
    ccpAtn: dwords[7] ?? 0,
    ccpEdn: dwords[8] ?? 0,
    ccpTxbx: dwords[9] ?? 0,
    ccpHdrTxbx: dwords[10] ?? 0
  };
}
function parseFibRgFcLcb(bytes, count) {
  const reader = new BinaryReader(bytes);
  const fields = { _pairs: [] };
  const pairs = [];
  for (let i = 0; i < count && i * 8 + 8 <= bytes.length; i += 1) {
    const fc = reader.u32(i * 8);
    const lcb = reader.u32(i * 8 + 4);
    const name = FIB_FC_LCB_NAMES[i] || `Field${i}`;
    fields[`fc${name}`] = fc;
    fields[`lcb${name}`] = lcb;
    pairs.push({ name, fc, lcb, index: i });
  }
  fields._pairs = pairs;
  return fields;
}

// ../../../tmp/termite-legacy-source/viewer/package/dist/msdoc/clx.js
var REPLACEMENTS = {
  "\x82": "\u201A",
  "\x83": "\u0192",
  "\x84": "\u201E",
  "\x85": "\u2026",
  "\x86": "\u2020",
  "\x87": "\u2021",
  "\x88": "\u02C6",
  "\x89": "\u2030",
  "\x8A": "\u0160",
  "\x8B": "\u2039",
  "\x8C": "\u0152",
  "\x91": "\u2018",
  "\x92": "\u2019",
  "\x93": "\u201C",
  "\x94": "\u201D",
  "\x95": "\u2022",
  "\x96": "\u2013",
  "\x97": "\u2014",
  "\x98": "\u02DC",
  "\x99": "\u2122",
  "\x9A": "\u0161",
  "\x9B": "\u203A",
  "\x9C": "\u0153",
  "\x9F": "\u0178"
};
function fixCompressedText(str) {
  return str.replace(/[\x82-\x8C\x91-\x9C\x9F]/g, (ch) => REPLACEMENTS[ch] || ch);
}
function decodeCompressed(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 1)
    text += String.fromCharCode(bytes[i] ?? 0);
  return fixCompressedText(text);
}
function decodeUnicode(bytes) {
  return new TextDecoder("utf-16le").decode(bytes);
}
function parseClx(tableBytes, fibRgFcLcb) {
  const fcClx = fibRgFcLcb.fcClx;
  const lcbClx = fibRgFcLcb.lcbClx;
  if (fcClx == null || lcbClx == null || lcbClx <= 0) {
    throw new Error("FIB does not point to a CLX structure");
  }
  const clxBytes = tableBytes.subarray(fcClx, fcClx + lcbClx);
  const reader = new BinaryReader(clxBytes);
  let offset = 0;
  const prcs = [];
  while (offset < clxBytes.length && reader.u8(offset) === 1) {
    const cbGrpprl = reader.u16(offset + 1);
    prcs.push({ type: 1, cbGrpprl, bytes: reader.slice(offset + 3, cbGrpprl) });
    offset += 3 + cbGrpprl;
  }
  if (reader.u8(offset) !== 2) {
    throw new Error("CLX does not contain a Pcdt marker");
  }
  const lcb = reader.u32(offset + 1);
  const plcPcdBytes = reader.slice(offset + 5, lcb);
  const pieceTable = parsePlcPcd(plcPcdBytes);
  return { prcs, pcdt: { lcb, pieceTable } };
}
function parsePlcPcd(bytes) {
  if (!bytes.length)
    throw new Error("Empty PlcPcd");
  const reader = new BinaryReader(bytes);
  const pcdCount = (bytes.length - 4) / 12;
  if (!Number.isInteger(pcdCount) || pcdCount < 0) {
    throw new Error("Invalid PlcPcd size");
  }
  const cps = [];
  for (let i = 0; i < pcdCount + 1; i += 1)
    cps.push(reader.u32(i * 4));
  const pieces = [];
  let offset = (pcdCount + 1) * 4;
  for (let i = 0; i < pcdCount; i += 1) {
    const descriptor = reader.u16(offset);
    const fcRaw = reader.u32(offset + 2) >>> 0;
    const prm = reader.u16(offset + 6);
    const compressed = Boolean(fcRaw & 1073741824);
    const fc = fcRaw & 1073741823;
    const cpStart = cps[i] ?? 0;
    const cpEnd = cps[i + 1] ?? cpStart;
    const actualByteStart = compressed ? Math.floor(fc / 2) : fc;
    const byteLength = compressed ? cpEnd - cpStart : (cpEnd - cpStart) * 2;
    pieces.push({
      index: i,
      descriptor,
      fNoParaLast: Boolean(descriptor & 1),
      fRaw: Boolean(descriptor & 2),
      prm,
      compressed,
      fcRaw,
      fc,
      cpStart,
      cpEnd,
      actualByteStart,
      byteLength,
      actualByteEnd: actualByteStart + byteLength
    });
    offset += 8;
  }
  return { cps, pieces };
}
function extractPieceText(wordBytes, piece) {
  const bytes = wordBytes.subarray(piece.actualByteStart, piece.actualByteEnd);
  return piece.compressed ? decodeCompressed(bytes) : decodeUnicode(bytes);
}
export {
  extractPieceText,
  parseClx,
  parseFib
};
