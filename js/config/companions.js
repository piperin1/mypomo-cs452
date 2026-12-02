const catFrame = (n) => `assets/scenes/cat_anims/cat_anims_${String(n).padStart(2, '0')}.png`;

export const COMPANIONS = [
  { id: 'none', name: 'None' },
  {
    id: 'cat',
    name: 'Cat',
    frames: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(catFrame),
    fps: 12,
    sequences: {
      focus: '112233221122332211223322112233221122334455443322',
      break: '6677889988776666',
    },
  },
];
