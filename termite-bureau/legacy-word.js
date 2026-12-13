import CFB from './vendor/cfb.mjs';
import {parseFib, parseClx, extractPieceText} from './vendor/msdoc-text.mjs';

// Word stores field instructions between 0x13 and 0x14. Paint only the
// displayed result, including for nested fields, without following any links.
function visibleBody(text) {
  const fields = [];
  let hidden = 0;
  return text.replace(/[\u0013-\u0015]|[^\u0013-\u0015]+/g, token => {
    if (token === '\u0013') { fields.push(true); hidden++; }
    else if (token === '\u0014') {
      if (fields.at(-1)) { fields[fields.length - 1] = false; hidden--; }
    } else if (token === '\u0015') {
      if (fields.pop()) hidden--;
    } else if (!hidden) return token;
    return '';
  }).replace(/\u0007/g, '\t').replace(/\u001e/g, '‑')
    .replace(/[\u0000-\u0006\u0008\u000e-\u001f]/g, '');
}

export function legacyBody(bytes) {
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 512 || header.getUint32(0) !== 0xd0cf11e0 ||
      header.getUint32(4) !== 0xa1b11ae1) throw Error('Invalid Word binary file');
  const container = CFB.read(bytes, {type: 'array'});
  function stream(name) {
    const content = CFB.find(container, '/' + name)?.content;
    if (!content) return null;
    return content instanceof Uint8Array ? content : Uint8Array.from(content);
  }
  const word = stream('WordDocument');
  if (!word || word.length < 32) throw Error('Missing Word body');
  const fib = parseFib(word);
  if (fib.base.fEncrypted || fib.base.fObfuscated) throw Error('This Word file is locked. Open an unlocked copy.');
  if (fib.base.wIdent !== 0xa5ec || fib.base.nFib < 0xc1) {
    throw Error('This older Word format cannot be read here. Save a Word 97–2003 .doc or a PDF copy.');
  }
  const length = fib.fibRgLw.ccpText;
  const table = stream(fib.base.fWhichTblStm ? '1Table' : '0Table');
  if (!table || length < 0) throw Error('Invalid Word table');
  if (length > 2000000 || fib.fibRgFcLcb.lcbClx > 4 * 1024 * 1024) {
    throw Error('This Word document is too long to typeset here. Save a few pages as a PDF.');
  }
  const {pieces} = parseClx(table, fib.fibRgFcLcb).pcdt.pieceTable;
  let next = 0;
  const chunks = [];
  for (const piece of pieces) {
    if (next >= length) break;
    const end = Math.min(length, piece.cpEnd);
    if (piece.cpStart !== next || end < next) throw Error('Invalid text range');
    const actualByteEnd = piece.actualByteStart + (end - next) * (piece.compressed ? 1 : 2);
    if (actualByteEnd > word.length) throw Error('Incomplete Word text');
    chunks.push(extractPieceText(word, {...piece, actualByteEnd}));
    next = end;
  }
  if (next !== length) throw Error('Incomplete Word body');
  return visibleBody(chunks.join(''));
}
