import callSound from '../../sounds/callsound.mp3';
import joinSound from '../../sounds/join sound.mp3';
import doneSound from '../../sounds/done sound.mp3';

const soundFiles = { call: callSound, join: joinSound, done: doneSound };

export function playSound(name, { loop = false, volume = 0.55 } = {}) {
  if (typeof window === 'undefined' || window.localStorage.getItem('site_sound') === 'false') return () => {};
  const source = soundFiles[name];
  if (!source) return () => {};

  const audio = new Audio(source);
  audio.volume = volume;
  audio.loop = loop;
  audio.play().catch(() => {});
  return () => {
    audio.pause();
    audio.currentTime = 0;
  };
}
