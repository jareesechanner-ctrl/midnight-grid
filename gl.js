// A small WebGL2 renderer that draws real 3D at pixel-art resolution:
// lights, shadows, wet reflections, outlines, glow and a dithered palette.
const GL = (() => {
  const canvas = document.createElement('canvas'); canvas.className = 'gl';
  const g = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  const rgb = {};
  const col = h => rgb[h] || (rgb[h] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));

  /* ---------- Mesh builder. Materials: 0 plain, 1 glowing, 2 wet road, 3 water, 4 grass, 5.x smoke, 6.x person ---------- */
  class Mesh {
    constructor() { this.a = []; this.n = 0; }
    tri(a, b, c, k, m) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      for (const p of [a, b, c]) this.a.push(p[0], p[1], p[2], x, y, z, k[0], k[1], k[2], m);
      this.n += 3;
    }
    quad(a, b, c, d, h, m = 0) { const k = typeof h === 'string' ? col(h) : h; this.tri(a, b, c, k, m); this.tri(a, c, d, k, m); return this; }
    // Box centred on x and z, sitting on y.
    box(x, y, z, w, h, d, c, m = 0, top) {
      const X = x - w / 2, Z = z - d / 2, W = x + w / 2, D = z + d / 2, H = y + h;
      this.quad([X, H, Z], [W, H, Z], [W, H, D], [X, H, D], top || c, m).quad([X, y, D], [W, y, D], [W, H, D], [X, H, D], c, m).quad([X, y, Z], [W, y, Z], [W, H, Z], [X, H, Z], c, m);
      return this.quad([X, y, Z], [X, y, D], [X, H, D], [X, H, Z], c, m).quad([W, y, Z], [W, y, D], [W, H, D], [W, H, Z], c, m);
    }
    // Skin over cross-sections along x: [x, y0, halfWidth0, y1, halfWidth1].
    hull(s, c, z = 0, m = 0, top) {
      const P = q => [[q[0], q[1], z - q[2]], [q[0], q[1], z + q[2]], [q[0], q[3], z + q[4]], [q[0], q[3], z - q[4]]];
      for (let i = 0; i < s.length - 1; i++) { const a = P(s[i]), b = P(s[i + 1]); for (let j = 0; j < 4; j++) { const k = (j + 1) % 4; this.quad(a[j], b[j], b[k], a[k], j === 2 ? top || c : c, m); } }
      const a = P(s[0]), b = P(s[s.length - 1]); return this.quad(a[0], a[1], a[2], a[3], c, m).quad(b[0], b[1], b[2], b[3], c, m);
    }
    cone(x, y, z, r0, r1, h, c, n = 6, m = 0) {
      for (let i = 0; i < n; i++) { const p = i / n * 6.2832, q = (i + 1) / n * 6.2832, f = (r, t, Y) => [x + Math.cos(t) * r, Y, z + Math.sin(t) * r]; this.quad(f(r0, p, y), f(r0, q, y), f(r1, q, y + h), f(r1, p, y + h), c, m); if (r1 > 0) this.quad([x, y + h, z], f(r1, p, y + h), f(r1, q, y + h), [x, y + h, z], c, m); }
      return this;
    }
    // Wheel on the z axis with a rim and spokes on both faces.
    wheel(x, y, z, r, w, tyre, rim, spokes = 5, n = 14) {
      const f = (R, t, Z) => [x + Math.cos(t) * R, y + Math.sin(t) * R, Z];
      for (let i = 0; i < n; i++) {
        const p = i / n * 6.2832, q = (i + 1) / n * 6.2832; this.quad(f(r, p, z - w / 2), f(r, q, z - w / 2), f(r, q, z + w / 2), f(r, p, z + w / 2), tyre);
        for (const s of [-1, 1]) { const Z = z + s * w / 2; this.quad([x, y, Z], f(r, p, Z), f(r, q, Z), [x, y, Z], tyre); this.quad(f(r * .7, p, Z + s * .012 * r), f(r * .7, q, Z + s * .012 * r), f(r * .58, q, Z + s * .012 * r), f(r * .58, p, Z + s * .012 * r), rim); }
      }
      for (let i = 0; i < spokes; i++) for (const s of [-1, 1]) { const t = i / spokes * 6.2832, Z = z + s * (w / 2 + .012 * r); this.quad(f(r * .1, t - 1.2, Z), f(r * .6, t - .17, Z), f(r * .6, t + .17, Z), f(r * .1, t + 1.2, Z), rim); }
      return this;
    }
    // 3x5 pixel lettering on a face looking towards +z.
    text(str, x, y, z, px, c, m = 1) {
      [...str].forEach((ch, i) => { const bits = FONT[ch]; if (!bits) return; for (let k = 0; k < 15; k++) if (bits[k] === '1') { const X = x + (i * 4 + k % 3) * px, Y = y + (4 - Math.floor(k / 3)) * px; this.quad([X, Y, z], [X + px, Y, z], [X + px, Y + px, z], [X, Y + px, z], c, m); } });
      return this;
    }
    // Copy another mesh in, turned about y, scaled and moved.
    add(o, x, y, z, turn = 0, s = 1) {
      const C = Math.cos(turn), S = Math.sin(turn), a = o.a;
      for (let i = 0; i < a.length; i += 10) this.a.push((a[i] * C - a[i + 2] * S) * s + x, a[i + 1] * s + y, (a[i] * S + a[i + 2] * C) * s + z, a[i + 3] * C - a[i + 5] * S, a[i + 4], a[i + 3] * S + a[i + 5] * C, a[i + 6], a[i + 7], a[i + 8], a[i + 9]);
      this.n += o.n; return this;
    }
    upload(dynamic) {
      if (!dynamic && this.n > 150000) this.chunk(50);
      if (!this.vao) {
        this.vao = g.createVertexArray(); this.vbo = g.createBuffer(); g.bindVertexArray(this.vao); g.bindBuffer(g.ARRAY_BUFFER, this.vbo);
        [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]].forEach(([l, n, o]) => { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, n, g.FLOAT, false, 40, o); });
      }
      g.bindBuffer(g.ARRAY_BUFFER, this.vbo); g.bufferData(g.ARRAY_BUFFER, new Float32Array(this.a), dynamic ? g.DYNAMIC_DRAW : g.STATIC_DRAW);
      if (!dynamic) { let R = 0; if (!this.parts) for (let i = 0; i < this.a.length; i += 10) R = Math.max(R, Math.hypot(this.a[i], this.a[i + 1], this.a[i + 2])); this.R = R; this.a = null; } return this;
    }
    free() { if (this.vao) { g.deleteVertexArray(this.vao); g.deleteBuffer(this.vbo); this.vao = null; } }
    // Sort a huge mesh into ground squares, so a frame can draw only the squares it can see.
    chunk(size) {
      const T = 30, a = this.a, by = new Map(); for (let i = 0; i < a.length; i += T) { const k = Math.floor(a[i] / size) * 1000 + Math.floor(a[i + 2] / size); let l = by.get(k); if (!l) by.set(k, l = []); l.push(i); }
      const out = new Float32Array(a.length); let o = 0; this.parts = [];
      for (const l of by.values()) {
        const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], first = o / 10; for (const i of l) { for (let j = 0; j < T; j++) out[o + j] = a[i + j]; for (let v = 0; v < T; v += 10) for (let d = 0; d < 3; d++) { const q = a[i + v + d]; if (q < lo[d]) lo[d] = q; if (q > hi[d]) hi[d] = q; } o += T; }
        this.parts.push([first, l.length * 3, ...lo.map((q, d) => (q + hi[d]) / 2), Math.hypot(...lo.map((q, d) => (hi[d] - q) / 2))]);
      }
      this.a = out;
    }
    clear() { this.a = []; this.n = 0; return this; }
  }
  const FONT = {}; 'A010101111101101 B110101110101110 C011100100100011 D110101101101110 E111100110100111 F111100110100100 G011100101101011 H101101111101101 I111010010010111 J001001001101010 K101101110101101 L100100100100111 M101111111101101 N110101101101101 O010101101101010 P110101110100100 Q010101101011001 R110101110101101 S011100010001110 T111010010010010 U101101101101111 V101101101101010 W101101111111101 X101101010101101 Y101101010010010 Z111001010100111 0111101101101111 1010110010010111 2110001010100111 3110001010001110 4101101111001001 5111100110001110 6011100111101111 7111001010010010 8111101111101111 9111101111001110'.split(' ').forEach(s => { FONT[s[0]] = s.slice(1); });

  // Column-major model matrix: turn about y, optional nose-up tilt, uniform scale, mirrored later if needed.
  function place(x, y, z, turn = 0, s = 1, tilt = 0) {
    const C = Math.cos(turn), S = Math.sin(turn), c = Math.cos(tilt), t = Math.sin(tilt);
    return new Float32Array([C * c * s, t * s, S * c * s, 0, -C * t * s, c * s, -S * t * s, 0, -S * s, 0, C * s, 0, x, y, z, 1]);
  }
  const spin = (x, y, z, a, s = 1) => { const C = Math.cos(a) * s, S = Math.sin(a) * s; return new Float32Array([C, -S, 0, 0, S, C, 0, 0, 0, 0, s, 0, x, y, z, 1]); };
  // Orthographic camera looking down at (x, y, z). hh is half the visible height.
  function camera(x, y, z, yaw, pitch, hw, hh, R, snap, off = 0) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const r = [cy, 0, -sy], u = [-sy * sp, cp, -cy * sp], f = [-sy * cp, -sp, -cy * cp], dot = v => v[0] * x + v[1] * y + v[2] * z;
    let ox = dot(r), oy = dot(u); if (snap) { ox = Math.round(ox / snap) * snap; oy = Math.round(oy / snap) * snap; }
    return { vp: new Float32Array([r[0] / hw, u[0] / hh, f[0] / R, 0, r[1] / hw, u[1] / hh, f[1] / R, 0, r[2] / hw, u[2] / hh, f[2] / R, 0, -ox / hw, -oy / hh, (-dot(f) - off) / R, 1]), view: [-f[0], -f[1], -f[2]], R };
  }

  // Perspective camera: from eye towards look. The pixel pass needs near and far to read distance back.
  function chase(eye, look, fov, asp, n = 1, f = 260) {
    const d = look.map((v, i) => v - eye[i]), l = Math.hypot(...d), F = d.map(v => v / l), rl = Math.hypot(F[2], F[0]) || 1, r = [-F[2] / rl, 0, F[0] / rl], u = [r[1] * F[2] - r[2] * F[1], r[2] * F[0] - r[0] * F[2], r[0] * F[1] - r[1] * F[0]], dot = v => v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2], t = 1 / Math.tan(fov / 2), a = t / asp, k = (f + n) / (f - n);
    return { vp: new Float32Array([r[0] * a, u[0] * t, F[0] * k, F[0], r[1] * a, u[1] * t, F[1] * k, F[1], r[2] * a, u[2] * t, F[2] * k, F[2], -dot(r) * a, -dot(u) * t, -dot(F) * k - 2 * f * n / (f - n), -dot(F)]), view: F.map(v => -v), R: f / 2, eye, nf: [n, f] };
  }

  const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in float m;
