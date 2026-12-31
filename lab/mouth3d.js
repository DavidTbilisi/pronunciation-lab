/* The 3D head. Its shape comes from mouth-model.js (made in Blender); the postures in tract.js move it.
   Model space: X forward, Y sideways, Z up, 0.1 is about 1 cm. Only the half with Y < 0 is stored; whole views draw it twice. */
(function (root) {
  'use strict';
  const mix = (a, b, u) => a + (b - a) * u, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const pow = (v, e) => Math.sign(v) * Math.abs(v) ** e, K = 0.00295;
  const lin = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  /* Side-view point -> [forward, up]. The throat leans back to follow the neck. */
  const L = q => { const s = Math.max(0, (q[1] - 240) / 230); return [1.6 - K * (q[0] + 85 * s ** 1.3 - 100), 6.605 - K * (q[1] - 247)]; };
  /* Even samples along a smooth curve through 2D points. */
  function sample(p, n) {
    const d = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      for (let k = 0; k < 10; k++) { const t = k / 10, t2 = t * t, t3 = t2 * t; d.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t3))); }
    }
    d.push(p[p.length - 1]);
    const S = [0]; for (let i = 1; i < d.length; i++) S.push(S[i - 1] + Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
    const out = []; let j = 0;
    for (let i = 0; i <= n; i++) { const s = S[S.length - 1] * i / n; while (j < S.length - 2 && S[j + 1] < s) j++; const u = (s - S[j]) / (S[j + 1] - S[j] || 1); out.push([mix(d[j][0], d[j + 1][0], u), mix(d[j][1], d[j + 1][1], u)]); }
    return out;
  }
  /* Half the width inside the tooth row at a given depth. */
  const arch = x => 0.285 * Math.sqrt(clamp(1 - (1 - clamp((1.482 - x) / 0.47, 0, 1)) ** 2.5, 0, 1));
  const PALATE = [[150, 213], [168, 212], [190, 192], [225, 173], [265, 164], [300, 166], [332, 178]];
  const VUP = [[322, 150], [370, 156], [412, 172], [417, 194], [400, 226]], VUB = [[326, 178], [345, 184], [364, 192], [386, 208], [398, 226]];
  const VDP = [[322, 150], [360, 170], [385, 208], [388, 246], [376, 264]], VDB = [[326, 178], [340, 188], [352, 208], [365, 238], [374, 264]];

  const NOISE = `float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
  const VS = `#version 300 es
    layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 r;layout(location=3) in vec2 a;uniform mat4 M,V;uniform float side;out vec3 N,W,R;out vec2 A;
    void main(){vec3 s=vec3(1.,side,1.);vec4 w=M*vec4(p*s,1.);W=w.xyz;N=mat3(M)*(n*s);R=r;A=a;gl_Position=V*w;}`;
  /* kind: 0 plain, 1 skin, 2 eye, 3 wet flesh, 4 cut tongue, 5 cut muscle. */
  const FS = `#version 300 es
    precision highp float;in vec3 N,W,R;in vec2 A;uniform vec3 c,c2,back;uniform float wet,sss,side,eye,dim,topZ,topX;uniform vec2 chin;uniform int kind;out vec4 o;${NOISE}
    void main(){
      if(R.z>topZ||(R.x>topX&&(dim>0.||R.z<6.73))||R.z<5.82)discard;
      vec3 v=normalize(vec3(0.,0.,eye)-W),n=normalize(N),k=c;float ao=mix(.38,1.,A.x),w=wet,rough=mix(14.,90.,wet);
      bool inner=(gl_FrontFacing==(side<0.));
      float deep=dim>0.?mix(.03,.9,smoothstep(1.30,1.68,R.x)):1.;if(inner&&kind<4){float g=noise(R*45.);o=vec4(pow(back*(.8+.35*g)*deep,vec3(.4545)),1.);return;}
      if(dot(n,v)<0.)n=normalize(n-v*dot(n,v)*1.02);
      if(kind==1){float m=smoothstep(.25,.7,A.y);k=mix(c*(.93+.14*noise(R*9.)),c2*(.88+.2*noise(vec3(R.x*30.,R.y*110.,R.z*20.))),m);
        k*=mix(vec3(1.),vec3(1.05,.9,.88),smoothstep(.55,1.,noise(R*3.+4.))*.6);w=mix(.18,.62,m);rough=mix(16.,46.,m);
        n=normalize(n+(vec3(noise(R*150.),noise(R*150.+7.),noise(R*150.+13.))-.5)*mix(.10,.05,m));}
      else if(kind==2){float d=A.y;k=mix(c,mix(vec3(.05,.022,.01),vec3(.17,.085,.035),smoothstep(.80,.93,d)*noise(vec3(R*60.))+.25),smoothstep(.70,.735,d));k=mix(k,vec3(.004),smoothstep(.93,.95,d));}
      else if(kind==3){k=mix(c,c2,A.y)*(.86+.28*noise(R*16.));n=normalize(n+(vec3(noise(R*60.),noise(R*60.+7.),noise(R*60.+13.))-.5)*.16);}
      else if(kind==4){float f=atan(R.z-chin.y,chin.x-R.x),g=noise(vec3(R.xz*11.,1.));k=c*(.86+.11*sin(f*85.+5.*g)+.2*noise(vec3(R.xz*60.,2.)));k=mix(c2,k,smoothstep(.012,.03,A.y));}
      else if(kind==5){float g=noise(vec3(R.xz*11.,1.));k=c*(.78+.14*sin((R.x*.6-R.z+.12*g)*190.)+.3*noise(vec3(R.xz*60.,2.)));}
      vec3 l=normalize(vec3(-.5,.75,.85)),f=normalize(vec3(.75,.15,.6)),b=normalize(vec3(-.6,.25,-.7));
      float d=dot(n,l),wrap=max((d+sss)/(1.+sss),0.),hard=max(d,0.);
      vec3 lit=mix(vec3(hard),vec3(wrap,mix(hard,wrap,.35),mix(hard,wrap,.25)),step(.001,sss))*vec3(1.,.96,.9)*1.75;
      lit+=max(dot(n,f),0.)*vec3(.34,.40,.44)+(.42+.2*n.y)*ao*vec3(.62,.72,.74)+pow(max(dot(n,b),0.),1.5)*vec3(.18,.32,.28);
      lit*=mix(1.,ao,.62);
      float fr=.04+.96*pow(1.-max(dot(n,v),0.),5.);
      float s=(pow(max(dot(n,normalize(l+v)),0.),rough*2.)*(.5+rough*.012)+pow(max(dot(n,normalize(f+v)),0.),rough)*.22)*w;
      vec3 q=k*lit*.70+(s*.55+fr*w*vec3(.28,.36,.34))*ao;
      q*=dim>.7?(kind==0?mix(.2,1.,smoothstep(1.15,1.50,R.x)):deep):1.;
      q=q/(1.+max(q-.55,0.)*.55);o=vec4(pow(q,vec3(.4545)),1.);}`;
  /* The cut face: painted once, with its outline kept as distances so that it stays sharp up close. */
  const CV = `#version 300 es
    layout(location=0) in vec3 p;layout(location=1) in vec2 t;uniform mat4 M,V;out vec2 T;out vec3 W;void main(){vec4 w=M*vec4(p,1.);W=w.xyz;T=t;gl_Position=V*w;}`;
  const CF = `#version 300 es
    precision highp float;in vec2 T;in vec3 W;uniform sampler2D art,edge;uniform vec2 pick;uniform vec3 face;uniform float eye;out vec4 o;
    float D(vec2 t){return dot(texture(edge,t).rg,pick)-.47;}
    void main(){float d=D(T),w=max(fwidth(d),.004);float a=clamp(d/w+.5,0.,1.);if(a<.02)discard;vec2 e=vec2(.0016,0.);vec2 g=vec2(D(T+e)-D(T-e),D(T+e.yx)-D(T-e.yx));
      vec3 k=pow(texture(art,T).rgb,vec3(2.2));float rim=1.-smoothstep(0.,.28,d);k*=1.02*(1.+rim*1.6*clamp(dot(g,vec2(-.5,-.8)),-.35,.5));
      vec3 v=normalize(vec3(0.,0.,eye)-W);k+=.05*pow(max(dot(normalize(face),normalize(normalize(vec3(-.5,.75,.85))+v)),0.),18.);
      o=vec4(pow(k,vec3(.4545)),a);}`;
  const PV = `#version 300 es
    layout(location=0) in vec4 q;uniform mat4 M,V;uniform float px;out float a;void main(){gl_Position=V*M*vec4(q.xyz,1.);gl_PointSize=px;a=q.w;}`;
  const PF = `#version 300 es
    precision mediump float;uniform vec3 c;uniform float ring;in float a;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float k=ring>.5?smoothstep(.62,.72,d)*(1.-smoothstep(.9,1.,d)):1.-smoothstep(.5,1.,d);o=vec4(c,a*k);}`;

  const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };

  root.Mouth3D = function (host) {
    const model = root.MouthModel, cv = document.createElement('canvas'), gl = model && cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false });
    if (!gl) return null;
    cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '3D model of the mouth, facing left. Arrow keys turn it.');
    const wrap = document.createElement('div'); wrap.className = 'm3'; wrap.append(cv); host.replaceChildren(wrap);
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } return { p, u }; };
    const solid = prog(VS, FS), cut = prog(CV, CF), dots = prog(PV, PF), parts = {};
    const buffer = (slot, size, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0); return b; };
    function mesh(name, pos, idx, rest, am, look) {
      const g = parts[name] = { pos, idx, nor: new Float32Array(pos.length), n: idx.length, wet: 0.5, sss: 0, kind: 0, back: [0.2, 0.06, 0.05], ...look, vao: gl.createVertexArray() };
      gl.bindVertexArray(g.vao); g.pb = buffer(0, 3, pos, gl.DYNAMIC_DRAW); g.nb = buffer(1, 3, g.nor, gl.DYNAMIC_DRAW); g.rb = buffer(2, 3, rest, gl.DYNAMIC_DRAW); g.ab = buffer(3, 2, am, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return g;
    }
    /* Send new positions, with normals worked out again from the triangles. */
    function send(g) {
      const { pos: P, nor: N, idx: I } = g; N.fill(0);
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
      }
      for (let i = 0; i < N.length; i += 3) { if (Math.abs(P[i + 1]) < 2e-4 && !g.flat) N[i + 1] = 0; const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
      gl.bindBuffer(gl.ARRAY_BUFFER, g.pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, P); gl.bindBuffer(gl.ARRAY_BUFFER, g.nb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, N);
    }

    /* ----- Parts from Blender ----- */
    const SKIN = lin('#e2b49c'), LIP = lin('#c4716a'), IVORY = lin('#fbf3df'), GUM = lin('#d98d86'), ROSE = lin('#d39f93'), TONGUE = lin('#ee4a3f'), CUT = lin('#e2473d'), PALE = lin('#ff8f82'), MUSCLE = lin('#b98a7c');
    const LOOK = {
      skin: { c: SKIN, c2: LIP, wet: 0.2, sss: 0.45, kind: 1, back: MUSCLE.map(v => v * 0.75) }, eyes: { c: lin('#efece6'), c2: SKIN, wet: 1, kind: 2 }, walls: { c: ROSE, c2: GUM, wet: 0.5, sss: 0.3, kind: 3, back: MUSCLE.map(v => v * 0.75) },
      upper: { c: IVORY, c2: IVORY, wet: 0.95, sss: 0.15 }, lower: { c: IVORY, c2: IVORY, wet: 0.95, sss: 0.15 }, gum: { c: GUM, c2: GUM, wet: 0.6, sss: 0.3, kind: 3 }, leaf: { c: lin('#f0cdbb'), c2: GUM, wet: 0.5, sss: 0.3 }
    };
    for (const [k, d] of Object.entries(model.parts)) {
      const q = new Int16Array(bytes(d.p)), rest = new Float32Array(q.length); for (let i = 0; i < q.length; i++) rest[i] = q[i] / model.pos + model.off[i % 3];
      const g = mesh(k, rest.slice(), new Uint16Array(bytes(d.i)), rest, Float32Array.from(new Uint8Array(bytes(d.a)), v => v / 255), LOOK[k]);
      g.rest = rest; g.moves = Object.entries(d.m).map(([name, [at, by]]) => ({ name, at: new Uint16Array(bytes(at)), by: Float32Array.from(new Int16Array(bytes(by)), v => v / model.mov) }));
      /* The lips can close one at a time: what rises belongs to the lower lip, what sinks to the upper one. */
      const seal = g.moves.find(m => m.name === 'seal'); if (seal) { g.moves.push({ name: 'sealUp', at: seal.at, by: seal.by.map((v, i) => Math.min(0, seal.by[i - i % 3 + 2]) && v) }); seal.by = seal.by.map((v, i) => Math.max(0, seal.by[i - i % 3 + 2]) && v); }
      if (k === 'skin') { g.pull = []; for (let i = 0; i < d.n; i++) { const a = i * 3, r = Math.hypot(rest[a + 1] * 0.8, rest[a + 2] - 6.605); if (rest[a] > 1.25 && r < 0.42) g.pull.push([a + 1, sm(1 - r / 0.42)]); } }
      send(g);
    }
    const inside = new Set(['walls', 'upper', 'lower', 'gum', 'leaf', 'tongue', 'velum', 'fold']);

    /* ----- Cut face: one painting, two sheets that slide with the skull and the jaw ----- */
    const { nx, nz, h: cell, names } = model.warp, { lo, size } = model.cut, sheets = {}; let artReady = 0;
    const sheetIdx = new Uint32Array((nx - 1) * (nz - 1) * 6); { let k = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; sheetIdx.set([a, a + 1, a + nx, a + 1, a + nx + 1, a + nx], k); k += 6; } }
    for (const [k, y, pick] of [['low', 0.0012, [0, 1]], ['up', 0.0012, [1, 0]]]) {
      const by = Float32Array.from(new Int16Array(bytes(model.warp[k])), v => v / model.mov), pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i; pos.set([lo[0] + i * cell, y, lo[1] + j * cell], q * 3); uv.set([i * cell / size[0], 1 - j * cell / size[1]], q * 2); }
      const s = sheets[k] = { by, pos, rest: pos.slice(), pick, vao: gl.createVertexArray() }; gl.bindVertexArray(s.vao); s.pb = buffer(0, 3, pos, gl.DYNAMIC_DRAW); buffer(1, 2, uv, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sheetIdx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    }
    const texture = (src, unit) => { const t = gl.createTexture(), im = new Image(); im.onload = () => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4); artReady++; }; im.src = src; };
    texture(model.cut.art, 0); texture(model.cut.edge, 1);
    /* Where a resting point of the jaw's sheet is now. */
    function jaw(x, z, w) { const u = clamp((x - lo[0]) / cell, 0, nx - 1.001), v = clamp((z - lo[1]) / cell, 0, nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, by = sheets.low.by, o = [x, z]; for (let k = 0; k < names.length; k++) for (const q of [0, 1]) { const f = (jj, ii) => by[((jj * nx + ii) * names.length + k) * 2 + q]; o[q] += w[k] * mix(mix(f(j, i), f(j, i + 1), a), mix(f(j + 1, i), f(j + 1, i + 1), a), b); } return o; }

    /* ----- Parts worked out here for every posture ----- */
    function grid(name, nu, nv, look) {
      const idx = [], count = (nu + 1) * (nv + 1);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; if (look.turn) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const am = new Float32Array(count * 2); for (let i = 0; i < count; i++) am[i * 2] = 1; const rest = new Float32Array(count * 3);
      return Object.assign(mesh(name, new Float32Array(count * 3), new Uint16Array(idx), rest, am, look), { nu, nv, am, rest });
    }
    function fill(g, f) { for (let i = 0, k = 0; i <= g.nu; i++) for (let j = 0; j <= g.nv; j++, k++) { const q = f(i / g.nu, j / g.nv, i, j); g.pos.set([q[0], q[1], q[2]], k * 3); g.rest.set([q[0], q[1], q[2]], k * 3); if (q.length > 3) { g.am[k * 2] = q[3]; g.am[k * 2 + 1] = q[4] || 0; } } send(g); gl.bindBuffer(gl.ARRAY_BUFFER, g.rb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.rest); gl.bindBuffer(gl.ARRAY_BUFFER, g.ab); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.am); }
    grid('tongue', 56, 24, { turn: true, c: TONGUE, c2: TONGUE, wet: 0.6, sss: 0.35, kind: 3 });
    grid('velum', 18, 14, { turn: true, c: GUM, c2: GUM, wet: 0.6, sss: 0.3, kind: 3 });
    grid('fold', 10, 12, { c: lin('#ffe9dc'), c2: IVORY, wet: 0.7, sss: 0.2 });
    grid('cutFloor', 40, 1, { c: MUSCLE, c2: MUSCLE, wet: 0.12, kind: 5, flat: true }); grid('cutTongue', 56, 8, { c: CUT, c2: PALE, wet: 0.2, kind: 4, flat: true }); grid('cutVelum', 18, 4, { c: lin('#e79a90'), c2: lin('#f7c0b6'), wet: 0.15, kind: 4, flat: true });
    /* Closes the neck when we look down into it. */
    fill(grid('plug', 6, 24, { c: MUSCLE, c2: MUSCLE, wet: 0.1, kind: 5, flat: true, turn: true }), (u, v) => [0.24 + 0.5 * u * Math.cos(Math.PI * v), -0.36 * u * Math.sin(Math.PI * v), 5.84]);
    let last = '', chin = [1.36, 6.3], lips = [1.6, 6.6];
    function shape(p) {
      /* How far each stored move goes, then how much the lips must close to reach the opening this sound needs. */
      const j = p.jaw * 44, free = 1 - p.round, off = 1 - p.close, M = model.lips, w = { open: 0.42 * p.jaw + 0.02 * off * (1 - p.dental) * free, round: p.round, part: 0.3 * off * free * (1 - 0.5 * p.jaw), dent: 0.5 * p.dental, seal: 0, sealUp: 0 };
      w.round *= 0.8; const gap = M.rest + w.open * M.open + w.round * M.round + w.part * M.part + w.dent * M.dent;
      let want = mix(gap, Math.min(gap, 0.056 + 0.62 * j * K), p.round); want = mix(want, M.rest - 0.02, p.close);
      /* For f and v only the lower lip rises, up to the teeth, and the upper one lifts out of the way. */
      w.seal = mix(gap - want, 0.05 + 0.45 * w.open, p.dental); w.sealUp = mix(gap - want, -0.13, p.dental);
      const W = names.map(k => w[k]);
      for (const g of Object.values(parts)) if (g.moves && g.moves.length) { g.pos.set(g.rest); for (const { name, at, by } of g.moves) { const f = w[name]; if (f) for (let i = 0; i < at.length; i++) { const a = at[i] * 3, b = i * 3; g.pos[a] += f * by[b]; g.pos[a + 1] += f * by[b + 1]; g.pos[a + 2] += f * by[b + 2]; } } if (g.pull && p.round) for (const [a, f] of g.pull) g.pos[a] *= 1 - 0.3 * p.round * f; send(g); }
      for (const [k, s] of Object.entries(sheets)) { W[4] = k === 'up' ? w.sealUp : w.seal; for (let q = 0; q < nx * nz; q++) { let x = 0, z = 0; for (let k = 0; k < W.length; k++) { x += W[k] * s.by[(q * W.length + k) * 2]; z += W[k] * s.by[(q * W.length + k) * 2 + 1]; } s.pos[q * 3] = s.rest[q * 3] + x; s.pos[q * 3 + 2] = s.rest[q * 3 + 2] + z; } gl.bindBuffer(gl.ARRAY_BUFFER, s.pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.pos); }
      W[4] = w.seal; lips = [M.at[0] + w.round * M.out, M.at[1] + w.open * M.down - 0.16 * -w.seal]; chin = jaw(1.36, 6.3, W);

      const T = p.t[5], n = 56, groove = p.groove || 0, side = p.sides || 0;
      /* A tongue that nearly touches the palate is meant to touch it: press it on. Hisses keep their gap. */
      const press = p.t.map(q => { const g = q[1] - roof(q[0]); return q[0] > 150 && q[0] < 336 && g > -4 && g < 13 ? [q[0], q[1] - (g + 1.5) * sm((13 - g) / 5)] : q; });
      const top = sample([[388, 446], ...press].map(L), n), under = sample([[374, 448], [340, 402 + j * 0.2], [252, 342 + j * 0.6], [Math.max(196, T[0] + 38), 306 + j * 0.8], [T[0] + 7, T[1] + 18], [T[0] - 1, press[5][1] + 8], press[5]].map(L), n);
      fill(parts.tongue, (u, v, i) => {
        const A = top[i], Q = under[i], cx = (A[0] + Q[0]) / 2, cz = (A[1] + Q[1]) / 2, hx = (A[0] - Q[0]) / 2, hz = (A[1] - Q[1]) / 2, t = Math.PI * (0.5 - v), s = pow(Math.cos(t), 0.85), z = pow(Math.sin(t), 0.8);
        let wide = 0.105 + 0.135 * Math.min(1, u / 0.45); wide = Math.min(wide, Math.max(cx > 1 ? arch(cx) - 0.045 : 0.25, 0.03), 0.245 * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.72) / 0.285) ** 2.2)) + 0.004); if (i === n) wide = 0.003;
        const lift = z > 0 ? -(0.011 + 0.035 * groove) * Math.exp(-((s / 0.13) ** 2)) * Math.min(1, (1 - u) * 6, u * 5) + 0.05 * side * s * s * Math.min(1, (1 - u) * 3) * z : 0;
        return [cx + hx * z, -s * wide, cz + hz * z + lift, mix(0.55, 1, sm((z + 0.7) / 0.9)) * mix(0.75, 1, sm(u / 0.5)), 0];
      });
      const P = parts.tongue.pos, nv = parts.tongue.nv + 1, edge = (i, b) => { const k = (i * nv + (b ? nv - 1 : 0)) * 3; return [P[k], P[k + 2]]; };
      fill(parts.cutTongue, (u, v, i) => { const a = edge(i, 0), b = edge(i, 1), h = Math.hypot(a[0] - b[0], a[1] - b[1]); return [mix(a[0], b[0], v), 0.0024, mix(a[1], b[1], v), 1, Math.min(v, 1 - v) * h]; });
      const floor = sample([[0.68, 5.86], [0.80, 6.12], [1.0, 6.21], [1.2, 6.24], [1.4, 6.3]], 40).map(q => jaw(q[0], q[1], W)), stop = L([Math.max(196, T[0] + 38), 0])[0], end = Math.max(8, under.findIndex(q => q[0] > stop));
      fill(parts.cutFloor, (u, v, i) => { const f = u * end, k = Math.min(n - 1, f | 0), a = [0, 1].map(q => mix(under[k][q], under[k + 1][q], f - k)); return [mix(a[0], floor[i][0], v), 0.0004, mix(a[1], floor[i][1], v), 1, 0]; });
      const mp = (a, b) => a.map((q, i) => L([mix(q[0], b[i][0], p.velum), mix(q[1], b[i][1], p.velum)])), va = sample(mp(VUP, VDP), 18), vb = sample(mp(VUB, VDB), 18);
      fill(parts.velum, (u, v, i) => { const t = Math.PI * v, k = pow(Math.cos(t), 0.7), s = Math.sin(t), wide = mix(0.185, 0.026, sm((u - 0.15) / 0.75)) * (u > 0.93 ? 0.6 : 1), f = (k + 1) / 2; return [mix(vb[i][0], va[i][0], f), -wide * s, mix(vb[i][1], va[i][1], f) - 0.03 * s * s * (1 - u), 0.85, 0]; });
      fill(parts.cutVelum, (u, v, i) => { const h = Math.hypot(va[i][0] - vb[i][0], va[i][1] - vb[i][1]); return [mix(va[i][0], vb[i][0], v), 0.0018, mix(va[i][1], vb[i][1], v), 1, Math.min(v, 1 - v) * h]; });
    }
    function folds(gap, wave) { const a = L([366, 470]), b = L([420, 465]), r = 0.017; fill(parts.fold, (u, v) => { const t = 2 * Math.PI * v; return [mix(a[0], b[0], u), -(r + 0.001 + gap * 0.045 * u + wave * Math.sin(Math.PI * u)) + r * Math.cos(t), mix(a[1], b[1], u) + r * Math.sin(t), 1, 0]; }); }

    /* ----- Camera: turn, tilt, what to look at (forward, up) and half the height in view ----- */
    const DIST = 6.4, VIEWS = { side: [0.13, 0.05, 1.03, 6.5, 0.8], front: [1.15, 0.04, 1.42, 6.62, 0.52], above: [0.6, 0.98, 1.16, 6.42, 0.52], head: [0.92, 0.05, 0.62, 6.98, 1.42] };
    VIEWS.flat = [0, 0, 1.03, 6.5, 0.8]; VIEWS.near = [0.06, 0.02, 1.13, 6.6, 0.4];
    let cam = VIEWS.side.slice(), zoom = 1, goal = null, mode = 'side', drag = null;
    const turn = (a, b) => { goal = goal && [cam[0], cam[1], goal[2], goal[3], goal[4]]; cam[0] += a; cam[1] = clamp(cam[1] + b, -1.3, 1.3); if (goal) { goal[0] = cam[0]; goal[1] = cam[1]; } };
    cv.onpointerdown = e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (!drag) return; turn((e.clientX - drag[0]) * 0.008, (e.clientY - drag[1]) * 0.008); drag = [e.clientX, e.clientY]; };
    cv.onpointerup = cv.onpointercancel = () => { drag = null; };
    cv.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * (e.deltaY > 0 ? 0.93 : 1.075), 0.6, 4); }, { passive: false });
    cv.onkeydown = e => { const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key]; if (k) { e.preventDefault(); turn(...k); } if (e.key === '+' || e.key === '=') zoom = Math.min(4, zoom * 1.1); if (e.key === '-') zoom = Math.max(0.6, zoom / 1.1); };
    const LAB = [['Tongue', null], ['Hard palate', [238, 150]], ['Soft palate', [372, 158]], ['Vocal folds', [306, 503]], ['Nose', [235, 116]]].map(([t, q]) => { const s = document.createElement('span'); s.textContent = t; wrap.append(s); return { s, q: q && L(q) }; });
    /* The vowel chart, laid where the top of the tongue travels. */
    const NS = 'http://www.w3.org/2000/svg', quad = document.createElementNS(NS, 'svg'), Q = {}; quad.setAttribute('class', 'quad'); quad.setAttribute('aria-hidden', 'true'); wrap.append(quad);
    for (const [k, tag] of [['net', 'path'], ['you', 'circle'], ['top', 'circle'], ['i', 'text'], ['u', 'text'], ['a', 'text'], ['ɑ', 'text']]) { Q[k] = document.createElementNS(NS, tag); Q[k].setAttribute('class', 'q-' + (tag === 'text' ? 'name' : k)); if (tag === 'text') Q[k].textContent = k; quad.append(Q[k]); }
    Q.you.setAttribute('r', 7); Q.top.setAttribute('r', 8);
    /* The tongue's midline dips a little below its outline. */
    const crest = q => { const [x, z] = L(q); return [x, z - 0.012]; };
    const CORNER = Object.fromEntries(['i', 'u', 'a', 'ɑ'].map(k => [k, root.Tract.peak(root.Tract.POSES[k])]));
    /* The vocal folds: a bold mark in the side view, and a view from above (larynx.js), because only from there can you see them open and close. */
    const larynx = document.createElementNS(NS, 'svg'), G = {}; larynx.setAttribute('class', 'quad'); larynx.setAttribute('aria-hidden', 'true'); wrap.append(larynx);
    larynx.innerHTML = '<path class="v-lead" data-k="lead"/><path class="v-ring" data-k="r1"/><path class="v-ring" data-k="r2"/><path class="v-edge" data-k="edge"/><path class="v-bar" data-k="bar"/>';
    const box = document.createElement('div'); box.className = 'box2'; wrap.append(box);
    const scope = document.createElement('div'); scope.className = 'scope2'; wrap.append(scope); const paintBox = root.Larynx(scope, box);
    for (const n of larynx.querySelectorAll('[data-k]')) G[n.dataset.k] = n;
    /* The mark in the side view, with a line to the view from above. */
    function voiceMark(o, at) {
      const on = o.glottis !== 'shut' && o.voice, a = at && at(L([362, 470])), b = at && at(L([424, 465])), H = wrap.clientHeight; larynx.style.display = a && a[1] < H - 4 ? '' : 'none'; if (larynx.style.display) return;
      const bar = `M${a}L${b}`, c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], r0 = (b[0] - a[0]) / 2; G.edge.setAttribute('d', bar); G.bar.setAttribute('d', bar);
      [G.r1, G.r2].forEach((n, i) => { const u = (phase * 0.02 + i / 2) % 1, r = r0 + 4 + 22 * u; n.style.opacity = on ? (1 - u) * 0.9 : 0; n.setAttribute('d', `M${c[0] - r},${c[1]}a${r},${r * 0.55} 0 1 0 ${2 * r},0a${r},${r * 0.55} 0 1 0 ${-2 * r},0`); });
      const s = scope.firstChild.getBoundingClientRect(), w = wrap.getBoundingClientRect(); G.lead.setAttribute('d', `M${s.right - w.left + 3},${s.top - w.top + s.height / 2}L${a[0] - 6},${a[1]}`);
    }
    const pts = gl.createBuffer(), ptsVao = gl.createVertexArray(); let phase = 0;
    /* Points are [side-view x, side-view y, sideways, strength]. */
    function points(list, c, px, ring, M, V) {
      if (!list.length) return; gl.useProgram(dots.p); gl.uniformMatrix4fv(dots.u.M, false, M); gl.uniformMatrix4fv(dots.u.V, false, V); gl.uniform3fv(dots.u.c, c); gl.uniform1f(dots.u.px, px); gl.uniform1f(dots.u.ring, ring ? 1 : 0);
      gl.bindVertexArray(ptsVao); gl.bindBuffer(gl.ARRAY_BUFFER, pts); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list.flatMap(q => [q[0], 0.006 + q[2], q[1], q[3]])), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.POINTS, 0, list.length);
    }
    const roof = x => { for (let i = 1; i < PALATE.length; i++) if (x <= PALATE[i][0]) { const a = PALATE[i - 1], b = PALATE[i]; return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); } return 200; };
    function airPath(p, o) {
      const t = p.t, m = q => [q[0], (roof(q[0]) + q[1]) / 2], down = [[391, 505], [396, 440], [404, 350], [400, 268]], out = (f, d) => [lips[0] + f, lips[1] - d];
      if (o.air === 'nasal') return [...down.slice(0, 3), [404, 250], [404, 180], [340, 122], [220, 122], [128, 150], [96, 184], [70, 214]].map(L);
      if (o.air === 'block') return (o.at && o.at[0] > 360 ? [...down.slice(0, 3), [408, 290]] : o.at && o.at[0] > 300 ? [...down, [386, 236]] : o.at && o.at[0] > 140 ? [...down, [346, 214], m(t[2]), m(t[3])] : [...down, [346, 214], m(t[2]), m(t[3]), m(t[4])]).map(L).concat(!o.at || o.at[0] <= 140 ? [out(-0.09, 0)] : []);
      return [...[...down, [348, 216], m(t[2]), m(t[3]), m(t[4])].map(L), out(-0.06, 0), out(0.12, 0.012), out(0.3, 0.03)];
    }
    function draw(p, o = {}) {
      if (mode === 'voice') { phase += o.still ? 0 : 1; paintBox(o, phase, true); return; }
      const key = JSON.stringify([p.t, p.jaw, p.round, p.close, p.dental, p.velum, p.sides, p.groove]); if (key !== last) { shape(p); last = key; }
      phase += o.still ? 0 : 1; folds(o.glottis === 'shut' ? 0 : o.voice ? 0.05 : 0.8, o.voice && !o.still ? 0.007 * Math.abs(Math.sin(phase * 0.55)) : 0);
      if (goal) { let far = 0; for (let i = 0; i < 5; i++) { far += Math.abs(goal[i] - cam[i]); cam[i] = mix(cam[i], goal[i], 0.14); } if (far < 0.004) goal = null; }
      const d = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, w = Math.round(W * d), h = Math.round(H * d); if (!w || !h) return; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      const [yaw, pitch, ax, az, half] = cam, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), f = DIST / half * zoom / Math.max(1, 1.12 * H / W), near = 3, far = 10;
      /* Model (X forward, Y to the viewer, Z up) -> screen (right, up, to the viewer), turned about the point we look at. */
      const row = (x, y, z) => [cy * x + sy * z, sy * sp * x + cp * y - cy * sp * z, -sy * cp * x + sp * y + cy * cp * z], X = row(-1, 0, 0), Y = row(0, 0, 1), Z = row(0, 1, 0), O = row(ax, -az, 0);
      const M = new Float32Array([...X, 0, ...Y, 0, ...Z, 0, ...O, 1]), V = new Float32Array([f * H / W, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, DIST * (far + near) / (far - near) - 2 * far * near / (far - near), DIST]);
      const both = !['side', 'flat', 'near'].includes(mode), bare = mode === 'above';
      gl.useProgram(solid.p); const U = solid.u; gl.uniformMatrix4fv(U.M, false, M); gl.uniformMatrix4fv(U.V, false, V); gl.uniform1f(U.eye, DIST); gl.uniform2fv(U.chin, chin);
      for (const [k, g] of Object.entries(parts)) {
        if (/^cut/.test(k) ? both : k === 'plug' ? !bare : bare && /^(upper|velum|eyes)$/.test(k)) continue;
        gl.bindVertexArray(g.vao); gl.uniform3fv(U.c, g.c); gl.uniform3fv(U.c2, g.c2); gl.uniform3fv(U.back, g.back); gl.uniform1f(U.wet, g.wet); gl.uniform1f(U.sss, g.sss); gl.uniform1i(U.kind, g.kind);
        gl.uniform1f(U.dim, both && !bare && k !== 'eyes' ? inside.has(k) ? 1 : 0.5 : 0); gl.uniform1f(U.topZ, bare && k === 'skin' ? 6.603 : bare && k === 'walls' ? 6.58 : 99); gl.uniform1f(U.topX, k === 'walls' ? (both ? 1.44 : 1.475) : 99);
        for (const s of both ? [1, -1] : [1]) { gl.uniform1f(U.side, s); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0); }
      }
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (!both && artReady > 1) {
        gl.useProgram(cut.p); gl.uniformMatrix4fv(cut.u.M, false, M); gl.uniformMatrix4fv(cut.u.V, false, V); gl.uniform1i(cut.u.art, 0); gl.uniform1i(cut.u.edge, 1); gl.uniform1f(cut.u.eye, DIST); gl.uniform3fv(cut.u.face, Y);
        for (const s of [sheets.low, sheets.up]) { gl.bindVertexArray(s.vao); gl.uniform2fv(cut.u.pick, s.pick); gl.drawElements(gl.TRIANGLES, sheetIdx.length, gl.UNSIGNED_INT, 0); }
      }
      /* Inside the head everything shows through; around a whole head only what comes out of it. */
      if (!both || bare) gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      const big = d * clamp(H / 520, 0.6, 1.3) * zoom * Math.min(1.6, 1 / half);
      if (o.air) for (const air of o.air === 'both' ? ['oral', 'nasal'] : [o.air]) {
        const n = 46, path = sample(airPath(p, { ...o, air }), 90), blocked = o.air === 'block', list = [];
        for (let i = 0; i < n; i++) { let u = (i / n + (blocked ? 0.004 * Math.sin(phase * 0.2 + i) : phase * 0.006)) % 1; if (u < 0) u += 1; const q = path[Math.floor(u * 90)], near2 = u > 0.6 && !blocked; list.push([q[0], q[1] + Math.cos(i * 7.7) * (near2 ? 0.007 : 0.012), Math.sin(i * 12.9) * 0.018 + (p.sides < -0.3 && u > 0.55 && u < 0.86 ? (i % 2 ? 0.1 : -0.1) : 0), blocked ? 0.75 : Math.min(1, u * 8, (1 - u) * 5)]); }
        points(list, [0.80, 1, 0.95], (blocked ? 9 : 7) * big, false, M, V);
      }
      if (!both || bare) {
        if (o.ghost) points(sample(o.ghost.t.map(L), 34).map(q => [q[0], q[1], 0, 1]), [1, 0.74, 0.1], 9 * big, false, M, V);
        if (o.at) { const q = o.at[0] < 128 ? [lips[0] - 0.03, lips[1]] : L(o.at); points([[q[0], q[1], 0, 1]], [1, 1, 1], 34 * big, true, M, V); }
      }
      gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null);
      const mid = L([mix(p.t[2][0], p.t[3][0], 0.5), mix(p.t[2][1], p.t[3][1], 0.5) + (o.map ? 105 : 62)]);
      const away = both || Math.abs(Math.sin(yaw)) > 0.8 || Math.cos(yaw) < 0 || Math.abs(pitch) > 0.7, spot = q => { const [x, y, z] = [0, 1, 2].map(i => M[i] * q[0] + M[8 + i] * q[1] + O[i]), c = DIST - z; return [(f * H / W * x / c + 1) * W / 2, (1 - f * y / c) * H / 2]; };
      for (const { s, q: fix } of LAB) { s.hidden = away; if (away) continue; const [x, y] = spot(fix || mid); s.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px)`; }
      paintBox(o, phase, false); voiceMark(o, away ? null : spot);
      quad.style.display = o.map && !away ? '' : 'none';
      if (o.map && !away) {
        const c = Object.fromEntries(Object.entries(CORNER).map(([k, q]) => [k, spot(crest(q))])), side = (a, b, u) => [mix(c[a][0], c[b][0], u), mix(c[a][1], c[b][1], u)], at = (n, q) => { n.setAttribute('cx', q[0]); n.setAttribute('cy', q[1]); };
        Q.net.setAttribute('d', `M${c.i}L${c.u}L${c['ɑ']}L${c.a}Z` + [1 / 3, 2 / 3].map(u => `M${side('i', 'a', u)}L${side('u', 'ɑ', u)}`).join(''));
        for (const [k, dx, dy] of [['i', -13, 0], ['u', 13, 0], ['a', -11, 12], ['ɑ', 13, 12]]) { Q[k].setAttribute('x', c[k][0] + dx); Q[k].setAttribute('y', c[k][1] + dy); }
        at(Q.top, spot(crest(root.Tract.peak(p)))); Q.you.style.display = o.ghost ? '' : 'none'; if (o.ghost) at(Q.you, spot(crest(root.Tract.peak(o.ghost))));
      }
    }
    return { draw, is3D: true, look: v => { mode = v; host.classList.toggle('voicebox', v === 'voice'); if (VIEWS[v]) { goal = VIEWS[v].slice(); zoom = 1; } }, aim: v => { goal = v.slice(); } };
  };
})(typeof self !== 'undefined' ? self : this);
