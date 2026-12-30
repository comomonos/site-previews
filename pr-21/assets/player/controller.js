// Front views use a 640 × 294 viewBox. Button centers also anchor the
// binding lines, so the two move together when the selected controller changes.
const standard = {
  select:'Back', start:'Start', A:'A', B:'B', west:'X', north:'Y',
  L:'LB', R:'RB', LT:'LT', RT:'RT', LS:'LS', RS:'RS', home:'Home'
};
const sony = {
  select:'Share', start:'Options', A:'×', B:'○', west:'□', north:'△',
  L:'L1', R:'R1', LT:'L2', RT:'R2', LS:'L3', RS:'R3', home:'PS', 'extra-17':'Touchpad'
};
const xbox = {
  labels:{...standard, select:'View', start:'Menu', home:'Xbox'},
  left:[225,100], right:[369,155], cross:[272,160], face:[415,100,26,26],
  menu:[293,100],
  outline:'M320 38 C227 38 198 36 178 79 C162 115 131 203 136 250 C138 273 151 285 170 288 C190 289 216 242 234 226 Q248 211 271 211 H369 Q392 211 406 226 C424 242 450 289 470 288 C489 285 502 273 504 250 C509 203 478 115 462 79 C442 36 413 38 320 38Z',
  detail:'<path class="seam" d="M170 287Q222 220 246 213Q256 208 283 208H357Q384 208 394 213Q418 220 470 287"/>'
};

export const layouts = {
  generic:{
    title:'Generic', labels:standard,
    left:[217,101], right:[375,160], cross:[265,160], face:[423,101,28,27],
    menu:[288,85],
    outline:'M252 40 Q320 49 388 40 C438 33 462 56 476 104 Q508 214 499 251 C493 284 458 292 437 267 L403 221 Q393 208 373 208 H267 Q247 208 237 221 L203 267 C182 292 147 284 141 251 Q132 214 164 104 C178 56 202 33 252 40Z'
  },
  series:{
    ...xbox, title:'Xbox Series',
    labels:{...xbox.labels, 'extra-17':'Share', 'extra-15':'Share'}
  },
  one:{
    ...xbox, title:'Xbox One',
    detail:'<path class="inset" d="M192 58Q216 37 281 39H359Q424 37 448 58L350 77Q320 87 290 77Z"/>'
  },
  xbox360:{
    title:'Xbox 360', labels:{...standard, home:'Xbox'},
    left:[223,100], right:[373,154], cross:[267,154], face:[417,100,26,26],
    menu:[281,93],
    outline:'M320 55 C264 55 255 36 221 40 Q184 44 168 103 C153 149 126 222 141 265 Q152 293 184 280 C216 264 224 220 252 209 C288 194 352 194 388 209 C416 220 424 264 456 280 Q488 293 499 265 C514 222 487 149 472 103 Q456 44 419 40 C385 36 376 55 320 55Z',
    detail:'<path class="seam" d="M153 279C184 275 210 221 243 209Q270 193 320 193Q370 193 397 209C430 221 456 275 487 279"/>'
  },
  dualsense:{
    title:'DualSense', labels:{...sony, select:'Create'},
    left:[258,158], right:[382,158], cross:[200,102], face:[440,102,29,29],
    menu:[233,65],
    outline:'M320 43 Q278 43 249 39 C202 33 167 49 151 106 C132 165 119 249 131 278 Q136 290 154 288 C179 287 203 202 241 201 Q320 208 399 201 C437 202 461 287 486 288 Q504 290 509 278 C521 249 508 165 489 106 C473 49 438 33 391 39 Q362 43 320 43Z',
    detail:'<path class="inset" d="M140 286Q157 277 174 214C193 142 246 131 249 96L243 43H397L391 96C394 131 447 142 466 214Q483 277 500 286L485 287C461 284 433 198 399 201Q320 208 241 201C207 198 179 284 155 287Z"/><rect class="seam" x="308" y="175" width="24" height="6" rx="3"/>',
    touch:'M248 43 Q320 37 392 43 L383 98 Q380 113 364 113 H276 Q260 113 257 98Z'
  },
  dualshock:{
    title:'DualShock 4', labels:sony,
    left:[258,158], right:[382,158], cross:[201,105], face:[439,105,28,28],
    menu:[242,68],
    outline:'M320 46 H265 Q247 40 223 40 L181 44 Q151 72 141 145 C133 183 122 236 139 260 C154 285 188 280 201 254 L228 193 Q231 184 238 186 Q257 203 285 188 H355 Q383 203 402 186 Q409 184 412 193 L439 254 C452 280 486 285 501 260 C518 236 507 183 499 145 Q489 72 459 44 L417 40 Q393 40 375 46Z',
    detail:'<circle class="inset" cx="201" cy="105" r="46"/><circle class="inset" cx="439" cy="105" r="46"/><path class="seam" d="M134 248Q166 261 209 236M506 248Q474 261 431 236"/>',
    touch:'M256 47 Q256 44 262 44 H378 Q384 44 384 47 V105 Q384 117 372 117 H268 Q256 117 256 105Z'
  },
  switch:{
    title:'Switch Pro',
    labels:{...standard, select:'−', start:'+', A:'B', B:'A', west:'Y', north:'X', L:'L', R:'R', LT:'ZL', RT:'ZR', 'extra-17':'Capture'},
    left:[222,105], right:[367,155], cross:[265,155], face:[414,105,28,25],
    menu:[276,76],
    outline:'M320 37 C234 37 186 35 171 72 Q156 121 144 218 C135 282 179 297 199 269 C216 247 222 207 241 207 H399 C418 207 424 247 441 269 C461 297 505 282 496 218 Q484 121 469 72 C454 35 406 37 320 37Z',
    detail:'<path class="inset" d="M163 107Q213 188 234 208C221 218 215 247 198 269C179 297 136 281 144 218Z M477 107Q427 188 406 208C419 218 425 247 442 269C461 297 504 281 496 218Z"/>'
  }
};

