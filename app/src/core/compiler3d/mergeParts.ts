import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const GEOMETRIES: Record<string, new (...args: never[]) => THREE.BufferGeometry> = {
  boxGeometry: THREE.BoxGeometry,
  coneGeometry: THREE.ConeGeometry,
  cylinderGeometry: THREE.CylinderGeometry,
  dodecahedronGeometry: THREE.DodecahedronGeometry,
  sphereGeometry: THREE.SphereGeometry,
};

const MATERIALS: Record<string, new (params: object) => THREE.Material> = {
  meshStandardMaterial: THREE.MeshStandardMaterial,
  meshPhysicalMaterial: THREE.MeshPhysicalMaterial,
};

type Triple = [number, number, number];

interface PartProps {
  children?: ReactNode;
  position?: Triple;
  rotation?: Triple;
  material?: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export interface MergedPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrix: THREE.Matrix4;
  castShadow: boolean;
  receiveShadow: boolean;
}

export interface MergedModel {
  parts: MergedPart[];
  lights: Array<{ matrix: THREE.Matrix4; element: ReactElement }>;
  dispose: () => void;
}

/**
 * Turns a model described with `<group>` and `<mesh>` elements into one mesh per material,
 * so a detailed model costs a few draw calls instead of one per part. See-through parts stay
 * separate, because they only blend correctly when drawn from back to front.
 */
export function mergeParts(model: ReactNode): MergedModel {
  const seeThrough: MergedPart[] = [];
  const byMaterial = new Map<THREE.Material, Omit<MergedPart, 'geometry' | 'matrix'> & { geometries: THREE.BufferGeometry[] }>();
  const inlineMaterials = new Map<string, THREE.Material>();
  const lights: MergedModel['lights'] = [];

  const addMesh = (props: PartProps, matrix: THREE.Matrix4) => {
    let geometry: THREE.BufferGeometry | null = null;
    let material = props.material;
    Children.forEach(props.children, (child) => {
      if (!isValidElement<Record<string, unknown>>(child)) return;
      const type = String(child.type);
      if (GEOMETRIES[type]) {
        geometry = new GEOMETRIES[type](...((child.props.args as never[] | undefined) ?? []));
      } else if (MATERIALS[type]) {
        const key = type + JSON.stringify(child.props);
        material = inlineMaterials.get(key) ?? new MATERIALS[type](child.props);
        inlineMaterials.set(key, material);
      } else {
        throw new Error(`mergeParts does not support <${type}> inside <mesh>`);
      }
    });
    if (!geometry || !material) throw new Error('mergeParts needs a geometry and a material on every <mesh>');

    const source: THREE.BufferGeometry = geometry;
    if (material.transparent) {
      seeThrough.push({
        geometry: source,
        material,
        matrix,
        castShadow: !!props.castShadow,
        receiveShadow: !!props.receiveShadow,
      });
      return;
    }
    const flat = source.index ? source.toNonIndexed() : source;
    flat.applyMatrix4(matrix);
    const entry = byMaterial.get(material) ?? { material, castShadow: false, receiveShadow: false, geometries: [] };
    entry.castShadow ||= !!props.castShadow;
    entry.receiveShadow ||= !!props.receiveShadow;
    entry.geometries.push(flat);
    byMaterial.set(material, entry);
  };

  const visit = (node: ReactNode, parent: THREE.Matrix4) => {
    Children.forEach(node, (child) => {
      if (!isValidElement<PartProps>(child)) return;
      const { props, type } = child;
      if (type === Fragment) {
        visit(props.children, parent);
        return;
      }
      if (type === 'pointLight') {
        lights.push({ matrix: parent, element: child });
        return;
      }
      const matrix = new THREE.Matrix4()
        .makeRotationFromEuler(new THREE.Euler(...(props.rotation ?? [0, 0, 0])))
        .setPosition(...(props.position ?? [0, 0, 0]))
        .premultiply(parent);
      if (type === 'group') visit(props.children, matrix);
      else if (type === 'mesh') addMesh(props, matrix);
      else throw new Error(`mergeParts does not support <${String(type)}>`);
    });
  };
  visit(model, new THREE.Matrix4());

  const merged = [...byMaterial.values()].map(({ geometries, ...rest }) => ({
    ...rest,
    matrix: new THREE.Matrix4(),
    geometry: mergeGeometries(geometries),
  }));
  const parts = [...merged, ...seeThrough];
  return {
    parts,
    lights,
    dispose: () => {
      for (const part of parts) part.geometry.dispose();
      for (const material of inlineMaterials.values()) material.dispose();
    },
  };
}
