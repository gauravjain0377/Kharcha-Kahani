// The family, drawn from parts. Faces change with the emotion of the line.
const INK = '#2b0f26';
const LOOK = {
  narrator:  { skin: '#a86b43', hair: '#d9d4dc', cloth: '#1f3b57', beard: 1, shawl: '#c79a2e', specs: 0 },
  saving:    { skin: '#c98d5f', hair: '#26131c', cloth: '#f0b429', woman: 1, pallu: '#f0b429', bindi: 1, ear: 1 },
  food:      { skin: '#b97a4c', hair: '#3a1420', cloth: '#e23a2e', woman: 1, big: 1, bindi: 1, ear: 1, prop: 'bag' },
  shopping:  { skin: '#c58a63', hair: '#6b6472', cloth: '#6d2a8c', woman: 1, bun: 1, bindi: 1, ear: 1, specs: 1 },
  emi:       { skin: '#99603b', hair: '#ece7ee', cloth: '#f6f1ea', turban: '#a3201d', tache: 1.35 },
  subs:      { skin: '#b57d52', hair: '#1d1016', cloth: '#157a6e', mop: 1, phones: 1 },
  travel:    { skin: '#a5683f', hair: '#1d1016', cloth: '#d9782b', cap: '#20476b', tache: .8 },
  groceries: { skin: '#b9805a', hair: '#f1edf2', cloth: '#3f7d3a', woman: 1, pallu: '#e9f1e4', bindi: 1, specs: 1, old: 1 },
  bills:     { skin: '#ad7348', hair: '#241219', cloth: '#7a8b99', part: 1, specs: 1, tache: .7, tie: 1 },
  people:    { skin: '#bd8455', hair: '#1d1016', cloth: '#d43f7c', mop: 1, shades: 1 },
  other:     { skin: '#a96f47', hair: '#6b6472', cloth: '#8a6a3b', part: 1, beard: .6 },
};
// brow tilt, brow lift, eye openness, mouth shape
const FACE = {
  neutral: [0, 0, 1, 'M84 156q16 6 32 0'], happy: [-4, -4, .85, 'M78 150q22 28 44 0z'], sad: [-16, -2, .7, 'M84 164q16-14 32 0'],
  angry: [18, 6, .9, 'M80 162q20-14 40 0l-3 6q-17-9-34 0z'], fear: [-14, -10, 1.45, 'M86 152q14-8 28 0q4 18-14 18t-14-18z'],
  confused: [9, -6, 1.15, 'M84 160q10-10 18-2t16-4'], whisper: [-3, -3, .8, 'M92 155q8-6 16 0q1 9-8 9t-8-9z'], shout: [16, -2, 1.3, 'M78 148q22-10 44 0q4 32-22 32t-22-32z'],
};
const el = (tag, a) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;

