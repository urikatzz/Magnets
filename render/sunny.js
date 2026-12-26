/*
 * Contact shadows, haze, glow and film colours, taken from Tanks of Empires
 * (github.com/urikatzz/TanksOfEmpiresWebOnline, src/render/AmbientOcclusion.js and passes.js).
 * MIT License, Copyright (c) 2026 urikatzz. Permission is granted, free of charge, to use, copy, modify and
 * distribute it, provided this notice is kept. It is provided "as is", without warranty of any kind.
 * The sky in sky.js is from Poly Haven (polyhaven.com), CC0. Weather and night were left out: here it is always sunny.
 */
window.sunnyPasses=(THREE,{FullScreenQuad,Pass,RenderPass,UnrealBloomPass})=>{
const SunShafts=null;

const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }';
const DEPTH = `uniform highp sampler2D tDepth; uniform vec2 uClip; float linear(float d){ return uClip.x*uClip.y/(uClip.y-d*(uClip.y-uClip.x)); }`;

/**
 * Darkens creases and the ground right under things, where little of the sky can be seen. For every
 * pixel it walks outwards in a few directions, measures how high the horizon rises on both sides,
 * and keeps the share of sky left between (GTAO). Works from the depth of the finished scene, so
 * nothing has to be drawn twice.
 */
