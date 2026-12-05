import { getSettings } from './settings';
import type { SfxName } from './types';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.12): void {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playSfx(name: SfxName): void {
  if (!getSettings().sound) return;
  switch (name) {
    case 'tap':
      tone(660, 0, 0.06, 'triangle', 0.08);
      break;
    case 'move':
      tone(440, 0, 0.05, 'sine', 0.07);
      break;
    case 'pop':
      tone(880, 0, 0.05, 'square', 0.04);
      tone(1320, 0.04, 0.06, 'square', 0.03);
      break;
    case 'good':
      tone(660, 0, 0.08, 'triangle');
      tone(990, 0.07, 0.12, 'triangle');
      break;
    case 'bad':
      tone(200, 0, 0.18, 'sawtooth', 0.06);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle'));
      break;
    case 'lose':
      [392, 330, 262].forEach((f, i) => tone(f, i * 0.12, 0.25, 'sawtooth', 0.05));
      break;
  }
}

export function vibrate(ms = 15): void {
  if (!getSettings().vibration) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}
