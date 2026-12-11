/* Рисованные иконки вместо эмодзи. Линии карандашом, фильтр #rough делает их чуть неровными. */
(function () {
  const W = (body, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 32 32" aria-hidden="true"><g filter="url(#rough)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
  const RED = '#d9475f', GOLD = '#e7b44c', BLUE = '#7fb4d8';
  const I = {
    heart: (fill = RED) => W(`<path d="M16 27C9 22 4 17.5 4 11.8 4 8.3 6.8 5.6 10.1 5.6c2.6 0 4.6 1.5 5.9 3.6 1.3-2.1 3.3-3.6 5.9-3.6C25.2 5.6 28 8.3 28 11.8 28 17.5 23 22 16 27z" fill="${fill}" stroke="#7d2232"/><path d="M8.5 11c.3-1.7 1.4-2.6 2.8-2.8" stroke="#fff" stroke-width="1.5" opacity=".7"/>`, 'heart-ic'),
    calendar: () => W(`<rect x="5" y="7" width="22" height="20" rx="2.5"/><path d="M5 13h22M11 4v6M21 4v6"/><path d="M10 18h3M15 18h3M20 18h2M10 22h3M15 22h3"/><circle cx="21" cy="22" r="2.2" fill="${RED}" stroke="none"/>`),
    dice: () => W(`<rect x="5" y="5" width="22" height="22" rx="5" transform="rotate(-6 16 16)"/><circle cx="11" cy="11.5" r="1.6" fill="currentColor"/><circle cx="16" cy="16" r="1.6" fill="${RED}" stroke="${RED}"/><circle cx="21" cy="20.5" r="1.6" fill="currentColor"/>`),
    cake: () => W(`<path d="M6 27h20M7 27V17c0-1.5 1-2.5 2.5-2.5h13c1.5 0 2.5 1 2.5 2.5v10"/><path d="M7 20.5c2 1.6 3.5 1.6 5.5 0s3.5-1.6 5.5 0 3.5 1.6 5.5 0"/><path d="M12 14.5v-4M16 14.5v-4M20 14.5v-4"/><path d="M12 8.5c-.8-1-.2-2.3 0-3 .6.7 1 2 0 3zM16 8.5c-.8-1-.2-2.3 0-3 .6.7 1 2 0 3zM20 8.5c-.8-1-.2-2.3 0-3 .6.7 1 2 0 3z" fill="${GOLD}" stroke="${GOLD}"/>`),
    ufo: () => W(`<ellipse cx="16" cy="16" rx="12" ry="4.5"/><path d="M9.5 14c.5-4 3.2-6.5 6.5-6.5s6 2.5 6.5 6.5"/><circle cx="10" cy="16.5" r="1" fill="currentColor"/><circle cx="16" cy="17.5" r="1" fill="${RED}" stroke="${RED}"/><circle cx="22" cy="16.5" r="1" fill="currentColor"/><path d="M12 22l-2 5M20 22l2 5" stroke-dasharray="1.5 2.5"/>`),
    snow: () => W(`<path d="M16 4v24M5.6 10l20.8 12M5.6 22l20.8-12"/><path d="M13 6.5l3 2.5 3-2.5M13 25.5l3-2.5 3 2.5M6.3 14.5l3.4-.6-1.2-3.2M25.7 17.5l-3.4.6 1.2 3.2M8.5 21.3l1.2-3.2-3.4-.6M23.5 10.7l-1.2 3.2 3.4.6" stroke="${BLUE}"/>`),
    check: () => W(`<path d="M6 17.5l6 6L26.5 8" stroke="${RED}" stroke-width="2.6"/>`),
    lock: () => W(`<rect x="7" y="14" width="18" height="13" rx="3"/><path d="M11 14v-3.5a5 5 0 0110 0V14"/><circle cx="16" cy="20" r="1.8" fill="${RED}" stroke="${RED}"/><path d="M16 21.5v2.3"/>`),
    letter: () => W(`<rect x="4" y="8" width="24" height="17" rx="2"/><path d="M4.5 9l11.5 9 11.5-9"/><path d="M16 21.6c-1.9-1.4-3-2.4-3-3.6 0-.9.7-1.6 1.6-1.6.6 0 1.1.3 1.4.8.3-.5.8-.8 1.4-.8.9 0 1.6.7 1.6 1.6 0 1.2-1.1 2.2-3 3.6z" fill="${RED}" stroke="${RED}" stroke-width="1"/>`),
    camera: () => W(`<path d="M5 11.5c0-1.4 1.1-2.5 2.5-2.5h3l2-3h7l2 3h3c1.4 0 2.5 1.1 2.5 2.5V23c0 1.4-1.1 2.5-2.5 2.5h-17C6.1 25.5 5 24.4 5 23z"/><circle cx="16" cy="17" r="5"/><circle cx="16" cy="17" r="1.8" fill="${RED}" stroke="none"/>`),
    star: () => W(`<path d="M16 4l3.6 7.4 8.1 1.1-5.9 5.7 1.4 8.1L16 22.4l-7.2 3.9 1.4-8.1-5.9-5.7 8.1-1.1z" fill="${GOLD}"/>`),
    coffee: () => W(`<path d="M6 12h16v7a7 7 0 01-7 7h-2a7 7 0 01-7-7z"/><path d="M22 14h1.5a3.5 3.5 0 010 7H21"/><path d="M11 9c-1-1.5 1-2.5 0-4M15 9c-1-1.5 1-2.5 0-4M19 9c-1-1.5 1-2.5 0-4" stroke-width="1.6"/>`),
    film: () => W(`<rect x="5" y="7" width="22" height="18" rx="2"/><path d="M10 7v18M22 7v18M5 12h5M5 20h5M22 12h5M22 20h5"/><path d="M14 13l5 3-5 3z" fill="${RED}" stroke="${RED}"/>`),
    music: () => W(`<path d="M12 23V8l13-3v14"/><circle cx="9" cy="23" r="3.2" fill="currentColor"/><circle cx="22" cy="19" r="3.2" fill="${RED}" stroke="${RED}"/>`),
    gift: () => W(`<rect x="5" y="13" width="22" height="14" rx="1.5"/><path d="M4 9.5h24V13H4zM16 9.5V27"/><path d="M16 9.5c-3-4.5-7-4-7-1.5s4 1.5 7 1.5c3 0 7 1 7-1.5s-4-3-7 1.5z" stroke="${RED}"/>`),
    sparkle: () => W(`<path d="M16 3c1 6.5 3 9 10 10-7 1-9 3.5-10 10-1-6.5-3-9-10-10 7-1 9-3.5 10-10z" fill="${RED}" stroke="${RED}"/><path d="M25 21c.4 2.4 1.2 3.3 3.5 3.7-2.3.4-3.1 1.3-3.5 3.7-.4-2.4-1.2-3.3-3.5-3.7 2.3-.4 3.1-1.3 3.5-3.7z" stroke-width="1.4"/>`),
    plus: () => W(`<path d="M16 6v20M6 16h20" stroke-width="2.6"/>`),
    zoomOut: () => W(`<circle cx="14" cy="14" r="8"/><path d="M20 20l6.5 6.5M10.5 14h7" stroke-width="2.4"/>`),
    hand: () => W(`<path d="M11 17V8.5a2 2 0 014 0V15M15 14V6.5a2 2 0 014 0V15M19 14.5V9a2 2 0 014 0v9c0 5-3 9-8 9-3.5 0-5.5-1.5-7.5-4.5L5 18.5c-.9-1.4 1-3 2.3-1.8L11 20"/>`),
    eye: () => W(`<path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16z"/><circle cx="16" cy="16" r="3.5" fill="currentColor"/>`),
  };
  // Иконки на выбор для воспоминания без фото
  const MEM_ICONS = ['heart', 'star', 'snow', 'coffee', 'film', 'music', 'gift', 'camera'];
  window.OSTROV_ICONS = { I, MEM_ICONS, icon: (n) => (I[n] || I.heart)() };
})();
