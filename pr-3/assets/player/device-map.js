// The front views use the housing units from handheld.css and advance.css.
// The selected shell and orientation can change without loading another ROM.
const names = {classic:'Game Boy Classic', color:'Game Boy Color', advance:'Game Boy Advance'};

function cross(x,y,size) {
  const arms = ['up','right','down','left'].map((key,i) =>
    `<g data-action="${key}" transform="rotate(${i*90})">
      <path d="M-5-4V-14Q-5-15-4-15H4Q5-15 5-14V-4L0 0Z"/>
      <path class="mark" d="M0-13L-3-9H3Z"/>
    </g>`).join('');
  return `<g transform="translate(${x} ${y}) scale(${size/30})">
    <rect x="-5" y="-5" width="10" height="10"/>${arms}<circle class="pivot" r="2.8"/>
  </g>`;
}

function button(key,x,y,r) {
  return `<g data-action="${key}" transform="translate(${x} ${y})">
    <circle r="${r}"/><text font-size="${1.7*r}" y="${r*.5}">${key}</text>
  </g>`;
}

function menu(key,x,y,angle = 0,layout = 'pill') {
  const pill = layout === 'pill';
  const shape = pill ? '<rect x="-6.6" y="-2.6" width="13.2" height="5.2" rx="2.6"/>' : '<circle r="5"/>';
  const label = layout === 'wide' ? 'x="-17" y="2.5"' : pill ? 'y="9"' : 'y="12"';
  return `<g data-action="${key}" transform="translate(${x} ${y}) rotate(${angle})">
    ${shape}<text class="legend" font-size="${pill ? 6 : 8}" ${label}>${key.toUpperCase()}</text>
  </g>`;
}

function screen(x,y,w,h) {
  return `<g transform="translate(${x} ${y})">
    <rect class="glass" width="${w}" height="${h}"/>
    <path class="glint" d="M0 0H${w*.65}L0 ${h*.8}Z"/>
    <g transform="translate(${w/2} ${h/2}) scale(${w/100})"><text class="device-output" y=".3em"></text></g>
  </g>`;
}