layout(location=4) in mat4 uM; uniform mat4 uVP; uniform float uMir,uT,uCheer; uniform vec4 uF; const float uFc=5.; out vec3 vW,vN,vC; flat out float vM; invariant gl_Position;
void main(){ vec4 w=uM*vec4(p,1.); if(m>=6.) w.y+=abs(sin(uT*7.+fract(m)*40.))*uCheer*length(uM[0].xyz); if(uM[3].x==0.&&dot(w.xz-uF.xy,uF.zw)>uFc) w.y=min(w.y,.2); vW=w.xyz; vN=mat3(uM)*n; vC=c; vM=m; if(uMir>0.) w.y=-w.y; gl_Position=uVP*w; }`;
  const FS = `#version 300 es
precision highp float; in vec3 vW,vN,vC; flat in float vM; layout(location=0) out vec4 o; layout(location=1) out vec4 oN;
uniform vec4 uEye,uFog; uniform vec3 uV,uSun,uSunC,uSky,uGnd; uniform float uMir,uT,uWet,uTex,uRain,uInk; uniform vec3 uShd; uniform mat4 uSVP; uniform highp sampler2D uSh; uniform sampler2D uRef; uniform vec2 uRes;
uniform int uNP,uNS; uniform float uHD; uniform highp usampler2D uGrid; uniform vec4 uCell; uniform vec4 uP[64],uPC[64],uS[10],uSD[10];
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
void main(){
  int m=int(vM); vec3 V=uEye.w>0.?normalize(uEye.xyz-vW):uV; float hz=uEye.w>0.?smoothstep(uFog.w,uEye.w,distance(uEye.xyz,vW)):0.; vec3 c=vC,n=normalize(vN); if(dot(n,V)<0.) n=-n;
#ifdef CUT
  if(uMir>0.&&(vW.y<.03||m>=2&&m<=4)) discard;
  if(m==5&&uHD<.5){ float d=fract(vM); vec2 q=mod(gl_FragCoord.xy,4.); if(mod(q.x*2.+q.y*5.+floor(q.x*q.y),8.)/8.>d) discard; }
#endif
  vec2 t=floor(vW.xz*uTex); float a=h(t),b=h(floor(t/3.)); if(uHD>0.&&uMir<.5){ a=vn(vW.xz*uTex); b=vn(vW.xz*uTex/3.7+9.); }
  if(m==2) c*=.86+.2*a+.08*b; if(m==4) c*=.72+.3*b+.34*step(.8,a); if(m==0) c*=.96+.08*a;
  if(uInk>0.) c=vC;
  if(m==1){ o=vec4(mix(c,uFog.rgb,hz*.75),1.); oN=vec4(n*.5+.5,1.); return; }
  vec4 s=uSVP*vec4(vW+n*.35/uTex,1.); vec3 sc=s.xyz*.5+.5; float lit=1.; if(all(lessThan(abs(s.xy),vec2(.99)))) { if(uHD>0.&&uMir<.5){ lit=0.; for(int i=0;i<4;i++) lit+=texture(uSh,sc.xy+vec2(i&1,i>>1)*.0006-.0003).r<sc.z-.0014?0.:.25; } else lit=texture(uSh,sc.xy).r<sc.z-.0012?0.:1.; }
  if(uInk>0.&&uMir<.5){ float d=dot(n,uSun); if(all(lessThan(abs(s.xy),vec2(.99)))){ float q=0.; for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) q+=texture(uSh,sc.xy+vec2(i,j)*.0005).r<sc.z-.0012?0.:1.; vec2 e=fract(sc.xy*2048.); lit=smoothstep(.36,.64,q/9.); } float k=d>.02?lit:0.,t=d>.62?1.:d>.34?.94:.84; vec3 f=mix(uShd,uSunC*t,k); if(uInk>1.){ vec3 L=vec3(0.); for(int i=0;i<uNP;i++){ vec3 e=uP[i].xyz-vW; float a=max(0.,1.-dot(e,e)/(uP[i].w*uP[i].w)); L+=uPC[i].rgb*a*a*(.45+.55*max(dot(n,normalize(e)),0.)); } for(int i=0;i<uNS;i++){ vec3 e=vW-uS[i].xyz; float al=e.x*uSD[i].x+e.z*uSD[i].y,pe=abs(e.x*uSD[i].y-e.z*uSD[i].x); if(al>0.&&al<uS[i].w) L+=vec3(.75,.68,.45)*step(pe,(uSD[i].z+al*uSD[i].w)*.8)*(al<uS[i].w*.5?1.:.5); } float q=max(L.r,max(L.g,L.b)); L*=q>0.?floor(q*3.5+.5)/3.5/q:0.; f+=L*.55; } c=mix(vC*f,uFog.rgb,hz); if(m==5) c=vC*uSunC; o=vec4(c,m==5?.9:1.); oN=vec4(n*.5+.5,0.); return; }
  vec3 l=mix(uGnd,uSky,n.y*.5+.5)+uSunC*max(dot(n,uSun),0.)*lit; vec3 g=vec3(0.),r=reflect(-V,normalize(n+vec3(a-.5,0.,b-.5)*(uHD>0.?.045:.1)));
  ivec2 gc=ivec2(clamp((vW.xz-uCell.xy)/uCell.z,0.,31.)); for(int j=0;j<uNP;j++){ int i=j; if(uHD>0.){ if(j>15) break; uvec4 L=texelFetch(uGrid,ivec2(gc.x*4+(j>>2),gc.y),0); i=int((j&3)==0?L.x:(j&3)==1?L.y:(j&3)==2?L.z:L.w); if(i==255) break; } vec3 d=uP[i].xyz-vW; float k=max(0.,1.-dot(d,d)/(uP[i].w*uP[i].w)); if(k<=0.) continue; vec3 q=normalize(d); l+=uPC[i].rgb*k*k*(.3+.7*max(dot(n,q),0.)); if(m==2||m==3) g+=uPC[i].rgb*k*pow(max(dot(r,q),0.),40.)*uWet; }
  for(int i=0;i<uNS;i++){ vec3 d=vW-uS[i].xyz; float al=d.x*uSD[i].x+d.z*uSD[i].y,pe=abs(d.x*uSD[i].y-d.z*uSD[i].x),R=uS[i].w; if(al<=0.||al>R) continue; float w=uSD[i].z+al*uSD[i].w; l+=vec3(1.,.93,.72)*(1.-al/R)*smoothstep(w,w*.55,pe)*(m==5?.25:1.25-uRain*.45); }
  c*=l;
  if(m==2||m==3){ vec2 uv=gl_FragCoord.xy/uRes; float rip=(h(t+floor(uT*9.))-.5)*uRain; uv.x+=((b-.5)*.012+rip*.012); uv.y+=(a-.5)*.012; vec3 f=texture(uRef,uv).rgb; float k=m==3?.55:uWet*(.38+.32*(uHD>0.?smoothstep(.3,.65,b):step(.45,b))); c=mix(c,f,k)+g*(m==3?.6:1.);
    if(m==3) c+=vec3(.05,.1,.12)*step(.93,h(t+floor(uT*2.))); if(m==2&&uRain>0.) c+=vec3(.25,.33,.36)*step(.985,h(t+floor(uT*12.))); }
  c=mix(c,uFog.rgb,hz); o=vec4(c,m==5&&uHD>0.?fract(vM)*.34:1.); oN=vec4(n*.5+.5,0.);
}`;
  // Shadows and the depth-first pass only need depth, so they skip all the lighting.
  const DF = `#version 300 es
