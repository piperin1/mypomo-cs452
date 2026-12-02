export const SCENES = [
  { id: 'none',           name: 'None',           type: null },
  { id: 'falling-leaves', name: 'Falling leaves', type: 'particles', load: () => import('../scenes/falling-leaves.js') },
  { id: 'rain',           name: 'Rain',           type: 'particles', load: () => import('../scenes/rain.js') },
  { id: 'snow',           name: 'Snow',           type: 'particles', load: () => import('../scenes/snow.js') },
];

export const INTENSITIES = [
  { id: 'light',  name: 'Light' },
  { id: 'medium', name: 'Medium' },
  { id: 'heavy',  name: 'Heavy' },
];
