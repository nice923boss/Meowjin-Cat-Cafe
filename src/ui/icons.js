// Hand-drawn line icons on a 32 grid.
const s = (d, o = '') => `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" ${o}>${d}</svg>`;
export const ICON = {
  hand: s('<path d="M16 26.5c-5 0-7.6-2.1-7.6-4.9 0-3.3 3.7-6.6 7.6-6.6s7.6 3.3 7.6 6.6c0 2.8-2.6 4.9-7.6 4.9z" fill="currentColor"/><ellipse cx="6.6" cy="14.6" rx="2.3" ry="3.1" fill="currentColor"/><ellipse cx="12.3" cy="8.6" rx="2.4" ry="3.4" fill="currentColor"/><ellipse cx="19.7" cy="8.6" rx="2.4" ry="3.4" fill="currentColor"/><ellipse cx="25.4" cy="14.6" rx="2.3" ry="3.1" fill="currentColor"/>'),
  wand: s('<path d="M5 27 19 9"/><path d="M19 9c5-3 8 1 6 6"/><path d="M25 15c-3 2.4-3.4 6-.6 9.5 3-2.9 3.2-6.8.6-9.5z" fill="currentColor"/>'),
  treat: s('<path d="M4 16c4-6.5 12.5-8 18.5-2.6L28 9v14l-5.5-4.4C16.5 24 8 22.5 4 16z"/><circle cx="10.5" cy="15" r="1.3" fill="currentColor" stroke="none"/><path d="M15.5 12.5c1.5 2.2 1.5 4.8 0 7"/>'),
  camera: s('<path d="M4 11.5h5.5L12 8h8l2.5 3.5H28V25H4z"/><circle cx="16" cy="17.8" r="4.6"/>'),
  call: s('<path d="M7 21.5V14l-1-7 5.5 3.8a12 12 0 0 1 6 0L23 7l-1 7v7.5C20 24.5 9 24.5 7 21.5z"/><path d="M26 12.5c1.6 2.4 1.6 5.6 0 8M12 17.5h.1M17.4 17.5h.1"/>'),
  book: s('<path d="M16 9c-3-2.2-7-2.6-11-2v17c4-.6 8-.2 11 2 3-2.2 7-2.6 11-2V7c-4-.6-8-.2-11 2zM16 9v17"/>'),
  day: s('<circle cx="16" cy="16" r="5.5"/><path d="M16 4.5v2.3M16 25.2v2.3M4.5 16h2.3M25.2 16h2.3M7.9 7.9l1.6 1.6M22.5 22.5l1.6 1.6M7.9 24.1l1.6-1.6M22.5 9.5l1.6-1.6"/>'),
  dusk: s('<path d="M4 22h24M8.5 22a7.5 7.5 0 0 1 15 0M16 8.5v2.3M6.5 13l1.8 1.5M25.5 13l-1.8 1.5M9 26.5h14"/>'),
  night: s('<path d="M22 6.5a8 8 0 1 0 4.5 11A9 9 0 0 1 22 6.5zM8 23l-1.5 4M14 24.5 12.5 28M20 24.5 18.5 28"/>'),
  on: s('<path d="M5 12.5h4.5L16 7v18l-6.5-5.5H5zM20.5 12a6 6 0 0 1 0 8M24 8.8a11 11 0 0 1 0 14.4"/>'),
  off: s('<path d="M5 12.5h4.5L16 7v18l-6.5-5.5H5zM21 13l6 6M27 13l-6 6"/>'),
  gyro: s('<rect x="10.5" y="6" width="11" height="20" rx="2.4"/><path d="M6 11.5c-1.9 2.9-1.9 6.1 0 9M26 11.5c1.9 2.9 1.9 6.1 0 9"/>'),
  help: s('<path d="M11.5 12a4.6 4.6 0 1 1 6.5 4.2c-1.4.7-2 1.6-2 3.3"/><circle cx="16" cy="24.5" r="1.5" fill="currentColor" stroke="none"/>'),
  close: s('<path d="M8 8l16 16M24 8 8 24"/>'), save: s('<path d="M16 5v14M10 14l6 6 6-6M6 26h20"/>'), share: s('<path d="M16 20V5M10.5 10 16 4.5 21.5 10M8 15H6v12h20V15h-2"/>'), back: s('<path d="M13 8l-8 8 8 8M5.5 16H27"/>'),
  heart: '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21C3 14.5 1 10.5 1 7a5.7 5.7 0 0 1 11-2 5.7 5.7 0 0 1 11 2c0 3.5-2 7.5-11 14z"/></svg>',
  line: '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 4C8.8 4 3 8.7 3 14.5c0 5.2 4.6 9.5 10.9 10.3.4.1 1 .3 1.1.7.1.3.1.9 0 1.2l-.2 1.1c0 .3-.3 1.3 1.1.7 1.5-.6 7.9-4.6 10.7-7.9 2-2.1 2.4-4.2 2.4-6.1C29 8.7 23.2 4 16 4z"/></svg>',
};
