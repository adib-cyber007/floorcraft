import * as THREE from 'three';
import { getScene3DBridge } from '../../editor3d/sceneBridge';
import { withFullHeightWalls } from './wallCutaway';

/**
 * Draws through the on-screen framebuffer at an exact pixel size, because three.js
 * only applies tone mapping and sRGB conversion there and not to render targets.
 */
function drawAtSize(
  gl: THREE.WebGLRenderer,
  width: number,
  height: number,
  draw: () => void
): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const prevSize = gl.getSize(new THREE.Vector2());
  const prevPixelRatio = gl.getPixelRatio();
  const prevTarget = gl.getRenderTarget();
  try {
    gl.setPixelRatio(1);
    gl.setSize(width, height, false);
    gl.setRenderTarget(null);
    draw();
    ctx.drawImage(gl.domElement, 0, 0, width, height);
  } finally {
    gl.setPixelRatio(prevPixelRatio);
    gl.setSize(prevSize.x, prevSize.y, false);
    gl.setRenderTarget(prevTarget);
  }
  return canvas;
}

/**
 * Renders the active 3D scene into a high-resolution offscreen PNG (HD / 2K / 4K)
 * without leaving the live canvas resized.
 */
export function captureHighResSnapshot(
  width: number,
  height: number,
  includeWatermark = false,
  watermarkText = 'FloorCraft Studio'
): string | null {
  const bridge = getScene3DBridge();
  if (!bridge) return null;
  const { gl, scene, camera } = bridge;

  const prevAspect = camera.aspect;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  const canvas = drawAtSize(gl, width, height, () => gl.render(scene, camera));
  camera.aspect = prevAspect;
  camera.updateProjectionMatrix();
  gl.render(scene, camera);

  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return null;

  if (includeWatermark) {
    const fontSize = Math.max(18, Math.round(width * 0.014));
    ctx.font = `600 ${fontSize}px sans-serif`;
    const padX = Math.round(fontSize * 0.8);
    const padY = Math.round(fontSize * 0.45);
    const textW = ctx.measureText(watermarkText).width;
    const boxW = textW + padX * 2;
    const boxH = fontSize + padY * 2;
    ctx.fillStyle = 'rgba(17, 19, 21, 0.72)';
    ctx.fillRect(width - boxW - 24, height - boxH - 24, boxW, boxH);
    ctx.fillStyle = '#25e459';
    ctx.textBaseline = 'middle';
    ctx.fillText(watermarkText, width - boxW - 24 + padX, height - boxH * 0.5 - 24);
  }

  return canvas.toDataURL('image/png');
}

/**
 * Captures a true 360° 2:1 Equirectangular Panorama PNG using a 6-face CubeCamera
 * and a GPU spherical projection pass.
 */
export function captureEquirectangular360(
  eyePosition: { x: number; y: number; z: number },
  width = 2048,
  height = 1024
): string | null {
  const bridge = getScene3DBridge();
  if (!bridge) return null;
  const { gl, scene, camera } = bridge;

  const canRenderHalfFloat =
    gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float');
  const cubeRt = new THREE.WebGLCubeRenderTarget(width / 2, {
    type: canRenderHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    generateMipmaps: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const cubeCam = new THREE.CubeCamera(0.08, 120, cubeRt);
  cubeCam.position.set(eyePosition.x, eyePosition.y, eyePosition.z);

  // The live view does not tone map a flat sky colour, so leave it transparent here and add it afterwards.
  const background = scene.background;
  const flatSky = background instanceof THREE.Color ? background : null;
  const prevClearColor = gl.getClearColor(new THREE.Color());
  const prevClearAlpha = gl.getClearAlpha();
  try {
    if (flatSky) {
      scene.background = null;
      gl.setClearColor(0x000000, 0);
    }
    withFullHeightWalls(scene, () => cubeCam.update(gl, scene));
  } finally {
    scene.background = background;
    gl.setClearColor(prevClearColor, prevClearAlpha);
  }

  // Project cubemap to 2:1 equirectangular target
  const equiScene = new THREE.Scene();
  const equiCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadMat = new THREE.ShaderMaterial({
    uniforms: {
      tCube: { value: cubeRt.texture },
      skyColor: { value: (flatSky ?? new THREE.Color(0)).clone().convertLinearToSRGB() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform samplerCube tCube;
      uniform vec3 skyColor;
      varying vec2 vUv;
      const float PI = 3.14159265359;
      void main() {
        float theta = (vUv.x - 0.5) * 2.0 * PI;
        float phi = (vUv.y - 0.5) * PI;
        vec3 dir = vec3(
          -cos(phi) * sin(theta),
          sin(phi),
          cos(phi) * cos(theta)
        );
        vec4 texel = textureCube(tCube, dir);
        float coverage = clamp(texel.a, 0.0, 1.0);
        gl_FragColor = vec4(texel.rgb / max(coverage, 1e-4), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(skyColor, gl_FragColor.rgb, coverage);
      }
    `,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), quadMat);
  equiScene.add(quad);

  const canvas = drawAtSize(gl, width, height, () => gl.render(equiScene, equiCam));
  gl.render(scene, camera);

  cubeRt.dispose();
  quad.geometry.dispose();
  quadMat.dispose();

  return canvas?.toDataURL('image/png') ?? null;
}