class AmbientOcclusion {
  constructor(camera) {
    this.camera = camera; const target = () => new THREE.WebGLRenderTarget(4, 4, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false }); // occlusion, distance
    this.a = target(); this.b = target();
    this.trace = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { tDepth: { value: null }, uClip: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() } }, vertexShader: VERT,
      fragmentShader: `varying vec2 vUv; uniform vec2 uTan; uniform vec2 uSize; ${DEPTH}
        const float REACH=1.15; const int WAYS=3, STEPS=4;
        vec3 at(vec2 uv){ float z=linear(texture2D(tDepth,uv).r); return vec3((uv*2.-1.)*uTan*z,-z); }
        void main(){
          vec3 p=at(vUv); vec2 e=1./uSize; if(-p.z>uClip.y*.95){ gl_FragColor=vec4(1.,-p.z,0.,1.); return; }
          // Of the two neighbours on each side, trust the one on the same surface.
          vec2 g2=e*2.; vec3 r=at(vUv+vec2(g2.x,0.))-p, l=p-at(vUv-vec2(g2.x,0.)), u=at(vUv+vec2(0.,g2.y))-p, d=p-at(vUv-vec2(0.,g2.y));
          vec3 n=cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d), v=normalize(-p); float size=length(n); n=size>0.?n/size:v;
          float spin=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), jump=fract(spin*7.13+.37), sum=0., px=REACH/(-p.z*2.*uTan.y);
          for(int i=0;i<WAYS;i++){
            float a=(float(i)+spin)*3.14159265/float(WAYS); vec2 w=vec2(cos(a),sin(a)); vec3 dir=vec3(w,0.), ax=normalize(cross(dir,v)), t=cross(v,ax), np=n-ax*dot(n,ax); float ln=max(length(np),1e-4);
            float g=ln>1e-4?atan(dot(np,t),dot(np,v)):0.; vec2 hz=vec2(-1.);
            for(int j=0;j<STEPS;j++){ float q=(float(j)+jump)/float(STEPS); vec2 o=w*vec2(uTan.y/uTan.x,1.)*px*(q*q+.02);
              vec3 f=at(vUv+o)-p, k=at(vUv-o)-p; f-=n*.035*(1.+.06*-p.z); k-=n*.035*(1.+.06*-p.z); float lf=length(f), lk=length(k);
              hz.x=max(hz.x,mix(-1.,dot(f,v)/lf,smoothstep(REACH*1.6,REACH*.5,lf))); hz.y=max(hz.y,mix(-1.,dot(k,v)/lk,smoothstep(REACH*1.6,REACH*.5,lk))); }
            float h1=g+min(acos(clamp(hz.x,-1.,1.))-g,1.5708), h2=g+max(-acos(clamp(hz.y,-1.,1.))-g,-1.5708);
            sum+=ln*.25*(-cos(2.*h1-g)+cos(g)+2.*h1*sin(g)-cos(2.*h2-g)+cos(g)+2.*h2*sin(g)); }
          gl_FragColor=vec4(clamp(sum/float(WAYS),0.,1.),-p.z,0.,1.); }` });
    // Averages out the grain, but never across the outline of something nearer or further.
    this.soften = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { tMap: { value: null }, uStep: { value: new THREE.Vector2() } }, vertexShader: VERT,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uStep;
        void main(){ vec2 c=texture2D(tMap,vUv).rg; float s=c.r, w=1.;
          for(int i=1;i<=3;i++) for(int k=-1;k<=1;k+=2){ vec2 q=texture2D(tMap,vUv+uStep*float(i*k)).rg; float x=max(0.,1.-abs(q.g-c.g)*3.)*(1.-float(i)*.2); s+=q.r*x; w+=x; }
          gl_FragColor=vec4(s/w,c.g,0.,1.); }` });
    this.quad = new FullScreenQuad(this.trace);
  }
  get texture() { return this.a.texture; }
  get materials() { return [this.trace, this.soften]; }
  setSize(w, h) { this.a.setSize(w, h); this.b.setSize(w, h); }

  render(renderer, depth) {
    const c = this.camera, u = this.trace.uniforms, { width: w, height: h } = this.a, tan = Math.tan((c.fov * Math.PI) / 360);
    u.tDepth.value = depth; u.uClip.value.set(c.near, c.far); u.uTan.value.set(tan * c.aspect, tan); u.uSize.value.set(w, h);
    this.draw(renderer, this.trace, this.a);
    const s = this.soften.uniforms; s.tMap.value = this.a.texture; s.uStep.value.set(1 / w, 0); this.draw(renderer, this.soften, this.b);
    s.tMap.value = this.b.texture; s.uStep.value.set(0, 1 / h); this.draw(renderer, this.soften, this.a);
  }
  draw(renderer, material, target) { this.quad.material = material; renderer.setRenderTarget(target); this.quad.render(renderer); }
  dispose() { this.a.dispose(); this.b.dispose(); this.trace.dispose(); this.soften.dispose(); this.quad.dispose(); }
}


/**
 * Some graphics chips, mostly in phones, now and then work out a colour that is not a number or is
 * endless. Bloom would smear that one pixel into a black block as large as the screen. The bits are
 * tested, because compilers may drop a plain isnan().
 */
const BROKEN_GLSL = 'bool broken(vec3 c){ return any(equal(floatBitsToUint(c)&uvec3(0x7f800000u),uvec3(0x7f800000u))); }';

/**
 * Draws the scene with smooth edges into a target of its own and hands on a plain copy. Only the
 * scene has edges to smooth: if the composer's own buffers were multisampled, every later
 * full-screen step would pay for it too, which cost more than drawing two hundred tanks.
 *
 * The copy is also where what depends on distance is added: ambient occlusion, haze lying in
 * the low ground, and beams of sunlight.
 */
class SmoothScenePass extends Pass {
  constructor(scene, camera, samples, { occlusion = false, shafts = 0, sun = null, format = { type: THREE.HalfFloatType } } = {}) {
    super(); this.needsSwap = false; this.camera = camera; this.inner = new RenderPass(scene, camera);
    this.target = new THREE.WebGLRenderTarget(4, 4, { ...format, samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
    this.occlusion = occlusion ? new AmbientOcclusion(camera) : null;
    this.shafts = shafts ? new SunShafts(camera, sun, shafts) : null;
    this.haze = new THREE.Color(0xffffff); this.thick = { value: 1 };
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, defines: { ...(occlusion && { OCCLUSION: '' }), ...(shafts && { SHAFTS: '' }) },
      uniforms: { tMap: { value: this.target.texture }, tDepth: { value: this.target.depthTexture }, tDark: { value: this.occlusion?.texture ?? null }, tShafts: { value: this.shafts?.texture ?? null }, uShafts: { value: new THREE.Vector3() }, uHaze: { value: this.haze }, uThick: this.thick, uFade: (this.fade = { value: 20 }), uUnproject: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uAhead: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D tMap, tDark, tShafts; uniform vec3 uShafts; uniform highp sampler2D tDepth; uniform vec3 uHaze, uEye; uniform mat4 uUnproject;
        uniform vec3 uAhead; uniform float uThick, uFade; ${BROKEN_GLSL}
        // A broken pixel borrows its colour from the first sound one nearby.
        vec3 sceneAt(vec2 uv){ vec3 c=texture2D(tMap,uv).rgb; if(!broken(c)) return c; vec2 e=1.5/vec2(textureSize(tMap,0));
          for(int i=0;i<8;i++){ float a=float(i)*.785398; c=texture2D(tMap,uv+e*(i<4?1.:2.)*vec2(cos(a*2.),sin(a*2.))).rgb; if(!broken(c)) return c; } return uHaze; }
        #ifdef OCCLUSION
          // The shade is coarser than the picture. Of the four nearest values, lean on those from the same distance, or outlines get teeth.
          float darkAt(vec2 uv, float z){ vec2 n=vec2(textureSize(tDark,0)), q=uv*n-.5, f=fract(q); ivec2 b=ivec2(floor(q)), m=ivec2(n)-1; float s=0., t=0.;
            for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1); vec2 d=texelFetch(tDark,clamp(b+o,ivec2(0),m),0).rg; vec2 k=mix(1.-f,f,vec2(o)); float x=(k.x*k.y+.001)/(.02+abs(d.g-z)); s+=d.r*x; t+=x; } return s/t; }
        #endif
        void main(){ vec3 c=sceneAt(vUv), plain=c;
          vec4 w=uUnproject*vec4(vec3(vUv,texture2D(tDepth,vUv).r)*2.-1.,1.); w.xyz/=w.w; float far=length(w.xyz-uEye);
          #ifdef OCCLUSION
            // Bright spots are lit by the sun or burn themselves, and lose little when the sky is hidden.
            float a=darkAt(vUv,dot(w.xyz-uEye,uAhead)), l=dot(c,vec3(.3,.59,.11)); a=pow(clamp(a*1.06,0.,1.),1.35); a=mix(a,1.,smoothstep(uFade,uFade*1.5,far)); c*=mix(a,1.,smoothstep(.35,2.2,l)*.75);
          #endif
          float air=1.-exp((-far*.0016-far*.0022*exp(-max(w.y,-1.)*.9))*uThick); c=mix(c,uHaze,air*(.35+.65*smoothstep(0.,.12,dot(c,vec3(.33)))));
          #ifdef SHAFTS
            // Four blurred looks hide the grain. Light mostly strengthens what is there, as a plain veil would wash out dark
            // units. Sand and snow have no room to get brighter, so there the ground between beams steps back a little.
            if(uShafts.x>0.){ vec2 e=1.2/vec2(textureSize(tShafts,0)); vec2 s=.25*(texture2D(tShafts,vUv+e*vec2(.5,1.)).rg+texture2D(tShafts,vUv+e*vec2(-1.,.5)).rg+texture2D(tShafts,vUv+e*vec2(-.5,-1.)).rg+texture2D(tShafts,vUv+e*vec2(1.,-.5)).rg);
              vec3 ray=uShafts*s.r; float l=dot(c,vec3(.3,.59,.11)); c*=1.-.24*(1.-smoothstep(0.,.07,s.r))*min(uShafts.x*.5,1.)*smoothstep(.2,.75,l)*(1.-smoothstep(1.1,1.8,l)); // but not lamps and fire
              c*=1.+ray*3.2+uShafts*s.g*.16; c+=ray*.42; }
          #endif
          gl_FragColor=vec4(broken(c)?plain:c,1.); }` }));
  }
  setSize(w, h) { this.target.setSize(w, h); }
  /** What has to be compiled before the first picture. */
  get materials() { return [this.quad.material, ...(this.occlusion?.materials ?? []), ...(this.shafts ? [this.shafts.material] : [])]; }
  /** Occlusion and beams are soft, so on dense screens they are worked out at the size of a plain one. */
  setSoftSize(w, h) { this.occlusion?.setSize(w, h); this.shafts?.setSize(w, h); }
  render(renderer, writeBuffer, readBuffer, dt, masked) {
    this.inner.render(renderer, null, this.target, dt, masked); this.occlusion?.render(renderer, this.target.depthTexture);
    const u = this.quad.material.uniforms, c = this.camera; u.uUnproject.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); u.uEye.value.setFromMatrixPosition(c.matrixWorld); c.getWorldDirection(u.uAhead.value);
    const s = this.shafts; if (s) { if (s.render(renderer, this.target.depthTexture, u.uUnproject.value)) u.uShafts.value.copy(s.color).multiplyScalar(s.power); else u.uShafts.value.set(0, 0, 0); }
    renderer.setRenderTarget(readBuffer); this.quad.render(renderer);
  }
  dispose() { this.target.depthTexture.dispose(); this.target.dispose(); this.occlusion?.dispose(); this.shafts?.dispose(); this.quad.material.dispose(); this.quad.dispose(); }
}