precision mediump float; void main(){}`;
  const QV = `#version 300 es
out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,0.,1.); }`;
  const BF = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA,uB; uniform vec2 uD; uniform float uFirst;
void main(){ vec3 s=vec3(0.); for(int i=-5;i<=5;i++){ vec2 q=v+uD*float(i); vec3 c=texture(uA,q).rgb; if(uFirst>0.) c=c*texture(uB,q).a+max(c-.85,0.)*.7; s+=c*(1.-abs(float(i))/6.)/6.; } o=vec4(s,1.); }`;
  const PF = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uA,uN,uG; uniform highp sampler2D uZ; uniform vec2 uRes; uniform vec2 uNF; uniform vec4 uHz; uniform float uThr,uR,uSkyOn,uPan,uT,uRain,uFlash,uHD,uInk;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); }
float bay(ivec2 p){ int x=p.x&3,y=p.y&3; int t[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(t[y*4+x])+.5)/16.-.5; }
float z(ivec2 p){ float d=texelFetch(uZ,clamp(p,ivec2(0),ivec2(uRes)-1),0).r; return uNF.y>0.?2.*uNF.x*uNF.y/(uNF.y+uNF.x-(2.*d-1.)*(uNF.y-uNF.x)):d*2.*uR; }
vec3 sky(vec2 p){ float y=p.y/uRes.y,x=p.x+floor(uPan); vec3 c=mix(vec3(.98,.42,.33),vec3(.42,.16,.36),smoothstep(.5,.68,y)); c=mix(c,vec3(.075,.07,.2),smoothstep(.62,.98,y));
  if(y>.74&&h(floor(vec2(x,p.y)))>.9965) c+=.5; vec2 q=vec2(x-uRes.x*.62,p.y-uRes.y*.66); float s=length(q); if(s<uRes.y*.11&&!(q.y<0.&&mod(floor(q.y),5.)<1.5)) c=vec3(1.,.78,.5);
  float mx=x-uRes.x*.4,mh=uRes.y*(.93-pow(abs(mx)/uRes.y,.72)*.42)+3.*h(vec2(floor(x/3.),1.)); if(p.y<mh){ float d=mh-p.y; float snow=uRes.y*.1+6.*h(vec2(floor(x/4.),2.))+4.*sin(x*.3); c=d<snow?(mx<4.?vec3(.92,.74,.78):vec3(.56,.44,.62)):(mx+d*.12<0.?vec3(.36,.22,.42):vec3(.22,.14,.33)); c=mix(vec3(.78,.35,.38),c,smoothstep(.46,.68,y)); } return c; }
