/* Central media manifest. These paths reference the supplied brand assets. */
export const assets = {
  logo: '/assets/logos/file_0000000079c48211a94c3e0e2613531b.png',
  hero: '/assets/brand/file_0000000010f0821192c763452094151d.png',
  story: '/assets/brand/IMG_20260929_014453.png',
  feature: '/assets/brand/file_00000000d7508211b1985b8f74161535.png',
  collections: {
    'avant-garde': '/assets/brand/file_00000000d7508211b1985b8f74161535.png',
    'graphic-street-wear': '/assets/brand/file_00000000e1c081fa81c9207709558338.png',
    'silhouette-couture': '/assets/brand/file_00000000377c8208a59c67868bcb6a18.png',
  },
  social: [
    '/assets/brand/file_0000000006c08208a531330c6b30defe.png',
    '/assets/brand/file_000000004ee88208a3160834bae61b9c.png',
    '/assets/brand/IMG_20261104_140307.png',
    '/assets/brand/Screenshot_2026-11-11-12-20-31-46_1c337646f29875672b5a61192b9010f9.jpg',
  ],
};

export const imageFor = (asset, label, variant = '') => {
  if (asset) return `<img src="${asset}" alt="${label}" loading="lazy" />`;
  return `<div class="asset-placeholder ${variant}" aria-label="${label}" role="img"><span>THE<br>VEGAS</span><i>${label}</i></div>`;
};