// These variants share the base shell but have additional rear controls.
// The rear labels are in viewer order, with the right grip on the left.
layouts.elite = {
  ...layouts.one, title:'Xbox Elite Series 2', rear:['P1','P2','P3','P4'],
  detail:layouts.one.detail + '<path class="seam" d="M309 119H331M313 127H327M317 135H323"/>'
};
layouts.edge = {
  ...layouts.dualsense, title:'DualSense Edge', rear:['RB','LB'],
  detail:layouts.dualsense.detail + '<path class="seam" d="M245 187Q258 214 271 187ZM369 187Q382 214 395 187Z"/>'
};
layouts.switch2 = {
  ...layouts.switch, title:'Switch 2 Pro', rear:['GR','GL'],
  detail:'<circle class="well" cx="338" cy="128" r="10"/><text x="338" y="134" font-size="21">C</text>'
};

// Browsers may provide a product name, vendor/product numbers or just XInput.
// A diagram override never changes the gamepad slot or emulator bindings.
export function detectLayout(pad) {
  const id = pad?.id || '';
  if (/dualsense.*edge|0?54c.*0?df2/i.test(id)) return 'edge';
  if (/x-?box.*elite.*2|0?45e.*0?b(00|05|22)/i.test(id)) return 'elite';
  if (/switch ?2.*pro|0?57e.*2069/i.test(id)) return 'switch2';
  if (/dualsense|ps5|0?54c.*0?ce6/i.test(id)) return 'dualsense';
  if (/dualshock\s*4|playstation 4|ps4|0?54c.*0?(5c4|9cc|ba0)/i.test(id)) return 'dualshock';
  if (/switch pro|pro controller.*057e|0?57e.*0?2009/i.test(id)) return 'switch';
  if (/x-?box.*360|0?45e.*(028e|028f|0291|0719)/i.test(id)) return 'xbox360';
  if (/x-?box.*series|0?45e.*0?b(12|13|4e|4f)/i.test(id)) return 'series';
  if (/x-?box|0?45e.*(02d1|02dd|02ea|02fd)/i.test(id)) return 'one';
  return 'generic';
}