void ink(){ ivec2 p=ivec2(gl_FragCoord.xy); vec3 c=texelFetch(uA,p,0).rgb; vec4 N=texelFetch(uN,p,0); float d=z(p); bool bg=d>=2.*uR*(uNF.y>0.?.995:.9999); vec3 n=N.xyz*2.-1.;
  if(bg) c=uHz.w>0.&&v.y<uHz.w+.004?uHz.rgb:uSkyOn>0.?sky(gl_FragCoord.xy):uHz.rgb;
  else { float th=uNF.y>0.?uThr*(1.+d*.05+d*d*.003):uThr,e=0.; float zs[4]; for(int i=0;i<4;i++){ ivec2 q=p+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0); zs[i]=z(q); vec3 w=texelFetch(uN,q,0).xyz*2.-1.; if(dot(n,w)<.72&&zs[i]-d<th*3.) e=max(e,uNF.y>0.?smoothstep(90.,30.,d)*.8:.8); }
    // a real step in depth, not a slanted surface
    float a=abs(zs[0]+zs[1]-2.*d),b=abs(zs[2]+zs[3]-2.*d); if(max(a,b)>th&&max(max(zs[0],zs[1]),max(zs[2],zs[3]))-d>th*.6) e=1.; c=mix(c,vec3(.075,.075,.09),e*(N.a>.5?.75:.92)); }
  c+=texture(uG,v).rgb*(uInk>1.?.55:0.); vec2 w=v-vec2(.42,.62); c*=1.-dot(w,w)*.34; c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.06); c+=uFlash; o=vec4(c,1.); }
