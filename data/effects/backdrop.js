// A living background drawn on the GPU: <section data-df-backdrop="mesh|aurora|rays|dots|silk">.
// Colours come from --ground, --df-accent and --df-surface. Pauses off-screen; still under reduced motion.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const FIELDS = {
  mesh: `vec2 p = uv*1.8; for(int i=1;i<5;i++){float f=float(i); p += .42/f*vec2(sin(p.y*f+t*.23+f), cos(p.x*f*1.3-t*.19));}
    col = mix(ground, accent, smoothstep(.0,1.,.5+.5*sin(p.x*1.6))); col = mix(col, second, smoothstep(.35,1.,.5+.5*sin(p.y*1.9+1.))*.8);`,
  aurora: `col = ground; for(int i=0;i<4;i++){float f=float(i); float y = .5 + .22*sin(uv.x*(2.+f)+t*(.2+.05*f)+f*2.) + .08*sin(uv.x*7.-t*.3+f);
    float band = exp(-pow((uv.y-y)*(7.-f),2.)); col += mix(accent, second, f/3.) * band * (.35+.25*sin(uv.x*40.+t+f*9.)*.3);}`,
  rays: `vec2 d = uv - vec2(.82, 1.08); float a = atan(d.y, d.x); float r = length(d);
    float beam = pow(.5+.5*sin(a*22.+sin(a*7.+t*.4)*2.), 3.) * exp(-r*1.25) * smoothstep(-2.9,-2.2,a) ;
    col = ground + accent*beam*.9 + second*exp(-r*3.)*.6;
    float dust = step(.9975, hash(floor((uv+vec2(t*.004,t*.011))*260.))); col += dust*exp(-r*1.1)*.7;`,
  dots: `vec2 g = uv*res/min(res.x,res.y)*34.; vec2 cell = fract(g)-.5; float pull = exp(-distance(uv*res, mouse*res)/(min(res.x,res.y)*.18));
    float wave = .5+.5*sin(floor(g.x)*.35+floor(g.y)*.28-t*1.2); float dot_ = smoothstep(.04,.0, length(cell)-(.06+.07*wave+.3*pull));
    col = mix(ground, mix(second, accent, pull), dot_*(.35+.65*max(wave*.5,pull)));`,
  silk: `vec2 p = uv*vec2(2.4,1.6); float h = 0.; for(int i=1;i<6;i++){float f=float(i); p.x += .3/f*sin(f*p.y*1.7+t*.25); p.y += .25/f*cos(f*p.x*1.3-t*.2);} h = sin(p.x*3.+p.y*2.);
    col = mix(ground, surface, .5+.5*h); col += accent * pow(max(0.,sin(p.x*3.+p.y*2.+1.1)), 14.) * .8;`,
};
const rgb = (value) => {
  const c = document.createElement("canvas").getContext("2d");
  c.fillStyle = value;
  c.fillRect(0, 0, 1, 1);
  return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n / 255);
};

for (const host of document.querySelectorAll("[data-df-backdrop]")) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { antialias: false });
  if (!gl) continue;
  canvas.className = "df-backdrop";
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, "attribute vec2 p; void main(){gl_Position=vec4(p,0,1);}"));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `precision highp float; uniform vec2 res, mouse; uniform float t; uniform vec3 ground, accent, second, surface;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec2 uv = gl_FragCoord.xy/res; vec3 col; ${FIELDS[host.dataset.dfBackdrop] || FIELDS.mesh}
      col += hash(gl_FragCoord.xy + fract(t))*.045 - .022; gl_FragColor = vec4(col,1);}`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { canvas.remove(); continue; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name) => gl.getUniformLocation(program, name);
  const style = getComputedStyle(host);
  const read = (name, fallback) => rgb(style.getPropertyValue(name).trim() || fallback);
  gl.uniform3fv(at("ground"), read("--ground", "#0d0b10"));
  gl.uniform3fv(at("accent"), read("--df-accent", "#ff5a2b"));
  gl.uniform3fv(at("second"), read("--df-second", "#3d5bff"));
  gl.uniform3fv(at("surface"), read("--df-surface", "#1c1a22"));

  const mouse = [0.5, 0.5];
  let visible = true, frame = 0;
  const draw = (now = 0) => {
    frame = 0;
    const scale = Math.min(devicePixelRatio, 1.25);
    const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(at("res"), w, h);
    gl.uniform2f(at("mouse"), mouse[0], mouse[1]);
    // window.renderTime lets `designforge render` step this frame by frame into a video.
    gl.uniform1f(at("t"), window.renderTime ?? (reduced.matches ? 4 : now / 1000));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!reduced.matches && visible && !document.hidden) frame = requestAnimationFrame(draw);
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };
  host.addEventListener("pointermove", (e) => {
    const box = host.getBoundingClientRect();
    mouse[0] = (e.clientX - box.left) / box.width;
    mouse[1] = 1 - (e.clientY - box.top) / box.height;
  }, { passive: true });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(host);
  document.addEventListener("visibilitychange", wake);
  wake();
}
