import {recordings} from './media/foley/audio-bank.mjs';

// Offsets and durations in the edited reels of real paper recordings.
const cues = {
  scrape: [[0, .158], [.203, .194], [.442, .215], [.702, .187]],
  tear: [[0, .185], [.230, .180], [.455, .230], [.730, .209], [.984, .224], [1.253, .195]],
  slide: [[0, .335]]
};

const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
const between = (low, high) => low + (high - low) * Math.random();

function smoothstep(low, high, value) {
  const x = clamp((value - low) / (high - low), 0, 1);
  return x * x * (3 - 2 * x);
}

function decodeBytes(encoded) {
  const bytes = atob(encoded);
  const copy = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) copy[i] = bytes.charCodeAt(i);
  return copy.buffer;
}

// All gestures use the same desk microphone. Reuse its few input channels;
// only the short-lived, one-shot sample players need to be created per event.
function makeChannel(ctx, mic) {
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.Q.value = .64;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  tone.connect(gain).connect(pan).connect(mic);
  return {tone, gain, pan, source: null, freeAt: 0};
}

export class PaperSound {
  constructor() {
    this.enabled = true;
    this.audible = true;
    this.ctx = null;
    this.buffers = null;
    this.lastCue = {};
    this.channels = [];
    this.nextStroke = new Float64Array(4);
    this.laneHeat = new Float64Array(4);
    this.lastInLane = new Float64Array(4);
    this.resetContact();
  }

  async unlock() {
    if (!this.enabled) return false;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    try {
      if (!this.ctx) {
        const ctx = this.ctx = new Audio();
        this.master = ctx.createGain();
        this.master.gain.value = this.audible ? .85 : 0;
        const mic = ctx.createBiquadFilter();
        mic.type = 'highshelf';
        mic.frequency.value = 4600;
        mic.gain.value = -2.3;
        mic.connect(this.master);
        this.channels = Array.from({length: 6}, () => makeChannel(ctx, mic));
        this.output = ctx.createDynamicsCompressor();
        this.output.threshold.value = -13;
        this.output.knee.value = 7;
        this.output.ratio.value = 3;
        this.output.attack.value = .008;
        this.output.release.value = .13;
        this.master.connect(this.output).connect(ctx.destination);
      }
      const running = this.ctx.resume();
      if (!this.buffers) {
        this.buffers = Promise.all(Object.entries(recordings).map(async ([name, encoded]) =>
          [name, await this.ctx.decodeAudioData(decodeBytes(encoded))])).then(pairs => {
          this.samples = Object.fromEntries(pairs);
        });
      }
      await Promise.all([running, this.buffers]);
      return true;
    } catch {
      this.buffers = null;
      return false;
    }
  }

  setEnabled(value) {
    this.enabled = value;
    this.level(value);
  }

