# Termite Bureau

[Leave it on paper](https://ashstarry.github.io/termite-bureau/)

Let a colony of simulated worker termites take care of a sample client brief, a note, a photograph, or a page from a document. The workers start at exposed edges and pull individual fibres from the sheet. Turn on **Close-up** to follow a worker. Tap the desk to hold the camera on a detail.

The simulation starts at **3×**. Click the speed to cycle through the settings, or Shift-click to slow down one step. The speed changes the simulation clock. The size of each bite depends on the worker.

## Local files

PDF, DOC, DOCX, JPEG, PNG, WebP and GIF files are read in the browser. Word documents are reflowed, and animated images use their first frame. The app never uploads the original file. After loading, open the privacy note to check that the local reader is ready, then test with the network disconnected.

**Invite a friend** shares the bare desk link. An exported time-lapse GIF includes the visible page contents. Check the preview before sharing it.

## Running locally

From this directory run `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost:8000](http://localhost:8000/). Serve the files over HTTP so the browser can load JavaScript modules and workers. There is no build or package installation step.

## Credits

[Paper sounds](media/foley/CREDITS.txt) are edited from CC0 field recordings. The typefaces are [Instrument Serif](media/serif-LICENSE.txt) and [Caveat](media/hand-LICENSE.txt). The [vendor](vendor/) directory contains local copies of the document and GIF libraries and their license notices. Feeding and material references are in **Field notes** on the desk.
