import type * as THREE from 'three';

export interface Scene3DBridge {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  exportGroup: THREE.Group | null;
  getCameraState: () => {
    position: { x: number; y: number; z: number };
    target: { x: number; y: number; z: number };
    fov: number;
  };
}

let activeBridge: Scene3DBridge | null = null;

export function registerScene3DBridge(bridge: Scene3DBridge | null) {
  activeBridge = bridge;
}

export function getScene3DBridge(): Scene3DBridge | null {
  return activeBridge;
}
