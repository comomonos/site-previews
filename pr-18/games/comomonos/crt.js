// The beam and SDL input both map a point on the glass to the same texel.
const vertex = `
attribute vec2 point;
varying vec2 uv;
void main() {
  gl_Position = vec4(point, 0., 1.);
  uv = vec2(.5 + .5 * point.x, .5 - .5 * point.y);
}`;

const cornerRadius = 6;
const fragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D frame;
uniform vec2 source, origin, bend;
uniform float scale, density;
uniform float lines, mask, glow, vignette;
const vec2 size = vec2(320., 200.);

vec3 samplePixel(vec2 p) {
  vec2 texel = clamp(p, vec2(0.), size - 1.) + .5;
  return texture2D(frame, (origin + scale * texel) / source).rgb;
}

void main() {
  // The face of the tube bulges at both axes. Bow the raster inwards at
  // the corners, keeping the full image and the centre of each edge.
  vec2 glass = uv * 2. - 1.;
  vec2 raster = glass * (1. + bend * glass.yx * glass.yx);
  vec2 pixel = (raster * .5 + .5) * size;
  // Round the corners in game pixels. Feather just the beam boundary,
  // independently of the scale of the monitor.
  const float radius = ${cornerRadius}.;
  vec2 q = abs(pixel - .5 * size) - .5 * size + radius;
  float edge = radius - length(max(q, 0.)) - min(max(q.x, q.y), 0.);
  float coverage = smoothstep(-.75, .75, edge * density);
  if (coverage == 0.) {
    gl_FragColor = vec4(0.);
    return;
  }
  vec2 p = floor(pixel);
  vec2 d = fract(pixel) - .5;
  vec3 c = samplePixel(p);

  // Phosphors light their neighbours, especially along a horizontal line.
  vec3 h = samplePixel(p + vec2(1.,0.)) + samplePixel(p - vec2(1.,0.));
  vec3 v = samplePixel(p + vec2(0.,1.)) + samplePixel(p - vec2(0.,1.));
  vec3 halo = .32 * h + .18 * v;
  c = mix(c, halo, .18 * glow) + .32 * glow * halo * halo;

  // Fade fine detail before the display runs out of pixels to resolve it.
  float beam = .5 - .5 * cos(6.283185 * d.y);
  float bright = dot(c, vec3(.299, .587, .114));
  c *= 1. + lines * smoothstep(1.5, 3.5, density) * (.33 - beam * (1. - .35 * bright));
  float stripe = mod(floor(gl_FragCoord.x), 3.);
  vec3 phosphor = 1. - step(.5, abs(stripe - vec3(0., 1., 2.)));
  c *= 1. + (phosphor - .3333) * mask * smoothstep(1.5, 3., density) * .75;

  float falloff = .5 * dot(glass, glass);
  c *= 1. - .85 * vignette * falloff * falloff;
  c *= .70 + .30 * smoothstep(0., 5., edge);
  gl_FragColor = vec4(c * coverage, coverage);
}`;

export function crt(output) {
  const gl = output.getContext('webgl', {alpha:true, antialias:false, depth:false});
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const position = gl.getAttribLocation(program,'point');
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1, 3,-1, -1,3]),gl.STATIC_DRAW);
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  gl.enableVertexAttribArray(position);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for (const p of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER]) gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
  for (const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  const uniform = key => gl.getUniformLocation(program,key);
  let bendX, bendY;
  return {
    tune(settings) {
      for (const key of ['lines','mask','glow','vignette']) gl.uniform1f(uniform(key),settings[key] / 100);
      const curve = settings.curve / 100;
      bendX = .065 * curve;
      bendY = .14 * curve;
      gl.uniform2f(uniform('bend'),bendX,bendY);
    },
    mapPointer(event, area) {
      const x = (event.clientX - area.cx) / area.rx;
      const y = (event.clientY - area.cy) / area.ry;
      const u = x * (1 + bendX * y * y);
      const v = y * (1 + bendY * x * x);
      if (event.type === 'pointerdown') {
        const dx = Math.max(0, (Math.abs(u) - 1) * 160 + cornerRadius);
        const dy = Math.max(0, (Math.abs(v) - 1) * 100 + cornerRadius);
        if (Math.hypot(dx,dy) > cornerRadius) {
          event.stopPropagation();
          return;
        }
      }
      if (!bendX) return;
      // Preserve the original pointer ID, capture, pressure and user gesture
      // for SDL audio and fullscreen. Only the canvas coordinates change.
      Object.defineProperties(event, {
        clientX: {value: area.cx + u * area.rx},
        clientY: {value: area.cy + v * area.ry}
      });
    },
    resize(source,scale,x,y) {
      gl.viewport(0,0,output.width,output.height);
      gl.uniform2f(uniform('source'),source.width,source.height);
      gl.uniform2f(uniform('origin'),x,y);
      gl.uniform1f(uniform('scale'),scale);
      gl.uniform1f(uniform('density'),output.height/200);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,source.width,source.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    },
    draw(source) {
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
  };
}