// All SVG fragments and labels below are local. Device names stay in textContent.
function button(input, x, y, shape, legend = '', type = 'bound') {
  return `<g transform="translate(${x} ${y})" class="${type}" data-input="${input}">${shape}${legend}</g>`;
}

function dpad({cross:[x,y],touch}, model) {
  const disc = model === 'series' || model === 'elite' || model === 'xbox360';
  const base = disc ? '<circle r="30" class="dish"/>' : '';
  const arm = touch ? 'M-10 -26Q0 -30 10 -26L9 -13L2 -5Q0 -3 -2 -5L-9 -13Z'
    : 'M-9 -9V-23Q-9 -26 -6 -26H6Q9 -26 9 -23V-9L0 0Z';
  const directions = ['up','right','down','left'].map((key,i) =>
    `<g class="bound" data-input="${key}" transform="rotate(${i*90})">
      <path d="${arm}"/><path class="mark" d="M0 -23L-5 -17H5Z"/></g>`
  ).join('');
  return `<g class="map-dpad" transform="translate(${x} ${y})">${base}${touch ? '' : '<rect class="bound" x="-9" y="-9" width="18" height="18"/>'}${directions}</g>`;
}

function sticks({left:[x,y],right:[u,v]}) {
  return `<circle class="well" cx="${x}" cy="${y}" r="27"/>
    <circle class="well" cx="${u}" cy="${v}" r="27"/>
    <use class="bound left-stick" data-input="stick-up stick-down stick-left stick-right LS" href="#map-stick" x="${x}" y="${y}"/>
    <use class="right-stick" data-input="right-stick-up right-stick-down right-stick-left right-stick-right RS" href="#map-stick" x="${u}" y="${v}"/>`;
}

const symbols = {
  A:'M-5 -5L5 5M-5 5L5 -5', B:'M0 -7A7 7 0 1 0 0 7A7 7 0 1 0 0 -7',
  west:'M-6 -6H6V6H-6Z', north:'M0 -7L8 6H-8Z'
};
function faceButtons({face:[x,y,dx,dy],touch,labels}) {
  return [['north',x,y-dy],['west',x-dx,y],['B',x+dx,y],['A',x,y+dy]].map(([key,u,v]) => {
    const legend = touch ? `<path class="symbol" d="${symbols[key]}"/>`
      : `<text class="letter" y="7" data-pad="${key}">${labels[key]}</text>`;
    return button(key,u,v,'<circle r="15"/>',legend,key === 'west' ? 'spare' : 'bound');
  }).join('');
}

function centerButtons({menu:[x,y],touch,labels}, model) {
  const home = (x,y,r) => button('home',x,y,`<circle r="${r}"/>`,
    '<path class="symbol" d="M0 -6V-1M-4 -4A6 6 0 1 0 4 -4"/>','spare');
  const pair = (shape,a,b) => button('select',x,y,shape,a) + button('start',640-x,y,shape,b);
  if (touch) {
    const speaker = [0,1,2].map(n => `<path d="M${304+n*4} ${124+n*6}h${32-n*8}"/>`).join('');
    return button('extra-17',0,0,`<path d="${touch}"/>`,'','spare touchpad') +
      pair('<rect x="-7" y="-12" width="14" height="24" rx="7"/>',
        '<path class="symbol" d="M0 -5V5"/>','<path class="symbol" d="M-3 -4H3M-3 0H3M-3 4H3"/>') +
      `<g class="speaker-dots">${speaker}</g>` + home(320,model === 'dualshock' ? 160 : 155,11);
  }
  if (model === 'switch' || model === 'switch2') {
    return pair('<circle r="11"/>','<path class="symbol" d="M-5 0H5"/>','<path class="symbol" d="M-5 0H5M0 -5V5"/>') +
      home(345,104,11) + button('extra-17',295,104,'<rect x="-9" y="-9" width="18" height="18" rx="2"/>','<circle class="symbol" r="5"/>','spare');
  }
  if (model === 'xbox360') {
    return pair('<ellipse rx="14" ry="10"/>','<path class="mark" d="M-5 0L3 -5V5Z"/>','<path class="mark" d="M5 0L-3 -5V5Z"/>') + home(320,93,19);
  }
  if (model === 'generic') {
    return pair('<rect x="-25" y="-12" width="50" height="24" rx="12"/>',
      `<text y="6">${labels.select}</text>`,`<text y="6">${labels.start}</text>`) + home(320,132,11);
  }
  const share = model === 'series' ? button('extra-17 extra-15',320,121,
    '<rect x="-13" y="-8" width="26" height="16" rx="8"/>','<path class="symbol" d="M-6 0V4H6V0M0 1V-5M-3 -2L0 -5L3 -2"/>','spare') : '';
  return home(320,63,14) + share + pair('<circle r="11"/>',
    '<path class="symbol" d="M-5 1V-5H2M-2 -2H5V5H-2Z"/>',
    '<path class="symbol" d="M-5 -4H5M-5 0H5M-5 4H5"/>');
}