  level(on) {
    this.audible = Boolean(on && this.enabled);
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.audible ? .85 : 0, now, this.audible ? .035 : .018);
    if (this.audible) return;
    for (const ch of this.channels) {
      if (!ch.source || ch.freeAt <= now) continue;
      const gain = ch.gain.gain;
      if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
      else {
        const value = gain.value;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(value, now);
      }
      gain.setTargetAtTime(0, now, .012);
      ch.freeAt = Math.min(ch.freeAt, now + .09);
      ch.source.stop(ch.freeAt);
    }
    this.resetContact();
  }

  resetContact() {
    this.nextStroke.fill(0);
    this.laneHeat.fill(0);
    this.lastInLane.fill(-Infinity);
    this.nextTexture = this.nextBody = this.nextTracked = this.nextDrop = 0;
    this.nextRip = this.nextTrackedRip = 0;
    this.lastTextureOffset = 0;
  }

  play(name, gain, pan, depth, gesture) {
    if (!this.samples || !this.audible || this.ctx.state !== 'running') return false;
    const ctx = this.ctx, now = ctx.currentTime + .006;
    // Channel zero carries the sheet. Two channels are reserved for visible
    // close-up actions so a crowd in the distance can't mask the tracked mouth.
    const first = name === 'paper-surface' ? 0 : 1;
    const limit = first === 0 ? 1 : gesture.priority ? 6 : 4;
    let ch;
    for (let i = first; i < limit; i++) {
      if (this.channels[i].freeAt <= now) { ch = this.channels[i]; break; }
    }
    if (!ch) return false;
    const source = ctx.createBufferSource();
    source.buffer = this.samples[name];
    source.playbackRate.value = gesture.rate;
    ch.tone.frequency.setValueAtTime(10400 / (1 + 2.6 * depth), now);
    if (ch.pan.pan) ch.pan.pan.setValueAtTime(pan, now);
    const end = now + gesture.length / gesture.rate;
    const envelope = ch.gain.gain;
    envelope.cancelScheduledValues(now);
    envelope.setValueAtTime(0, now);
    envelope.linearRampToValueAtTime(gain, now + gesture.attack);
    envelope.setValueAtTime(gain, end - gesture.release);
    envelope.linearRampToValueAtTime(0, end);
    source.connect(ch.tone);
    ch.source = source;
    ch.freeAt = end + .002;
    source.onended = () => {
      source.disconnect();
      if (ch.source === source) ch.source = null;
    };
    source.start(now, gesture.offset, gesture.length);
    return true;
  }

  nextCue(name) {
    const list = cues[name];
    let i = Math.floor(Math.random() * list.length);
    if (i === this.lastCue[name]) i = (i + 1) % list.length;
    this.lastCue[name] = i;
    return list[i];
  }

  paperSettle() {
    this.play('slide', .51, -.04, .14, {
      offset: 0, length: .335, rate: .96, attack: .012, release: .042, priority: true
    });
  }

  texture(now, lane, pan, depth, reach, paper, tail) {
    const elapsed = now - this.lastInLane[lane];
    this.laneHeat[lane] = Math.min(4, this.laneHeat[lane] * Math.exp(-elapsed / .33) + reach);
    this.lastInLane[lane] = now;
    if (now < this.nextTexture || paper < .045 || this.laneHeat[lane] < 1.3) return;
    // A brief piece of the original take follows a cluster of actual scrapes
    // in one place. Skip ahead in the recording and leave air before the next.
    const length = between(.22, .47);
    const range = this.samples['paper-surface'].duration - .49;
    const offset = (this.lastTextureOffset + between(.9, 2.8)) % range;
    const gain = (.15 + .037 * this.laneHeat[lane]) * reach * (.45 + .55 * tail);
    this.play('paper-surface', gain, pan * .8, depth + .18, {
      offset, length, rate: between(.93, 1.06), attack: .044, release: .09
    });
    this.lastTextureOffset = offset;
    this.nextTexture = now + length + between(.23, .72) + (1 - tail) * .5;
  }

  event(type, position, width, focus, close = false, view) {
    if (!this.audible || !this.samples || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const zoom = Math.max(1, view?.zoom ?? (close ? 3.4 : 1));
    const height = view?.height ?? width * (width < 650 ? 1 : .5);
    const nx = 2 * zoom * (position.x - (focus?.x ?? width / 2)) / width;
    const ny = 2 * zoom * (position.y - (focus?.y ?? height / 2)) / height;
    const edge = Math.max(Math.abs(nx), Math.abs(ny));
    if (edge >= 1.12) return;
    const macro = smoothstep(1, 2.6, zoom);
    const tracked = Boolean(view?.tracked && macro > .12);
    const paper = clamp(view?.remaining ?? 1, 0, 1);
    const tail = smoothstep(.005, .18, paper);
    const visible = 1 - smoothstep(.80, 1.12, edge);
    const radial = nx * nx * .62 + ny * ny * .38;
    const reach = visible / (1 + radial * (.36 + macro * 1.2))
      * (1 + macro * (tracked ? .16 : -.46));
    if (reach < .065) return;
    const pan = clamp(nx * (.44 + macro * .24), -.66, .66);
    const depth = .14 + radial * .62 + (tracked ? 0 : macro * .36);
    const lane = clamp(Math.floor((nx + 1) * 2), 0, 3);
    const gain = reach * (.57 + .43 * tail);
    if (type === 'drop') {
      if (now < this.nextDrop) return;
      this.nextDrop = now + between(.45, .81);
      this.play('slide', .14 * gain, pan, depth, {
        offset: .15, length: .095, rate: between(.99, 1.08), attack: .009, release: .022
      });
      return;
    }

    this.texture(now, lane, pan, depth, reach, paper, tail);
    const rip = type === 'tear';
    const fibre = type === 'fibre' || type === 'pull';
    // A tear can break through a group of quieter bites; a tracked bite can
    // be heard while a neighbor finishes its stroke. All caps use audio time.
    if (rip) {
      if (now < (tracked ? this.nextTrackedRip : this.nextRip)) return;
      if (tracked) this.nextTrackedRip = now + between(.27, .4);
      this.nextRip = now + between(.38, .64);
    } else if (tracked) {
      if (now < this.nextTracked) return;
    } else if (now < this.nextBody || now < this.nextStroke[lane]) return;

    const spacing = 1 + (1 - tail) * 1.15;
    if (tracked) this.nextTracked = now + (rip ? .19 : between(.095, .15)) * spacing;
    else this.nextBody = now + (rip ? .16 : between(.095, .155)) * spacing;
    this.nextStroke[lane] = now + between(.2, .36) * spacing;

    const name = rip || fibre ? 'tear' : 'scrape';
    const [start, duration] = this.nextCue(name);
    const length = duration * (rip ? 1 : fibre ? between(.65, .79) : between(.49, .78));
    const offset = start + (duration - length) * between(.22, .67);
    const level = rip ? .83 : fibre ? .53 : .46;
    this.play(name, level * gain * between(.85, 1), pan, depth, {
      offset, length, rate: rip ? between(.94, 1.03) : between(.92, 1.09),
      attack: rip ? .006 : .011, release: rip ? .032 : .022, priority: tracked
    });
  }
}
