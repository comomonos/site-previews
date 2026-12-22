// Monochrome cartridges keep the same four shades in mGBA. Map those to
// the reflective LCD or a Color compatibility palette at display time.
const mono = [[29,45,34],[73,94,55],[142,161,78],[193,207,111]];
const color = [[14,18,31],[34,94,178],[142,223,86],[251,249,230]];

const vertex = `
attribute vec2 point;
varying vec2 uv;
void main() {
  gl_Position = vec4(point, 0., 1.);
  uv = vec2(.5 + .5*point.x, .5 - .5*point.y);
}`;

const fragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D frame;
uniform vec2 resolution;
uniform vec2 nativeSize;
uniform bool lcd;
uniform bool tint;
uniform bool monochrome;
uniform vec3 ink[4];
void main() {
  vec3 c = texture2D(frame,uv).rgb;
  if (monochrome) {
    float light = dot(c,vec3(.25,.625,.125));
    c = light < 1./6. ? ink[0] : light < .5 ? ink[1] : light < 5./6. ? ink[2] : ink[3];
  }
  // The Classic and compatibility palettes also apply to the unfiltered picture.
  if (!lcd) {
    gl_FragColor = vec4(c,1.);
    return;
  }
  vec2 pixel = fract(uv * nativeSize);
  // Cover a quarter of each cell, including fractional output scales.
  vec2 span = nativeSize / resolution;
  vec2 high = pixel + .5 * span;
  vec2 gap = clamp((high - .75) / span, 0., 1.)
           - max((high - 1.) / span, 0.) + max((.5 * span - pixel) / span, 0.);
  // Fade individual cell edges at low density to suppress beat patterns.
  float density = smoothstep(1.7, 3.9, resolution.x / nativeSize.x);
  float grid = mix(.36, max(gap.x,gap.y), .30 + .70 * density);
  if (tint) {
    // Slight separation of the liquid crystal and reflective backing.
    vec3 back = texture2D(frame,uv-vec2(.24,.25)/nativeSize).rgb;
    c *= .90 + .10 * back.r;
    c = mix(c,vec3(.39,.46,.23),.29 * grid);
  } else {
    vec3 sub = vec3(1.) - .055 * step(.333,abs(pixel.x-vec3(.166,.5,.833)));
    c *= sub * (1. - .18 * grid);
  }
  vec2 d = uv - .5;
  c *= 1.04 - .15 * dot(d,d) - .055 * uv.y;
  gl_FragColor = vec4(c,1.);
}`;

function shaders(gl, width, height) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const position = gl.getAttribLocation(program,'point');
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1, 3,-1, -1,3]),gl.STATIC_DRAW);
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  gl.enableVertexAttribArray(position);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for (const p of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER]) gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
  for (const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  const uniform = key => gl.getUniformLocation(program,key);
  gl.uniform2f(uniform('nativeSize'),width,height);
  const tint = uniform('tint'), monochrome = uniform('monochrome'), colors = uniform('ink[0]');
  const resolution = uniform('resolution'), lcd = uniform('lcd');
  return {
    configure(palette, filtered) {
      gl.viewport(0,0,gl.canvas.width,gl.canvas.height);
      gl.uniform2f(resolution,gl.canvas.width,gl.canvas.height);
      gl.uniform1i(lcd,filtered);
      gl.uniform1i(tint,palette === mono);
      gl.uniform1i(monochrome,!!palette);
      if (palette) gl.uniform3fv(colors,palette.flat().map(x=>x/255));
    },
    render(frame) {
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,frame);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
  };
}

function paintPixels(image, frame, ink) {
  image.data.set(frame);
  if (!ink) return;
  for (let i=0;i<frame.length;i+=4) {
    const light = (2 * frame[i] + 5 * frame[i+1] + frame[i+2]) / 8;
    const color = ink[Math.round(light/85)];
    image.data[i]=color[0]; image.data[i+1]=color[1]; image.data[i+2]=color[2];
  }
}

// For browsers without WebGL, retain native pixels and approximate the
// display mask with a repeating four-pixel tile above the framebuffer.
function software(canvas, display, width, height) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width,height);
  const mask = document.createElement('canvas');
  mask.width = width * 4;
  mask.height = height * 4;
  display.append(mask);
  let ink;
  return {
    configure(palette, filtered) {
      ink = palette;
      mask.hidden = !filtered;
      if (!filtered) return;
      const overlay = mask.getContext('2d');
      overlay.clearRect(0,0,mask.width,mask.height);
      overlay.fillStyle = palette === mono ? '#62753948' : '#07060f2d';
      for (let y=3;y<mask.height;y+=4) overlay.fillRect(0,y,mask.width,1);
      for (let x=3;x<mask.width;x+=4) overlay.fillRect(x,0,1,mask.height);
    },
    render(frame) {
      paintPixels(image,frame,ink);
      ctx.putImageData(image,0,0);
    }
  };
}

export function screen(display, type, signal) {
  const [width,height] = type === 'advance' ? [240,160] : [160,144];
  function surface() {
    const canvas = document.createElement('canvas');
    canvas.width = width * 4;
    canvas.height = height * 4;
    display.replaceChildren(canvas);
    return canvas;
  }
  let frame, renderer, filtered = false;
  let device = type, colorPalette = color, nativeColor = false;
  const canvas = surface();
  const gl = canvas.getContext('webgl', {alpha:false, antialias:false, preserveDrawingBuffer:true});
  if (gl) {
    try { renderer = shaders(gl,width,height); } catch { /* use the software renderer */ }
    canvas.addEventListener('webglcontextlost', useFallback, {signal});
  }
  function useFallback() {
    renderer = software(surface(),display,width,height);
    refresh();
  }
  function palette() {
    if (type !== 'classic') return null;
    return device === 'classic' ? mono : nativeColor ? null : colorPalette;
  }
  function refresh() {
    display.classList.toggle('unfiltered',!filtered);
    renderer.configure(palette(),filtered);
    if (frame) renderer.render(frame);
  }
  if (!renderer) useFallback();
  signal.addEventListener('abort', () => {
    display.replaceChildren();
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }, {once:true});
  return {
    preview(pixels) {
      const thumbnail = document.createElement('canvas');
      thumbnail.width = width;
      thumbnail.height = height;
      const ctx = thumbnail.getContext('2d');
      const image = ctx.createImageData(width,height);
      paintPixels(image,pixels,palette());
      ctx.putImageData(image,0,0);
      return thumbnail.toDataURL();
    },
    resize({pixelWidth,pixelHeight}, enabled) {
      // Sample the grid at the same physical resolution used for scaling.
      if (display.firstElementChild === canvas) {
        const w = Math.max(width,pixelWidth);
        const h = Math.max(height,pixelHeight);
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
      }
      filtered = enabled;
      refresh();
    },
    setNativeColor(enabled) {
      nativeColor = enabled;
      if (type === 'classic') refresh();
    },
    setColorPalette(shades) {
      colorPalette = shades;
      // The guide may arrive after the player has already switched to Color.
      if (type === 'classic' && device === 'color') refresh();
    },
    setDevice(next) {
      if (type !== 'classic') return;
      device = next;
      refresh();
    },
    draw(pixels) {
      frame = pixels;
      renderer.render(frame);
    }
  };
}
