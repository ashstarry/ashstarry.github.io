import './vendor/pdfjs/pdf.worker.min.mjs';
import {legacyBody} from './legacy-word.js';

self.addEventListener('message', event => {
  if (event.data?.type !== 'desk-read-doc') return;
  const reply = event.ports[0];
  try {
    reply.postMessage({text: legacyBody(event.data.bytes)});
  } catch (error) {
    reply.postMessage({error: error.message});
  } finally {
    reply.close();
  }
});
self.postMessage({type:'desk-reader-ready'});