export function portrait(role, emotion = 'neutral') {
  const p = LOOK[role] || LOOK.other, [tilt, lift, open, mouth] = FACE[emotion] || FACE.neutral;
  const s = [];
  // behind the head
  if (p.big) s.push(el('path', { d: 'M40 190C14 120 36 28 100 28s86 92 60 162z', fill: p.hair }));
  if (p.bun) s.push(el('circle', { cx: 100, cy: 34, r: 24, fill: p.hair }));
  if (p.woman && !p.big) s.push(el('path', { d: 'M48 150c-8-70 10-104 52-104s60 34 52 104z', fill: p.hair }));
  if (p.pallu) s.push(el('path', { d: 'M22 240C26 130 30 34 100 34s74 96 78 206z', fill: p.pallu, stroke: '#a8322a', 'stroke-width': 5 }));
  // body
  s.push(el('path', { d: 'M86 170h28v32H86z', fill: p.skin }), el('path', { d: 'M12 240c2-34 30-46 66-50q22 18 44 0c36 4 64 16 66 50z', fill: p.cloth }));
  if (p.pallu) s.push(el('path', { d: 'M30 240c10-40 36-46 50-50l66 50z', fill: p.pallu, stroke: '#a8322a', 'stroke-width': 4 }));
  if (p.shawl) s.push(el('path', { d: 'M20 240c4-32 26-42 52-49l18 49zM180 240c-4-32-26-42-52-49l-18 49z', fill: p.shawl }));
  if (p.tie) s.push(el('path', { d: 'M94 198h12l5 42H89z', fill: '#7d1836' }));
  // head
  s.push(el('ellipse', { cx: 52, cy: 124, rx: 8, ry: 13, fill: p.skin }), el('ellipse', { cx: 148, cy: 124, rx: 8, ry: 13, fill: p.skin }));
  s.push(el('path', { d: 'M52 108c0-38 20-56 48-56s48 18 48 56c0 46-20 76-48 76s-48-30-48-76z', fill: p.skin }));
  if (p.beard) s.push(el('path', { d: `M54 128c2 ${40 + 22 * p.beard} 24 ${66 + 10 * p.beard} 46 ${66 + 10 * p.beard}s44-26 46-${66 - 0}c-8 18-18 14-46 14s-38 4-46-14z`.replace('s44-26 46-66', `s44-${26 + 0} 46-${66 + 10 * p.beard}`), fill: p.hair }));
  // hair
  if (p.woman) s.push(el('path', { d: 'M50 112c0-46 22-64 50-64s50 18 50 64c-10-24-30-40-50-46-20 6-40 22-50 46z', fill: p.hair }), el('path', { d: 'M100 50v16', stroke: '#c22', 'stroke-width': 4 }));
  if (p.part || p.beard) s.push(el('path', { d: 'M50 108c-4-46 24-62 52-60 30 0 52 20 48 60-6-18-14-28-22-32-24 2-44 0-56-6-10 8-18 20-22 38z', fill: p.hair }));
  if (p.mop) s.push(el('path', { d: 'M46 112c-8-48 22-70 56-68 36 0 60 26 52 68-4-12-10-20-16-24l-6 14-14-16-12 14-14-16-12 18-12-14c-10 4-18 12-22 24z', fill: p.hair }));
  if (p.turban) s.push(el('path', { d: 'M44 98c-10-50 26-68 56-68s66 18 56 68c-16-18-36-24-56-24s-40 6-56 24z', fill: p.turban }), el('path', { d: 'M46 84C70 56 118 44 150 62M44 96c22-24 64-36 108-20', fill: 'none', stroke: '#fff', 'stroke-opacity': .35, 'stroke-width': 4 }), el('circle', { cx: 100, cy: 54, r: 7, fill: '#ffc83d' }));
  if (p.cap) s.push(el('path', { d: 'M48 96c-2-36 24-52 52-52s54 16 52 52zM40 96h84q-40 16-84 6z', fill: p.cap }));
  if (p.phones) s.push(el('path', { d: 'M46 122c-6-90 114-90 108 0', fill: 'none', stroke: INK, 'stroke-width': 7 }), el('rect', { x: 38, y: 108, width: 16, height: 32, rx: 7, fill: '#e23a2e' }), el('rect', { x: 146, y: 108, width: 16, height: 32, rx: 7, fill: '#e23a2e' }));
  // face
  const eye = (x, side) => {
    const g = [el('ellipse', { cx: x, cy: 118, rx: 10, ry: (7.5 * open).toFixed(1), fill: '#fff' }), el('circle', { cx: x, cy: 118, r: Math.min(5, 5.4 * open).toFixed(1), fill: INK })];
    if (p.woman) g.push(el('path', { d: `M${x - 11} ${118 - 5 * open}q11-${7 * open} 22 0`, fill: 'none', stroke: INK, 'stroke-width': 3.5, 'stroke-linecap': 'round' }));
    return `<g class="eye">${g.join('')}</g>` + el('path', { d: `M${x - 12} 100q12-7 24 0`, fill: 'none', stroke: p.old || p.beard ? '#8d8391' : INK, 'stroke-width': 5, 'stroke-linecap': 'round', transform: `translate(0 ${lift}) rotate(${side * tilt} ${x} 100)` });
  };
  s.push(p.shades ? el('path', { d: 'M62 108h34l-3 18q-14 8-28 0zM104 108h34l-3 18q-14 8-28 0zM96 111h8', fill: INK, stroke: INK, 'stroke-width': 3 }) : eye(80, 1) + eye(120, -1));
  if (p.shades) s.push(...[[79, 1], [121, -1]].map(([x, side]) => el('path', { d: `M${x - 12} 98q12-7 24 0`, fill: 'none', stroke: INK, 'stroke-width': 5, 'stroke-linecap': 'round', transform: `translate(0 ${lift}) rotate(${side * tilt} ${x} 98)` })));
  if (p.specs) s.push(el('circle', { cx: 80, cy: 118, r: 16, fill: 'none', stroke: INK, 'stroke-width': 3 }), el('circle', { cx: 120, cy: 118, r: 16, fill: 'none', stroke: INK, 'stroke-width': 3 }), el('path', { d: 'M96 117q4-3 8 0', fill: 'none', stroke: INK, 'stroke-width': 3 }));
  s.push(el('path', { d: 'M100 118q-8 18 2 20', fill: 'none', stroke: INK, 'stroke-opacity': .45, 'stroke-width': 3, 'stroke-linecap': 'round' }));
  if (p.bindi) s.push(el('circle', { cx: 100, cy: 92, r: 5, fill: '#c4125b' }));
  if (p.ear) s.push(el('circle', { cx: 51, cy: 142, r: 7, fill: '#ffc83d' }), el('circle', { cx: 149, cy: 142, r: 7, fill: '#ffc83d' }));
  const openMouth = /z$/.test(mouth);
  s.push(`<g class="mouth">${el('path', { d: mouth, fill: openMouth ? '#6b1023' : 'none', stroke: p.woman ? '#a3123f' : INK, 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })}</g>`);
  // the speaking mouth, shaped by lips.js while a line plays
  s.push(`<g class="speak"><clipPath id="lips"><path/></clipPath><g clip-path="url(#lips)">${el('path', { d: 'M60 130h80v60H60z', fill: '#5a0c1f' })}${el('ellipse', { cx: 100, cy: 177, rx: 13, ry: 10, fill: '#d9566a' })}${el('path', { d: 'M78 140h44v13q-22 5-44 0z', fill: '#fff' })}</g>${el('path', { class: 'lip', fill: 'none', stroke: p.woman ? '#a3123f' : '#7d3a33', 'stroke-width': 4, 'stroke-linejoin': 'round' })}</g>`);
  if (p.tache) s.push(el('path', { d: 'M100 143c-8-6-24-4-34 8 14 0 26 2 34-2 8 4 20 2 34 2-10-12-26-14-34-8z', fill: p.hair, transform: `translate(${100 - 100 * p.tache} ${143 - 143 * p.tache}) scale(${p.tache})` }));
  if (emotion === 'sad') s.push(el('path', { d: 'M74 130q-7 12 0 15 7-3 0-15zM128 134q-7 12 0 15 7-3 0-15z', fill: '#6cc4ef' }));
  if (emotion === 'fear') s.push(el('path', { d: 'M142 76q-8 14 0 18 8-4 0-18z', fill: '#9bdcf7' }));
  if (p.prop === 'bag') s.push(el('path', { d: 'M136 196h44l6 44h-56z', fill: '#f7e6c4', stroke: INK, 'stroke-width': 3 }), el('path', { d: 'M147 196c0-16 22-16 22 0', fill: 'none', stroke: INK, 'stroke-width': 3 }), el('path', { d: 'M148 214h20', stroke: '#e23a2e', 'stroke-width': 5 }));
  return `<svg viewBox="0 0 200 240" role="img" aria-label="${role}, ${emotion}">${s.join('')}</svg>`;
}