function callouts({menu:[mx,my], left, cross, face:[x,y,dx,dy]}) {
  function label(input,name,cx,cy,width,path) {
    return `<g data-input="${input}"><path d="${path}"/><rect x="${cx-width/2}" y="${cy-13}" width="${width}" height="26"/><text x="${cx}" y="${cy+7}">${name}</text></g>`;
  }
  const sx = Math.max(260,Math.min(mx,278));
  const [[u,v],[p,q]] = left[1] < cross[1] ? [left,cross] : [cross,left];
  const mid = (v+q)/2;
  return label('select','SELECT',sx,14,74,`M${sx} 28V33L${mx} 46V${my}`) +
    label('start','START',640-sx,14,68,`M${640-sx} 28V33L${640-mx} 46V${my}`) +
    label('up down left right stick-up stick-down stick-left stick-right','D-PAD',47,mid,68,
      `M${u-22} ${v}H111V${q}H${p-22}M111 ${mid}H88`) +
    label('north','MENU',578,y-dy-25,60,`M${x} ${y-dy}V${y-dy-25}H544`) +
    label('B','B',578,y,24,`M${x+dx} ${y}H560`) +
    label('A','A',578,y+dy,24,`M${x} ${y+dy}H560`);
}

export function drawController(root, model) {
  const layout = layouts[model];
  const svg = root.querySelector('.face-view svg');
  svg.dataset.layout = model;
  svg.querySelector('.pad-drawing').innerHTML = `
    <path class="pad-body" d="${layout.outline}"/>
    <path fill="url(#pad-surface)" d="${layout.outline}"/>
    ${layout.detail || ''}
    <g class="callouts">${callouts(layout)}</g>
    <g class="pad-shell">
      ${centerButtons(layout,model)}${sticks(layout)}${dpad(layout,model)}${faceButtons(layout)}
    </g>`;
  root.querySelector('.top-view svg').innerHTML = topView(layout,model);
  root.querySelector('.back-view svg').innerHTML = backView(layout,model);
  const note = root.querySelector('.rear-note');
  note.hidden = !layout.rear;
  note.textContent = layout.rear ? 'If a rear button repeats another button, that button lights up.' : '';
  for (const label of root.closest('dialog').querySelectorAll('.bindings [data-pad], #pad-hint [data-pad]')) {
    label.textContent = layout.labels[label.dataset.pad];
  }
  const names = {...layout.labels};
  if (model === 'switch' || model === 'switch2') {
    names.select = 'Minus';
    names.start = 'Plus';
  }
  for (const direction of ['up','down','left','right']) {
    names[direction] = 'D-pad ' + direction;
    names['stick-' + direction] = 'Left stick ' + direction;
    names['right-stick-' + direction] = 'Right stick ' + direction;
  }
  return names;
}

