const VERTEX_SHADER_SOURCE = `#version 300 es
precision highp float;

in vec2 a_position;
in vec2 a_texCoord;
out vec2 v_uv;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_uv = vec2(a_texCoord.x, 1.0 - a_texCoord.y);
}
`;

const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision highp float;

uniform sampler2D u_texture;
uniform vec2 u_texelSize;
uniform float u_split;
uniform float u_sharpen;
uniform float u_contrast;
uniform float u_vibrance;
uniform float u_horizontalGlow;
uniform float u_glowRange;

in vec2 v_uv;
out vec4 outColor;

float luminance(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec3 applyEnhancement(vec2 uv, vec3 baseColor) {
  // 1. Unsharp Mask Sharpening (5-tap cross kernel)
  vec3 color = baseColor;
  if (u_sharpen > 0.001) {
    vec3 blur = (
      texture(u_texture, clamp(uv + vec2(u_texelSize.x, 0.0), 0.0, 1.0)).rgb +
      texture(u_texture, clamp(uv - vec2(u_texelSize.x, 0.0), 0.0, 1.0)).rgb +
      texture(u_texture, clamp(uv + vec2(0.0, u_texelSize.y), 0.0, 1.0)).rgb +
      texture(u_texture, clamp(uv - vec2(0.0, u_texelSize.y), 0.0, 1.0)).rgb
    ) * 0.25;
    vec3 detail = baseColor - blur;
    color = baseColor + detail * (u_sharpen * 1.45);
  }

  // 2. Contrast curve around midpoint
  float contrastFactor = 1.0 + u_contrast * 1.15;
  color = (color - 0.5) * contrastFactor + 0.5;
  color = clamp(color, 0.0, 1.0);

  // 3. Luminance-preserving Vibrance
  if (abs(u_vibrance) > 0.001) {
    float maxC = max(color.r, max(color.g, color.b));
    float minC = min(color.r, min(color.g, color.b));
    float sat = maxC - minC;
    float avg = (color.r + color.g + color.b) / 3.0;
    float amount = u_vibrance * (1.0 - sat) * 1.35;
    color = mix(vec3(avg), color, 1.0 + amount);
    color = clamp(color, 0.0, 1.0);
  }

  // 4. Directional Horizontal Highlight Glow
  if (u_horizontalGlow > 0.001 && u_glowRange > 0.001) {
    float spread = (1.5 + u_glowRange * 12.0) * u_texelSize.x;
    vec3 glowAccum = vec3(0.0);
    float weightSum = 0.0;

    for (int i = -4; i <= 4; i++) {
      float fi = float(i);
      float w = exp(-0.18 * fi * fi);
      vec2 sampleUv = clamp(uv + vec2(fi * spread, 0.0), 0.0, 1.0);
      vec3 s = texture(u_texture, sampleUv).rgb;
      float hi = smoothstep(0.52, 0.96, luminance(s));
      glowAccum += s * hi * w;
      weightSum += w;
    }

    vec3 bloom = glowAccum / max(weightSum, 0.0001);
    vec3 warmTint = vec3(1.04, 0.99, 0.92);
    float intensity = u_horizontalGlow * (0.35 + u_glowRange * 0.45);
    // Screen-style highlight blend
    color = 1.0 - (1.0 - color) * (1.0 - clamp(bloom * warmTint * intensity, 0.0, 0.85));
  }

  return clamp(color, 0.0, 1.0);
}

void main() {
  vec4 sampled = texture(u_texture, v_uv);

  if (v_uv.x < u_split) {
    outColor = vec4(sampled.rgb, 1.0);
    return;
  }

  vec3 enhanced = applyEnhancement(v_uv, sampled.rgb);
  outColor = vec4(enhanced, 1.0);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error('Failed to allocate WebGL2 shader');
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
    gl.deleteShader(shader);
    throw new Error(`WebGL2 shader compile failed: ${info}`);
  }
  return shader;
}

function createProgram(gl, vertexSource, fragmentSource) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new Error('Failed to allocate WebGL2 program');
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);

  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) || 'Unknown program link error';
    gl.deleteProgram(program);
    throw new Error(`WebGL2 program link failed: ${info}`);
  }
  return program;
}