/** Works out the glow around bright things and keeps it in `glow`, for FinalPass to add. */
class GlowPass extends UnrealBloomPass {
  constructor(strength, radius, threshold, format) {
    super(new THREE.Vector2(4, 4), strength, radius, threshold); this.blendMaterial.visible = false; // or it would be laid over the whole picture in a step of its own
    for (const t of [this.renderTargetBright, ...this.renderTargetsHorizontal, ...this.renderTargetsVertical]) Object.assign(t.texture, format);
  }
  get materials() { return [this.materialHighPassFilter, ...this.separableBlurMaterials, this.compositeMaterial]; }
  get glow() { return this.renderTargetsHorizontal[0].texture; }
}

/**
 * The last step: glow, tone mapping, screen colours and the colour grade (gentle contrast, warm
 * highlights, soft vignette) in one go. Each full-screen step more would read and write every pixel again.
 */
class FinalPass extends Pass {
  constructor(glow = null) {
    super(); this.needsSwap = false;
    this.uniforms = { tDiffuse: { value: null }, tGlow: { value: glow }, toneMappingExposure: { value: 1 }, uHurt: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) } };
    this.quad = new FullScreenQuad(new THREE.RawShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: this.uniforms, defines: glow ? { GLOW: '' } : {},
      vertexShader: 'precision highp float; attribute vec3 position; attribute vec2 uv; varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `precision highp float; uniform sampler2D tDiffuse, tGlow; uniform float uHurt; uniform vec3 uTint; varying vec2 vUv;
        #include <tonemapping_pars_fragment>
        #include <colorspace_pars_fragment>
        void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb;
          #ifdef GLOW
            c+=texture2D(tGlow,vUv).rgb;
          #endif
          c=sRGBTransferOETF(vec4(ACESFilmicToneMapping(c),1.)).rgb; float l=dot(c,vec3(.3,.59,.11));
          c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*c),.22); c*=mix(vec3(.96,.99,1.04),vec3(1.03,1.,.96),smoothstep(.15,.8,l))*uTint;
          vec2 q=vUv-.5; float v=smoothstep(.95,.35,length(q*vec2(1.05,1.15))); c*=mix(.76,1.,v); c=mix(c,vec3(.75,.1,.05),uHurt*(1.-v)*.5);
          gl_FragColor=vec4(c,1.); }` }));
  }
  get materials() { return [this.quad.material]; }
  render(renderer, writeBuffer, readBuffer) { this.uniforms.tDiffuse.value = readBuffer.texture; this.uniforms.toneMappingExposure.value = renderer.toneMappingExposure; renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer); }
  dispose() { this.quad.material.dispose(); this.quad.dispose(); }
}

/* The "day" light of the meadow, from biomes.js. */
const DAY={sun:0xffe6c0,sunPower:4.2,sky:0xc4d6e8,bounce:0x8d8676,fill:.55,ambient:.85,haze:0xa9b7bd,sunDir:[-.62,.86,.3]};
return{SmoothScenePass,GlowPass,FinalPass,DAY}};