// Looking along the top edge with the faceplate below, so L stays on the left.
// Each profile describes one shoulder. Mirror its contours, keeping text upright.
const profiles = {
  xbox:{
    body:'M56 100Q55 57 86 43L160 52Q230 67 300 52L374 43Q405 57 404 100Q402 144 370 154Q230 168 90 154Q58 144 56 100Z',
    trigger:'M-38 67Q-36 15 -18 13Q14 7 22 32L35 68Q-2 62 -38 67Z',
    bumper:'M-45 91Q-43 73 -29 73L48 77L52 119Q-21 133 -38 116Q-47 108 -45 91Z',
    x:106
  },
  sony:{
    body:'M49 85Q50 55 74 40L150 49Q230 57 310 49L386 40Q410 55 411 85L407 124Q400 152 372 153H88Q60 152 53 124Z',
    trigger:'M-40 76Q-41 11 -9 9Q32 6 36 42L38 75Q-1 67 -40 76Z',
    bumper:'M-41 84Q0 68 41 84L37 122Q0 134 -37 122Z',
    x:102
  },
  nintendo:{
    body:'M54 103Q54 59 91 47L169 49H291L369 47Q406 59 406 103Q407 143 363 148Q230 158 97 148Q53 143 54 103Z',
    trigger:'M-41 66Q-42 12 -23 12Q5 13 31 31L40 68Z',
    bumper:'M-50 86Q-49 72 -33 75L45 80Q55 92 59 119Q-40 139 -50 111Z',
    x:115
  },
  xbox360:{
    body:'M55 92Q61 56 91 48L149 54L171 45H289L311 54L369 48Q399 56 405 92Q408 146 367 153Q230 142 93 153Q52 146 55 92Z',
    trigger:'M-31 67L-26 24Q-24 10 -7 10Q19 9 25 31L31 67Z',
    bumper:'M-39 86Q-39 74 -24 74H25Q39 74 39 86L36 113Q34 126 21 126H-21Q-34 126 -36 113Z',
    x:109
  }
};

function topView(layout,model) {
  const nintendo = model === 'switch' || model === 'switch2';
  const family = layout.touch ? 'sony' : nintendo ? 'nintendo' : model === 'xbox360' ? 'xbox360' : 'xbox';
  const {body,trigger,bumper,x} = profiles[family];
  const shoulders = ['L','R'].map((side,i) => {
    const center = i ? 460-x : x;
    const shape = path => `<path d="${path}" transform="scale(${i ? -1 : 1} 1)"/>`;
    const name = (key,y) => `<text y="${y}" data-pad="${key}">${layout.labels[key]}</text>`;
    return button(side+'T',center,0,shape(trigger),name(side+'T',54),'spare') +
      button(side,center,0,shape(bumper),name(side,110),'bumper');
  }).join('');
  const details = family === 'xbox360'
    ? '<rect class="well" x="202" y="81" width="56" height="31" rx="6"/><path class="seam" d="M213 91H247M214 101H246"/>'
    : '<rect class="well" x="208" y="86" width="44" height="18" rx="9"/><path class="seam" d="M219 95H241"/>';
  const strip = model === 'dualshock' ? '<path class="well" d="M167 118H293L285 145H175Z"/>'
    : layout.touch ? '<path class="seam" d="M169 148L178 114H282L291 148"/>'
    : '<circle class="well" cx="184" cy="94" r="8"/>';
  const thumbsticks = [layout.left,layout.right].map(([cx]) =>
    `<path class="well" transform="translate(${cx-90} 148)" d="M-12 0H12V18H19A8 8 0 0 1 19 34H-19A8 8 0 0 1 -19 18H-12Z"/>`
  ).join('');
  const lip = layout.touch ? 'M63 134Q117 154 168 139M292 139Q343 154 397 134'
    : 'M73 135Q230 151 387 135';
  return `${thumbsticks}<path class="pad-body" d="${body}"/><path fill="url(#pad-surface)" d="${body}"/>
    <path class="seam" d="${lip}"/>${details}${strip}
    <g class="callouts map-advance">
      <g data-input="L"><path d="M45 101H88"/><rect x="4" y="82" width="34" height="38"/><text x="21" y="111">L</text></g>
      <g data-input="R"><path d="M415 101H372"/><rect x="422" y="82" width="34" height="38"/><text x="439" y="111">R</text></g>
    </g>
    <g class="pad-shell">${shoulders}</g>`;
}