function speaker(color,x,y,scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${color
      ? '<path class="holes" d="M-8-9H9M-10-6H11M-8-3H9M-10 0H11M-8 3H9M-10 6H11M-8 9H9"/>'
      : '<path class="slots" transform="rotate(-26)" d="M-12-7V7M-7-7V7M-2-7V7M3-7V7M8-7V7M13-7V7"/>'}
  </g>`;
}

function portrait(color) {
  const shell = color
    ? `<path class="case" d="M5 0H95Q100 0 100 5V161C100 174 0 174 0 161V5Q0 0 5 0Z"/>
       <path class="lens" d="M9 9H91Q94 9 94 12V81C94 88 6 88 6 81V12Q6 9 9 9Z"/>
       <circle class="led" cx="12" cy="33" r="1.7"/>${screen(21,17,58,52)}
       <rect class="seam" x="38" y="93" width="24" height="5" rx="2.5"/>`
    : `<path class="case" d="M5 0H95Q100 0 100 5V147Q100 171 76 171H4Q0 171 0 167V5Q0 0 5 0Z"/>
       <path class="seam" d="M0 10H100M7 0V10M93 0V10"/>
       <path class="lens" d="M10 15H90Q93 15 93 18V66Q93 81 78 81H10Q7 81 7 78V18Q7 15 10 15Z"/>
       <path class="etch" d="M11 19H34M11 21H34M77 19H89M77 21H89"/>
       <circle class="led" cx="15" cy="40" r="1.7"/>${screen(22.5,23,55,49.5)}
       <rect class="recess" x="60" y="105" width="38" height="19" rx="9.5" transform="rotate(-26 79 114.5)"/>`;
  return shell + cross(21,115,28) + speaker(color,79,151) + (color
    ? button('B',68,118,7.3) + button('A',85.5,111,7.3) + menu('select',42,142) + menu('start',58,142)
    : button('B',71,119,7.3) + button('A',87,111,7.3) + menu('select',36,143,-26) + menu('start',54,143,-26));
}

function landscape(color) {
  const shell = color
    ? `<path class="case" d="M10 0H188Q198 0 198 10V96Q198 112 174 112H24Q0 112 0 96V10Q0 0 10 0Z"/>
       <path class="lens" d="M40 3H158Q162 3 162 7V103C162 111 36 111 36 103V7Q36 3 40 3Z"/>
       ${menu('select',172,90)}${menu('start',188,90)}${speaker(true,18,87,.9)}`
    : `<path class="case" d="M6 0H192Q198 0 198 6V102Q198 118 182 118H6Q0 118 0 112V6Q0 0 6 0Z"/>
       <path class="seam" d="M0 8H198M7 0V8M191 0V8"/>
       <path class="lens" d="M40 11H158Q162 11 162 15V101Q162 115 148 115H40Q36 115 36 111V15Q36 11 40 11Z"/>
       ${menu('select',10,94,-14)}${menu('start',26,94,-14)}${speaker(false,180,92,.8)}`;
  return shell + '<circle class="led" cx="42" cy="41" r="1.8"/>' + screen(49,color ? 8 : 18,100,90)
    + cross(18,color ? 50 : 53,29) + button('B',173,color ? 57 : 60,8) + button('A',187,color ? 39 : 42,8);
}

function wide() {
  return `<path class="recess" d="M6 24Q6 8 16 6L41 3Q48 2 50 10H174Q176 2 183 3L208 6Q218 8 218 24Z"/>
    <path class="case" d="M64 0H160C174 0 176 8.5 207 12Q217 13 218.5 23C221 40 222.6 65 222 83C221.6 96 216 101 202 104.5C175 111.2 168 120 112 120S49 111.2 22 104.5C8 101 2.4 96 2 83C1.4 65 3 40 5.5 23Q7 13 17 12C48 8.5 50 0 64 0Z"/>
    <path class="lens" d="M51 20C51 7 173 7 173 20V91C173 109 51 109 51 91Z"/>
    ${screen(62,20,100,66.7)}
    <circle class="led" cx="182" cy="22" r="2.5"/>
    <path class="slots" transform="rotate(-13 196 85)" d="M184 75H208M184 80H208M184 85H208M184 90H208M184 95H208"/>
    ${cross(26,49,33)}${button('B',187,54,9.5)}${button('A',208,46,9.5)}
    ${menu('start',41,81,12,'wide')}${menu('select',41,96,12,'wide')}`;
}

function fold() {
  return `<rect class="case" width="100" height="83" rx="6"/>
    <rect class="case" y="84" width="100" height="80" rx="6"/>
    <rect class="lens" x="4" y="4" width="92" height="71" rx="3"/>
    ${screen(9,10,82,54.7)}
    <rect class="recess" x="2" y="80" width="96" height="8" rx="4"/>
    <path class="seam" d="M30 80V88M70 80V88"/>
    <circle class="led" cx="86" cy="93" r="2"/>
    <circle class="recess" cx="22" cy="113" r="19"/>
    <rect class="recess" x="54" y="101" width="44" height="23" rx="11" transform="rotate(-20 76 112)"/>
    <path class="holes" d="M44 124H57M44 128H57M44 132H57M44 136H57"/>
    ${cross(22,113,31)}${button('B',66,116,8.5)}${button('A',86,109,8.5)}
    ${menu('select',36,146,0,'fold')}${menu('start',64,146,0,'fold')}`;
}

// Keep left and right in playing order, looking down at the shoulder buttons.
function top(folded) {
  const shell = folded
    ? `<rect class="case" y="2" width="224" height="40" rx="8"/>
       <path class="seam" d="M0 11H224M0 31H224M62 2V42M162 2V42"/>
       <rect class="lens" x="83" y="16" width="22" height="10" rx="2"/>
       <rect class="lens" x="119" y="16" width="22" height="10" rx="2"/>`
    : `<path class="case" d="M2 28Q2 20 10 16Q38 0 64 0H160Q186 0 214 16Q222 20 222 28Q222 35 216 40H8Q2 35 2 28Z"/>
       <path class="seam" d="M9 16H215M4 35H220M6 20H218"/>
       <rect class="lens" x="68" y="4" width="88" height="12" rx="1"/>
       <path class="glass" d="M117 25H133V32H129L127 35H123L121 32H117Z"/>
       <path class="seam" d="M67 23H76V32H67ZM148 23H157V32H148Z"/>`;
  const shape = folded ? 'M5 10H51Q56 10 56 15V33H9Q5 33 5 29Z'
    : 'M11 20H18C25 20 26 15 34 15Q40 15 49 21Q56 26 50 34H11Q6 28 11 20Z';
  return shell + `<g data-action="L"><path d="${shape}"/><text x="31" y="${folded ? 28 : 31}">L</text></g>
    <g data-action="R"><path transform="translate(224) scale(-1 1)" d="${shape}"/><text x="193" y="${folded ? 28 : 31}">R</text></g>`;
}

export function setupDeviceMap(root) {
  const player = root.closest('#player');
  const device = player.querySelector('.handheld');
  const views = root.querySelector('.device-views');
  const face = views.querySelector('.device-face');
  const shoulder = views.querySelector('.device-top svg');
  let variant, markers = [], output;
  function draw(model,layout) {
    const color = model === 'color';
    const folded = layout === 'fold';
    const horizontal = layout === 'landscape';
    views.querySelector('figcaption').textContent = names[model];
    views.classList.toggle('upright',folded || layout === 'portrait');
    if (model === 'advance') {
      face.setAttribute('viewBox',folded ? '-2 -2 104 168' : '-2 -2 228 124');
      face.innerHTML = folded ? fold() : wide();
      shoulder.innerHTML = top(folded);
    } else {
      face.setAttribute('viewBox',horizontal ? `-2 -2 202 ${color ? 116 : 122}` : '-2 -2 104 175');
      face.innerHTML = horizontal ? landscape(color) : portrait(color);
      shoulder.replaceChildren();
    }
    output = face.querySelector('.device-output');
    markers = views.querySelectorAll('[data-action]');
  }
  return actions => {
    const model = player.dataset.device, layout = device.dataset.layout;
    if (!root.hidden && variant !== model + layout) {
      variant = model + layout;
      draw(model,layout);
    }
    if (!output) return;
    const pressed = [];
    for (const node of markers) {
      const key = node.dataset.action;
      const lit = actions.has(key);
      node.classList.toggle('lit',lit);
      if (lit) pressed.push(key.toUpperCase());
    }
    const label = pressed.join(' + ');
    output.setAttribute('font-size',Math.min(32,210 / label.length));
    output.textContent = label;
  };
}