export class WebGLProcessor {
  constructor(canvas, options = {}) {
    if (!canvas) {
      throw new Error('WebGLProcessor requires a valid canvas element');
    }

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: Boolean(options.preserveDrawingBuffer),
      powerPreference: 'high-performance',
    });

    if (!gl) {
      throw new Error('WebGL2 is not supported on this device');
    }

    this.canvas = canvas;
    this.gl = gl;
    this.disposed = false;
    this.boundImageSource = null;
    this.boundImageDims = { width: 0, height: 0 };

    this.program = createProgram(gl, VERTEX_SHADER_SOURCE, FRAGMENT_SHADER_SOURCE);
    this.vao = gl.createVertexArray();
    this.vbo = gl.createBuffer();
    this.texture = gl.createTexture();

    // Full-screen quad: [posX, posY, u, v]
    const quadData = new Float32Array([
      -1, -1, 0, 0,
       1, -1, 1, 0,
      -1,  1, 0, 1,
       1,  1, 1, 1,
    ]);

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, quadData, gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(this.program, 'a_position');
    const uvLoc = gl.getAttribLocation(this.program, 'a_texCoord');

    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 16, 8);
    gl.bindVertexArray(null);

    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, null);

    this.uniforms = {
      texture: gl.getUniformLocation(this.program, 'u_texture'),
      texelSize: gl.getUniformLocation(this.program, 'u_texelSize'),
      split: gl.getUniformLocation(this.program, 'u_split'),
      sharpen: gl.getUniformLocation(this.program, 'u_sharpen'),
      contrast: gl.getUniformLocation(this.program, 'u_contrast'),
      vibrance: gl.getUniformLocation(this.program, 'u_vibrance'),
      horizontalGlow: gl.getUniformLocation(this.program, 'u_horizontalGlow'),
      glowRange: gl.getUniformLocation(this.program, 'u_glowRange'),
    };
  }

  getMaxTextureSize() {
    if (this.disposed || !this.gl) return 4096;
    return this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) || 4096;
  }

  renderSource(source, sourceWidth, sourceHeight, uniforms = {}, { uploadTexture = true } = {}) {
    if (this.disposed || !this.gl || !source || sourceWidth <= 0 || sourceHeight <= 0) {
      return;
    }

    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    if (uploadTexture) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    }

    const sharpen = Math.max(0, Math.min(1, (uniforms.sharpen ?? 0) / 100));
    const contrast = Math.max(-0.5, Math.min(0.5, (uniforms.contrast ?? 0) / 100));
    const vibrance = Math.max(-0.5, Math.min(0.5, (uniforms.vibrance ?? 0) / 100));
    const horizontalGlow = Math.max(0, Math.min(1, (uniforms.horizontalGlow ?? 0) / 100));
    const glowRange = Math.max(0, Math.min(1, (uniforms.glowRange ?? 0) / 100));
    const split = Math.max(0, Math.min(1, uniforms.split ?? 0.5));

    gl.uniform1i(this.uniforms.texture, 0);
    gl.uniform2f(this.uniforms.texelSize, 1 / sourceWidth, 1 / sourceHeight);
    gl.uniform1f(this.uniforms.split, split);
    gl.uniform1f(this.uniforms.sharpen, sharpen);
    gl.uniform1f(this.uniforms.contrast, contrast);
    gl.uniform1f(this.uniforms.vibrance, vibrance);
    gl.uniform1f(this.uniforms.horizontalGlow, horizontalGlow);
    gl.uniform1f(this.uniforms.glowRange, glowRange);

    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  renderVideo(videoElement, uniforms = {}) {
    if (!videoElement || videoElement.readyState < 2) return;
    const width = videoElement.videoWidth || 0;
    const height = videoElement.videoHeight || 0;
    if (width <= 0 || height <= 0) return;

    this.boundImageSource = null;
    this.renderSource(videoElement, width, height, uniforms, { uploadTexture: true });
  }

  renderImage(imgElement, uniforms = {}) {
    if (!imgElement || !imgElement.complete) return;
    const naturalW = imgElement.naturalWidth || imgElement.width || 0;
    const naturalH = imgElement.naturalHeight || imgElement.height || 0;
    if (naturalW <= 0 || naturalH <= 0) return;

    const alreadyUploaded =
      this.boundImageSource === imgElement &&
      this.boundImageDims.width === naturalW &&
      this.boundImageDims.height === naturalH;

    let uploadSource = imgElement;
    let uploadW = naturalW;
    let uploadH = naturalH;
    let tempCanvas = null;

    if (!alreadyUploaded) {
      const maxTex = this.getMaxTextureSize();
      if (naturalW > maxTex || naturalH > maxTex) {
        const ratio = maxTex / Math.max(naturalW, naturalH);
        uploadW = Math.max(1, Math.round(naturalW * ratio));
        uploadH = Math.max(1, Math.round(naturalH * ratio));
        tempCanvas = document.createElement('canvas');
        tempCanvas.width = uploadW;
        tempCanvas.height = uploadH;
        const ctx2d = tempCanvas.getContext('2d');
        if (ctx2d) {
          ctx2d.imageSmoothingEnabled = true;
          ctx2d.imageSmoothingQuality = 'high';
          ctx2d.drawImage(imgElement, 0, 0, uploadW, uploadH);
          uploadSource = tempCanvas;
        }
      }
    } else {
      uploadW = this.boundImageDims.uploadWidth || naturalW;
      uploadH = this.boundImageDims.uploadHeight || naturalH;
    }

    try {
      this.renderSource(uploadSource, uploadW, uploadH, uniforms, {
        uploadTexture: !alreadyUploaded,
      });
    } finally {
      if (tempCanvas) {
        tempCanvas.width = 0;
        tempCanvas.height = 0;
      }
    }

    if (!alreadyUploaded) {
      this.boundImageSource = imgElement;
      this.boundImageDims = {
        width: naturalW,
        height: naturalH,
        uploadWidth: uploadW,
        uploadHeight: uploadH,
      };
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;
    if (gl) {
      if (this.texture) gl.deleteTexture(this.texture);
      if (this.vbo) gl.deleteBuffer(this.vbo);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.program) gl.deleteProgram(this.program);
    }
    this.texture = null;
    this.vbo = null;
    this.vao = null;
    this.program = null;
    this.boundImageSource = null;
    this.gl = null;
    this.canvas = null;
  }
}