function rearButtons(model, names) {
  const stops = '<path stroke="var(--edge)" d="M242 93V113M398 93V113" stroke-width="9"/><circle cx="242" cy="98" r="5"/><circle cx="398" cy="98" r="5"/>';
  if (model === 'elite') {
    return stops + '<path class="seam" d="M297 108H343M309 116H331"/>' +
      names.map((name,i) => {
        const path = i%2 ? 'M27 -14H-9Q-25 -14 -34 22Q-42 48 -25 44L-7 12H27Z'
          : 'M28 -13H-21Q-37 -13 -37 0T-21 13H28Z';
        return button(name,i<2 ? 246 : 394,i%2 ? 169 : 136,
          `<path d="${path}" transform="scale(${i<2 ? 1 : -1} 1)"/>`,`<text y="7">${name}</text>`,'spare');
      }).join('');
  }
  if (model === 'edge') {
    return stops + names.map((name,i) =>
      button(name,i ? 399 : 241,151,
        `<path transform="scale(${i ? -1 : 1} 1)" d="M25 -18Q19 -28 9 -21L-23 0Q-39 10 -22 22L2 17Q18 7 25 -18Z"/>`,
        `<text y="7">${name}</text>`,'spare')
    ).join('');
  }
  if (model === 'switch2') {
    return names.map((name,i) =>
      button(name,i ? 415 : 225,151,
        `<path transform="scale(${i ? -1 : 1} 1)" d="M-23 -7L-14 -27Q-7 -33 8 -18Q30 8 12 29Q6 35 1 23L-19 6Q-25 2 -23 -7Z"/>`,
        `<text y="7">${name}</text>`,'spare')
    ).join('');
  }
  return '';
}

function backView({outline,touch,rear},model) {
  const nintendo = model === 'switch' || model === 'switch2';
  let details = '';
  if (touch) {
    details = '<path class="inset" d="M169 266Q198 120 236 114Q320 104 404 114Q442 120 471 266Q437 169 400 167H240Q203 169 169 266Z"/><circle cx="320" cy="133" r="3"/><path class="seam" d="M296 150H344M300 156H340"/>';
    if (model === 'dualshock') details += '<path class="well" d="M269 46H371L364 70H276Z"/>';
  } else if (nintendo) {
    details = '<path class="seam" d="M270 96H370M292 104H348M297 189H343"/>';
    if (model === 'switch') details += layouts.switch.detail;
  } else {
    details = '<path class="seam" d="M198 50Q190 85 230 111V224M442 50Q450 85 410 111V224"/>';
    if (model === 'xbox360') details += '<rect class="well" x="260" y="48" width="120" height="135" rx="17"/><rect class="pad-body" x="298" y="50" width="44" height="21" rx="6"/>';
    else if (model !== 'elite') details += '<rect class="seam" x="238" y="70" width="164" height="105" rx="13"/><path class="seam" d="M300 84H340M306 91H334M311 98H329"/>';
  }
  const caps = [0,1].map(i =>
    `<path class="well" transform="translate(${i ? 431 : 209} 0) scale(${i ? -1 : 1} 1)" d="${touch ? 'M-30 55Q-29 26 -18 24Q3 16 28 29Q39 49 17 58Q-11 65 -30 55Z' : 'M-31 61Q-25 23 -6 21Q10 19 24 45Z'}"/>`
  ).join('');
  const body = `<path class="pad-body" d="${outline}"/><path fill="url(#pad-surface)" d="${outline}"/>`;
  return `${touch ? body + caps : caps + body}${details}<g class="pad-shell">${rearButtons(model,rear)}</g>`;
}
