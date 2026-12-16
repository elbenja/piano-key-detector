// Short movements that answer an action. Each call restarts its movement.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const EASE = 'cubic-bezier(.2, .7, .2, 1)';

function animate(element, keyframes, options) {
  if (!reduced.matches) element.animate(keyframes, { easing: 'ease-out', ...options });
}

// Not right.
export const shake = element => animate(element, { translate: ['0', '-7px', '6px', '-3px', '0'] }, { duration: 340 });

// Right.
export const pop = element => animate(element, { scale: ['.5', '1.3', '1'] }, { duration: 260 });

// All done.
export const hop = (element, delay = 0) =>
  animate(element, { translate: ['0', '0 -9px', '0 2px', '0'] }, { duration: 500, delay });

// A new title, drawn in from the thinnest weight of the display font.
export const printIn = element =>
  animate(element, { opacity: [.2, 1], fontWeight: [200, 900], translate: ['0 6px', '0'] }, { duration: 380, easing: EASE });

export const dropIn = element =>
  animate(element, { opacity: [0, 1], translate: ['0 -6px', '0'] }, { duration: 180, easing: EASE });
