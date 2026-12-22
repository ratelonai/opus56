/* ------------------------------------------------------------------ WebGL2 motoru ------------------------------------------------------------------ */
function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('WebGL2 yok');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('Yarım duyarlıklı tuval yok');
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic'), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';

  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  };
  const P = { shadow: program(VS_SHADOW, FS_SHADOW), room: program(VS_FULL, FS_ROOM), paper: program(VS_PAPER, FS_PAPER), can: program(VS_CAN, FS_CAN), fog: program(VS_FULL, FS_FOG), down: program(VS_FULL, FS_DOWN), up: program(VS_FULL, FS_UP), fin: program(VS_FULL, FS_FINAL) };

  const MS = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), RGBA16F = gl.RGBA16F;
  const tex = (w, h, ifmt, type, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const lv = mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; gl.texStorage2D(gl.TEXTURE_2D, lv, ifmt, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (mip && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
  const target = (w, h, ifmt, mip) => { const t = tex(w, h, ifmt, 0, mip), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const msTarget = (w, h, ifmt, depth) => { const f = gl.createFramebuffer(), r = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, MS, ifmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r); let d = null; if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, MS, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { f, r, d, w, h }; };
  const kill = o => { if (!o) return; if (o.t) gl.deleteTexture(o.t); if (o.r) gl.deleteRenderbuffer(o.r); if (o.d) gl.deleteRenderbuffer(o.d); gl.deleteFramebuffer(o.f); };

  // gölge haritaları: duvar ve zemin düzlemlerinin kendisi. Dört kanal = dört lamba.
  const WALL = { c: [1.3, 2.8], h: [5.6, 2.8], px: 300 }, WW = Math.round(WALL.h[0] * 2 * WALL.px), WH = Math.round(WALL.h[1] * 2 * WALL.px);
  const FLOOR = { c: [0, 4], h: [7, 4], w: 1792, hh: 1024 };
  const wallMS = msTarget(WW, WH, gl.RGBA8), wall = target(WW, WH, gl.RGBA8, true), floorT = target(FLOOR.w, FLOOR.hh, gl.RGBA8, true);

  // kâğıtlar
  const vao = gl.createVertexArray(), vbo = gl.createBuffer(); let count = 0;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
  const setPapers = pk => { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, pk.data, gl.STATIC_DRAW); count = pk.count; };

  // spot
  const mesh = []; const N = 36, push = (...v) => mesh.push(...v);
  const lathe = (prof, m, off = [0, 0, 0], axisY = false) => { for (let k = 0; k < prof.length - 1; k++) { const [r0, z0] = prof[k], [r1, z1] = prof[k + 1], l = Math.hypot(r1 - r0, z1 - z0), nr = (z1 - z0) / l, nz = -(r1 - r0) / l; for (let i = 0; i < N; i++) { const a = i / N * 6.28318, b = (i + 1) / N * 6.28318, V = (r, z, t) => { const x = Math.cos(t) * r, y = Math.sin(t) * r, nx = Math.cos(t) * nr, ny = Math.sin(t) * nr; axisY ? push(x + off[0], z + off[1], y + off[2], nx, nz, ny, m) : push(x + off[0], y + off[1], z + off[2], nx, ny, nz, m); }; V(r0, z0, a); V(r1, z1, a); V(r1, z1, b); V(r0, z0, a); V(r1, z1, b); V(r0, z0, b); } } };
  lathe([[0, -0.34], [0.05, -0.335], [0.078, -0.31], [0.088, -0.27], [0.088, -0.20], [0.112, -0.17], [0.118, 0.03], [0.128, 0.035], [0.128, 0.05], [0.112, 0.05], [0.108, 0.0]], 0);
  for (const z of [-0.29, -0.265, -0.24]) lathe([[0.088, z], [0.097, z + 0.002], [0.097, z + 0.009], [0.088, z + 0.011]], 0);
  lathe([[0.0, 0.0], [0.035, 0], [0.07, 0], [0.106, 0]], 1);
  lathe([[0.006, 0.12], [0.006, 12]], 2, [0, 0, 0], true);
  lathe([[0.02, 0.105], [0.024, 0.15], [0.014, 0.2]], 2, [0, 0, 0], true);
  const canV = gl.createVertexArray(), canB = gl.createBuffer(), canN = mesh.length / 7; gl.bindVertexArray(canV); gl.bindBuffer(gl.ARRAY_BUFFER, canB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
  const empty = gl.createVertexArray();

  let W = 0, H = 0, ms, hdr, fog, bloom = [];
  function resize(w, h) {
    if (w === W && h === H) return; W = w; H = h; canvas.width = w; canvas.height = h; kill(ms); kill(hdr); kill(fog); bloom.forEach(kill); bloom = [];
    ms = msTarget(w, h, RGBA16F, true); hdr = target(w, h, RGBA16F); fog = target(Math.ceil(w / 3), Math.ceil(h / 3), RGBA16F);
    let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && Math.min(a, b) > 6; i++) { bloom.push(target(a, b, RGBA16F)); a >>= 1; b >>= 1; }
  }

  const flat = a => a.flat(), HOMEF = flat(HOME);
  const poseU = (u, s) => { gl.uniform3fv(u.uHome, HOMEF); gl.uniform1i(u.uFrom, s.from); gl.uniform1i(u.uTo, s.to); gl.uniform1f(u.uS, s.s); gl.uniform1f(u.uTime, s.time); gl.uniform1f(u.uHold, s.hold); gl.uniform1f(u.uMorph, s.morph); };
  const lightU = (u, s) => { gl.uniform3fv(u.uLampP, flat(s.lamps)); gl.uniform3fv(u.uLampC, flat(LAMP_RGB)); gl.uniform4fv(u.uLampI, s.power); gl.uniform4f(u.uWallR, ...WALL.c, ...WALL.h); if (u.uFloorR) gl.uniform4f(u.uFloorR, ...FLOOR.c, ...FLOOR.h); gl.uniform3fv(u.uAim, PIC.c); if (u.uWork) gl.uniform1f(u.uWork, s.work); if (u.uTime) gl.uniform1f(u.uTime, s.time); gl.uniform1i(u.uWallMap, 0); if (u.uFloorMap) gl.uniform1i(u.uFloorMap, 1); };
  const bindTex = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
  const full = (pr, dst) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : H); gl.useProgram(pr.p); gl.bindVertexArray(empty); };

  function shadows(s) {
    const pr = P.shadow; gl.useProgram(pr.p); poseU(pr.u, s); gl.bindVertexArray(vao); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clearColor(1, 1, 1, 1);
    for (const plane of [0, 1]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, plane ? floorT.f : wallMS.f); gl.viewport(0, 0, plane ? FLOOR.w : WW, plane ? FLOOR.hh : WH); gl.colorMask(true, true, true, true); gl.clear(gl.COLOR_BUFFER_BIT);
      const R = plane ? FLOOR : WALL; gl.uniform4f(pr.u.uRegion, ...R.c, ...R.h); gl.uniform1i(pr.u.uPlane, plane);
      for (let i = 0; i < 4; i++) { if (s.power[i] <= 0) continue; gl.colorMask(i === 0, i === 1, i === 2, i === 3); gl.uniform3fv(pr.u.uLamp, s.lamps[i]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); }
      gl.colorMask(true, true, true, true);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, wallMS.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, wall.f); gl.blitFramebuffer(0, 0, WW, WH, 0, 0, WW, WH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    bindTex(0, wall.t); gl.generateMipmap(gl.TEXTURE_2D); bindTex(1, floorT.t); gl.generateMipmap(gl.TEXTURE_2D);
  }

  function frame(s) {
    shadows(s);
    const c = s.cam, camU = u => { gl.uniform3fv(u.uCam, c.pos); if (u.uR) { gl.uniform3fv(u.uR, c.r); gl.uniform3fv(u.uU, c.u); gl.uniform3fv(u.uF, c.f); gl.uniform2f(u.uTan, c.tx, c.ty); } };
    bindTex(0, wall.t); bindTex(1, floorT.t);
    full(P.room, ms); gl.clearDepth(1); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); lightU(P.room.u, s); camU(P.room.u); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(P.can.p); gl.bindVertexArray(canV); { const u = P.can.u; gl.uniformMatrix4fv(u.uVP, false, c.vp); gl.uniform3fv(u.uCam, c.pos); let wc = [0, 0, 0]; for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) wc[k] += LAMP_RGB[i][k] * s.power[i]; gl.uniform3fv(u.uWallC, wc); gl.uniform1f(u.uGhost, 0);
      for (let i = 0; i < 4; i++) { if (s.hideLamp === i) continue; const ax = V.sub(PIC.c, s.lamps[i]); gl.uniform3fv(u.uPos, s.lamps[i]); gl.uniform3fv(u.uAx, ax); gl.uniform3fv(u.uCol, LAMP_RGB[i]); gl.uniform3fv(u.uTint, LAMP_RGB[i]); gl.uniform1f(u.uOn, s.power[i]); gl.uniform1f(u.uHot, s.hot[i]); gl.drawArrays(gl.TRIANGLES, 0, canN); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      for (let i = 0; i < 4; i++) { if (s.ghost[i] < 0.01) continue; gl.uniform1f(u.uGhost, s.ghost[i]); gl.uniform3fv(u.uTint, LAMP_RGB[i]); gl.uniform3fv(u.uPos, HOME[i]); gl.uniform3fv(u.uAx, V.sub(PIC.c, HOME[i])); gl.drawArrays(gl.TRIANGLES, 0, N * 6 * 10); }
      gl.disable(gl.BLEND); gl.depthMask(true); }
    gl.useProgram(P.paper.p); gl.bindVertexArray(vao); poseU(P.paper.u, s); lightU(P.paper.u, s); gl.uniformMatrix4fv(P.paper.u.uVP, false, c.vp); gl.uniform3fv(P.paper.u.uCam, c.pos); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, hdr.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    full(P.fog, fog); lightU(P.fog.u, s); camU(P.fog.u); gl.uniform1f(P.fog.u.uSettled, s.settled); gl.drawArrays(gl.TRIANGLES, 0, 3);
    bindTex(0, hdr.t); let src = hdr;
    bloom.forEach((b, i) => { full(P.down, b); bindTex(0, src.t); gl.uniform1i(P.down.u.uT, 0); gl.uniform2f(P.down.u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(P.down.u.uFirst, i === 0 ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); src = b; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = bloom.length - 1; i > 0; i--) { full(P.up, bloom[i - 1]); bindTex(0, bloom[i].t); gl.uniform1i(P.up.u.uT, 0); gl.uniform2f(P.up.u.uPx, 1 / bloom[i].w, 1 / bloom[i].h); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
    full(P.fin, null); bindTex(0, hdr.t); bindTex(1, bloom[0].t); bindTex(2, fog.t); const u = P.fin.u; gl.uniform1i(u.uT, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uV, 2); gl.uniform2f(u.uVPx, 1 / fog.w, 1 / fog.h); gl.uniform1f(u.uTime, s.time); gl.uniform1f(u.uFade, s.fade); gl.uniform1f(u.uAspect, W / H); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* Ölçüm: duvardaki gerçek gölgeyi geri oku. (x0,y1) sol üst, metre; çıktı gw x gh x 4, 1 = aydınlık */
  function readWall(s, x0, y1, w, h, gw, gh) {
    shadows(s); gl.bindFramebuffer(gl.FRAMEBUFFER, wall.f);
    const X = Math.round((x0 - WALL.c[0] + WALL.h[0]) * WALL.px), Y = Math.round((y1 - h - WALL.c[1] + WALL.h[1]) * WALL.px), pw = Math.round(w * WALL.px), ph = Math.round(h * WALL.px), b = new Uint8Array(pw * ph * 4);
    gl.readPixels(X, Y, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, b); const o = [0, 1, 2, 3].map(() => new Float32Array(gw * gh)), n = new Float32Array(gw * gh);
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const i = Math.floor((ph - 1 - y) / ph * gh) * gw + Math.floor(x / pw * gw), j = (y * pw + x) * 4; n[i]++; for (let k = 0; k < 4; k++) o[k][i] += b[j + k] / 255; }
    for (const a of o) for (let i = 0; i < a.length; i++) a[i] /= n[i]; return o;
  }
  return { gl, gpu, resize, setPapers, frame, readWall, finish: () => { const px = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }, get count() { return count; }, get size() { return [W, H]; } };
}