void main(){ if(uInk>0.){ ink(); return; } ivec2 p=ivec2(gl_FragCoord.xy); vec3 c=texelFetch(uA,p,0).rgb; vec4 N=texelFetch(uN,p,0); if(uHD>0.){ vec3 s=vec3(0.),lo=c,hi=c; for(int i=0;i<4;i++){ vec3 q=texelFetch(uA,clamp(p+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0),ivec2(0),ivec2(uRes)-1),0).rgb; s+=q; lo=min(lo,q); hi=max(hi,q); } float w=smoothstep(.08,.35,dot(hi-lo,vec3(.34))); c=mix(c,s*.25,w*.5); } float d=z(p),th=uNF.y>0.?uThr*(1.+d*.05+d*d*.003):uThr; bool bg=d>=2.*uR*(uNF.y>0.?.995:.9999);
  if(bg) c=uHz.w>0.&&v.y<uHz.w+.004?uHz.rgb:uSkyOn>0.?sky(gl_FragCoord.xy):vec3(.03,.05,.08);
  else { float e=0.,k=0.; vec3 n=N.xyz*2.-1.; for(int i=0;i<4;i++){ ivec2 q=p+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0); float D=z(q)-d; e=max(e,D); if(abs(D)<th*.6){ vec3 w=texelFetch(uN,q,0).xyz*2.-1.; if(dot(n,w)<.8&&n.y>w.y+.2) k=1.; } }
    if(N.a<.5){ if(e>th) c*=uHD>0.?.5:.34; else if(k>0.) c=c*(uHD>0.?1.16:1.3)+.02; } }
  c+=texture(uG,v).rgb*1.05; if(uRain>0.){ vec2 q=vec2(p.x+p.y/3,p.y); float r=h(vec2(q.x,7.)); float y=fract(q.y/uRes.y*1.6+uT*(2.2+r)+r*9.); if(r>.9&&y<.09) c=mix(c,vec3(.6,.76,.82),.4); }
  c=pow(max(c,0.),vec3(.92)); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.16); vec2 w=v-.5; c*=1.-dot(w,w)*.55; c+=uFlash;
  if(uHD>0.){ o=vec4(c+bay(p)/255.,1.); return; } float L=13.; o=vec4(floor(c*L+.5+bay(p)*.5)/L,1.); }`;

  let P = {}, T = null, W = 0, H = 0, blank; const SH = 2048; let hd = 0, quality = 1, ema = 16, seen = 0, last = 0, lastHost = null;
  function prog(v, f) { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(x)); g.attachShader(p, x); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; return { p, u: n => n in u ? u[n] : (u[n] = g.getUniformLocation(p, n)) }; }
  function tex(w, h, depth, soft) { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); if (depth) g.texImage2D(g.TEXTURE_2D, 0, g.DEPTH_COMPONENT24, w, h, 0, g.DEPTH_COMPONENT, g.UNSIGNED_INT, null); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, soft ? g.LINEAR : g.NEAREST], [g.TEXTURE_MAG_FILTER, soft ? g.LINEAR : g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }
  function fbo(cs, z) { const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); cs.forEach((c, i) => g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, c, 0)); if (z) g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, z, 0); g.drawBuffers(cs.length ? cs.map((c, i) => g.COLOR_ATTACHMENT0 + i) : [g.NONE]); return { f, cs, z }; }
  const free = o => { o.cs.forEach(c => g.deleteTexture(c)); if (o.z) g.deleteTexture(o.z); g.deleteFramebuffer(o.f); };
  let shadow;
  function init() { P.main = prog(VS, FS.replace('precision', '#define CUT\nprecision')); P.hd = prog(VS, FS); P.depth = prog(VS, DF); P.blur = prog(QV, BF); P.post = prog(QV, PF); shadow = fbo([], tex(SH, SH, true)); blank = g.createVertexArray(); g.enable(g.DEPTH_TEST); }
  const glow = () => hd ? 4 : 2;
  function size(w, h) {
    if (w === W && h === H) return; W = w; H = h; canvas.width = w; canvas.height = h; if (T) [T.ref, T.main, T.b1, T.b2].forEach(free);
    const w2 = Math.max(1, Math.floor(w / glow())), h2 = Math.max(1, Math.floor(h / glow())); const rw = hd ? w >> 1 : w, rh = hd ? h >> 1 : h; T = { rw, rh, ref: fbo([tex(rw, rh, false, !!hd), tex(rw, rh)], tex(rw, rh, true)), main: fbo([tex(w, h), tex(w, h)], tex(w, h, true)), b1: fbo([tex(w2, h2, false, true)]), b2: fbo([tex(w2, h2, false, true)]) };
  }
  const old = {}; let tick = 0;
  const bind = (i, t) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); };
  // Which lights reach each patch of ground: a 32 by 32 grid, up to 16 lights a cell, strongest first.
  let gridT = null; const cells = new Uint8Array(32 * 32 * 16);
  function lights(s, np, u, done) {
    const half = Math.max(s.cam.span || 400, 60), cs = half * 2 / 32, x0 = s.at[0] - half, z0 = s.at[2] - half; g.uniform4f(u('uCell'), x0, z0, cs, 0); if (done) return; cells.fill(255);
    for (let gz = 0; gz < 32; gz++) for (let gx = 0; gx < 32; gx++) {
      const x = x0 + (gx + .5) * cs, z = z0 + (gz + .5) * cs, hit = [];
      for (let i = 0; i < np; i++) { const q = s.points[i], dx = gx === 0 && q[0] < x || gx === 31 && q[0] > x ? 0 : Math.max(0, Math.abs(q[0] - x) - cs / 2), dz = gz === 0 && q[2] < z || gz === 31 && q[2] > z ? 0 : Math.max(0, Math.abs(q[2] - z) - cs / 2), k = 1 - (dx * dx + dz * dz) / (q[3] * q[3]); if (k > 0) hit.push([k * k * (q[5] || 1), i]); }
      if (hit.length > 16) hit.sort((a, b) => b[0] - a[0]); for (let j = 0; j < Math.min(16, hit.length); j++) cells[(gz * 32 + gx) * 16 + j] = hit[j][1];
    }
    g.activeTexture(g.TEXTURE5); if (!gridT) { gridT = g.createTexture(); g.bindTexture(g.TEXTURE_2D, gridT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST); }
    g.bindTexture(g.TEXTURE_2D, gridT); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8UI, 128, 32, 0, g.RGBA_INTEGER, g.UNSIGNED_BYTE, cells);
  }
  // s: { cam, sun, items: [[mesh, matrix]], points, spots, sky, ... } draws one frame.
  function draw(s) {
    if (!P.main) init(); let vp, flip = false; const sd = s.sunDir, zoom = s.cam.vp[5], keep = hd && s.lazy && old.T === T && Math.abs(old.zoom / zoom - 1) < .004; old.T = T; old.zoom = zoom; tick++; const newSun = !keep || tick % 3 === 0, newRef = !keep || tick % 3 === 1; const run = () => { const RX = Math.hypot(vp[0], vp[4], vp[8]), RY = Math.hypot(vp[1], vp[5], vp[9]); for (const [m, M] of s.items) if (m.n) {
      // Small things off the screen are skipped whole, big ones square by square.
      if (m.R) { const Q = m.R * Math.hypot(M[0], M[1], M[2]), Y = flip ? -M[13] : M[13], O = vp[3] * M[12] + vp[7] * Y + vp[11] * M[14] + vp[15]; if (O < -Q || Math.abs(vp[0] * M[12] + vp[4] * Y + vp[8] * M[14] + vp[12]) > Math.max(O, 0) + Q * (RX + 1) || Math.abs(vp[1] * M[12] + vp[5] * Y + vp[9] * M[14] + vp[13]) > Math.max(O, 0) + Q * (RY + 1)) continue; }
      for (let i = 0; i < 4; i++) g.vertexAttrib4f(4 + i, M[i * 4], M[i * 4 + 1], M[i * 4 + 2], M[i * 4 + 3]); g.bindVertexArray(m.vao); if (!m.parts) { g.drawArrays(g.TRIANGLES, 0, m.n); continue; }
      let from = -1, n = 0; const rx = Math.hypot(vp[0], vp[4], vp[8]), ry = Math.hypot(vp[1], vp[5], vp[9]), flush = () => { if (n) g.drawArrays(g.TRIANGLES, from, n); n = 0; };
      for (const [f, c, x, y, z, r] of m.parts) { const Y = flip ? -y : y; if (Math.abs(vp[0] * x + vp[4] * Y + vp[8] * z + vp[12]) > 1 + r * rx || Math.abs(vp[1] * x + vp[5] * Y + vp[9] * z + vp[13]) > 1 + r * ry) continue; if (n && from + n === f) n += c; else { flush(); from = f; n = c; } } flush(); } };
    const depth = (m, mir, cut) => { const d = P.depth; g.useProgram(d.p); g.uniform4fv(d.u('uF'), cut || [0, 0, 0, 0]); g.uniformMatrix4fv(d.u('uVP'), false, m); g.uniform1f(d.u('uMir'), mir); g.uniform1f(d.u('uT'), s.t); g.uniform1f(d.u('uCheer'), s.cheer || 0); };
    // Shadow map, from the sun
    bind(0, null); bind(1, null); g.bindFramebuffer(g.FRAMEBUFFER, shadow.f); g.viewport(0, 0, SH, SH); if (newSun) g.clear(g.DEPTH_BUFFER_BIT); const sun = newSun ? old.sun = camera(s.at[0], 0, s.at[2], Math.atan2(sd[0], sd[2]), Math.asin(sd[1]), s.shade, s.shade, s.shade * 3) : old.sun; vp = sun.vp;
    if (newSun) { depth(sun.vp, 0); g.colorMask(false, false, false, false); run(); g.colorMask(true, true, true, true); } vp = s.cam.vp;
    const np = Math.min(64, s.points.length), ns = Math.min(10, s.spots.length), A = new Float32Array(256), B = new Float32Array(256), C = new Float32Array(40), D = new Float32Array(40);
    for (let i = 0; i < np; i++) { const q = s.points[i]; A.set([q[0], q[1], q[2], q[3]], i * 4); const c = col(q[4]), k = q[5] || 1; B.set([c[0] * k, c[1] * k, c[2] * k, 0], i * 4); } for (let i = 0; i < ns; i++) { C.set(s.spots[i].slice(0, 4), i * 4); D.set(s.spots[i].slice(4, 8), i * 4); }
    let gridded = false; const setup = ({ p, u }, mir) => { g.useProgram(p); g.uniform4fv(u('uF'), s.cut || [0, 0, 0, 0]); g.uniform1i(u('uSh'), 0); g.uniform1i(u('uRef'), 1); g.uniform1f(u('uT'), s.t); g.uniform1f(u('uCheer'), s.cheer || 0); g.uniform1f(u('uMir'), mir);
    g.uniform4fv(u('uP'), A); g.uniform4fv(u('uPC'), B); g.uniform4fv(u('uS'), C); g.uniform4fv(u('uSD'), D); g.uniform1i(u('uNP'), np); g.uniform1i(u('uNS'), ns);
    g.uniformMatrix4fv(u('uSVP'), false, sun.vp); g.uniformMatrix4fv(u('uVP'), false, s.cam.vp); g.uniform3fv(u('uV'), s.cam.view); g.uniform4f(u('uEye'), ...(s.cam.eye || [0, 0, 0]), s.cam.eye ? s.fogEnd || 200 : 0); g.uniform4f(u('uFog'), ...(s.fog || [0, 0, 0]), s.fogFrom || 80); g.uniform3fv(u('uSun'), sd); g.uniform3fv(u('uSunC'), s.sunCol); g.uniform3fv(u('uSky'), s.amb); g.uniform3fv(u('uGnd'), s.gnd);
    g.uniform1f(u('uInk'), s.ink || 0); g.uniform3fv(u('uShd'), s.shd || [.4, .38, .46]); g.uniform1f(u('uHD'), hd); g.uniform1f(u('uWet'), s.wet); g.uniform1f(u('uTex'), s.tex); g.uniform1f(u('uRain'), s.rain ? 1 : 0); g.uniform2f(u('uRes'), W, H); bind(0, shadow.z); g.uniform1i(u('uGrid'), 5); if (hd) lights(s, np, u, gridded); gridded = true; };
    const wipe = (f, c) => { g.bindFramebuffer(g.FRAMEBUFFER, f.f); g.clearBufferfv(g.COLOR, 0, c); g.clearBufferfv(g.COLOR, 1, [.5, .5, .5, 0]); g.clear(g.DEPTH_BUFFER_BIT); };
    if (newRef && !s.ink) { flip = true; bind(1, null); wipe(T.ref, s.refl); setup(P.main, 1); g.viewport(0, 0, T.rw, T.rh); run(); flip = false; }
    wipe(T.main, [0, 0, 0, 1]); g.viewport(0, 0, W, H);
    if (!hd) { setup(P.main, 0); bind(1, T.ref.cs[0]); run(); }
    else {
      // Depth first, so only visible surfaces pay for lighting. Then see-through spray on top.
      const all = s.items, soft = s.soft; s.items = soft ? all.slice(0, -1) : all;
      depth(s.cam.vp, 0, s.cut); g.colorMask(false, false, false, false); run(); g.colorMask(true, true, true, true); g.depthMask(false);
      setup(P.hd, 0); bind(1, T.ref.cs[0]); g.depthFunc(g.LEQUAL); run(); g.depthMask(false);
      if (soft) { s.items = all.slice(-1); g.drawBuffers([g.COLOR_ATTACHMENT0, g.NONE]); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); run(); g.disable(g.BLEND); g.drawBuffers([g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1]); }
      s.items = all; g.depthMask(true); g.depthFunc(g.LESS);
    }
    // Glow, then the pixel pass
    g.disable(g.DEPTH_TEST); g.bindVertexArray(blank); const b = P.blur, w2 = Math.max(1, Math.floor(W / glow())), h2 = Math.max(1, Math.floor(H / glow())); g.useProgram(b.p); g.uniform1i(b.u('uA'), 0); g.uniform1i(b.u('uB'), 1); g.viewport(0, 0, w2, h2);
    g.bindFramebuffer(g.FRAMEBUFFER, T.b1.f); bind(0, T.main.cs[0]); bind(1, T.main.cs[1]); g.uniform1f(b.u('uFirst'), 1); g.uniform2f(b.u('uD'), 1.6 / w2, 0); g.drawArrays(g.TRIANGLES, 0, 3);
    g.bindFramebuffer(g.FRAMEBUFFER, T.b2.f); bind(1, null); bind(0, T.b1.cs[0]); g.uniform1f(b.u('uFirst'), 0); g.uniform2f(b.u('uD'), 0, 1.6 / h2); g.drawArrays(g.TRIANGLES, 0, 3);
    const q = P.post; g.useProgram(q.p); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); [['uA', T.main.cs[0]], ['uN', T.main.cs[1]], ['uG', T.b2.cs[0]], ['uZ', T.main.z]].forEach(([n, t], i) => { bind(i, t); g.uniform1i(q.u(n), i); });
    g.uniform2f(q.u('uRes'), W, H); g.uniform1f(q.u('uHD'), hd); g.uniform1f(q.u('uInk'), s.ink || 0); g.uniform1f(q.u('uThr'), s.edge); g.uniform1f(q.u('uR'), s.cam.R); g.uniform2f(q.u('uNF'), ...(s.cam.nf || [0, 0])); g.uniform4f(q.u('uHz'), ...(s.fog || [0, 0, 0]), s.cam.nf ? s.cam.vp[1] / s.cam.vp[3] * .5 + .5 : 0); g.uniform1f(q.u('uSkyOn'), s.sky ? 1 : 0); g.uniform1f(q.u('uPan'), s.pan || 0); g.uniform1f(q.u('uT'), s.t); g.uniform1f(q.u('uRain'), s.rain ? 1 : 0); g.uniform1f(q.u('uFlash'), s.flash || 0); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.DEPTH_TEST);
  }
  // Move the one shared canvas into a host element and match its size. Returns the pixel grid.
  // rows = 0 draws sharp, near screen resolution, and steps down if this computer can't keep up.
  function fit(host, rows, ss) {
    if (canvas.parentNode !== host) host.prepend(canvas); const w = host.clientWidth || 2, h = host.clientHeight || 2; let px;
    if (rows) px = Math.max(2, Math.round(h / rows));
    else {
      const now = performance.now(), gap = now - last; last = now; if (host !== lastHost) { lastHost = host; seen = 0; ema = 16; } else if (gap < 120) { ema += (gap - ema) * .06; if (++seen > 70 && ema > 22 && quality > .65) { quality -= .2; seen = 0; ema = 16; } }
      px = 1 / (ss ? Math.max(1, Math.min(2, ss * Math.max(1, devicePixelRatio || 1)) * quality) : Math.min(1.5, Math.max(1, devicePixelRatio || 1)) * quality);
    }
    const sharp = rows ? 0 : 1; if (sharp !== hd) { hd = sharp; W = 0; } size(Math.ceil(w / px), Math.ceil(h / px));
    canvas.style.imageRendering = hd ? 'auto' : 'pixelated'; canvas.style.width = W * px + 'px'; canvas.style.height = H * px + 'px'; return { w: W, h: H, px, W: w, H: h };
  }
  return { ok: !!g, FONT, Mesh, place, spin, camera, chase, draw, fit, col };
})();
