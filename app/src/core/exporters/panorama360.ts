import * as THREE from 'three';
import { getScene3DBridge } from '../../editor3d/sceneBridge';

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

  const rt = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    samples: 4,
  });

  const prevTarget = gl.getRenderTarget();
  const prevAspect = camera.aspect;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  gl.setRenderTarget(rt);
  gl.clear();
  gl.render(scene, camera);

  const pixels = new Uint8Array(width * height * 4);
  gl.readRenderTargetPixels(rt, 0, 0, width, height, pixels);

  gl.setRenderTarget(prevTarget);
  camera.aspect = prevAspect;
  camera.updateProjectionMatrix();
  rt.dispose();

  // Flip Y into 2D Canvas
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(width, height);
  const rowSize = width * 4;
  for (let y = 0; y < height; y++) {
    const srcOffset = (height - 1 - y) * rowSize;
    const dstOffset = y * rowSize;
    imgData.data.set(pixels.subarray(srcOffset, srcOffset + rowSize), dstOffset);
  }
  ctx.putImageData(imgData, 0, 0);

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
  const { gl, scene } = bridge;

  const cubeRt = new THREE.WebGLCubeRenderTarget(512, {
    generateMipmaps: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const cubeCam = new THREE.CubeCamera(0.08, 120, cubeRt);
  cubeCam.position.set(eyePosition.x, eyePosition.y, eyePosition.z);

  const prevTarget = gl.getRenderTarget();
  cubeCam.update(gl, scene);

  // Project cubemap to 2:1 equirectangular target
  const equiScene = new THREE.Scene();
  const equiCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadMat = new THREE.ShaderMaterial({
    uniforms: {
      tCube: { value: cubeRt.texture },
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
      varying vec2 vUv;
      const float PI = 3.14159265359;
      void main() {
        float theta = (vUv.x - 0.5) * 2.0 * PI;
        float phi = (vUv.y - 0.5) * PI;
        vec3 dir = vec3(
          cos(phi) * sin(theta),
          sin(phi),
          cos(phi) * cos(theta)
        );
        gl_FragColor = textureCube(tCube, dir);
      }
    `,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), quadMat);
  equiScene.add(quad);

  const outRt = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
  });

  gl.setRenderTarget(outRt);
  gl.render(equiScene, equiCam);

  const pixels = new Uint8Array(width * height * 4);
  gl.readRenderTargetPixels(outRt, 0, 0, width, height, pixels);
  gl.setRenderTarget(prevTarget);

  cubeRt.dispose();
  outRt.dispose();
  quad.geometry.dispose();
  quadMat.dispose();

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(width, height);
  const rowSize = width * 4;
  for (let y = 0; y < height; y++) {
    const srcOffset = (height - 1 - y) * rowSize;
    const dstOffset = y * rowSize;
    imgData.data.set(pixels.subarray(srcOffset, srcOffset + rowSize), dstOffset);
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}
