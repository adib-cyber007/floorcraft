import React, { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import type { CustomModelAsset, PlacedItem } from '../../core/schema/types';

interface Props {
  item: PlacedItem;
  asset: CustomModelAsset;
  isSelected: boolean;
}

export const CustomModelLoader: React.FC<Props> = ({ item, asset, isSelected }) => {
  const [object, setObject] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    let cancelled = false;
    const normalize = (root: THREE.Object3D) => {
      root.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.castShadow = true;
          m.receiveShadow = true;
          if (!m.material) {
            m.material = new THREE.MeshStandardMaterial({ color: '#d4d8de', roughness: 0.6 });
          }
        }
      });
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const wrapper = new THREE.Group();
      const sx = size.x > 1e-4 ? item.width / size.x : 1;
      const sy = size.y > 1e-4 ? item.height / size.y : 1;
      const sz = size.z > 1e-4 ? item.depth / size.z : 1;
      root.scale.set(sx, sy, sz);
      root.position.set(-center.x * sx, -box.min.y * sy, -center.z * sz);
      wrapper.add(root);
      return wrapper;
    };

    if (asset.format === 'obj') {
      const loader = new OBJLoader();
      loader.load(
        asset.dataUrl,
        (obj) => {
          if (!cancelled) setObject(normalize(obj));
        },
        undefined,
        () => {
          if (!cancelled) setObject(null);
        }
      );
    } else {
      const loader = new GLTFLoader();
      loader.load(
        asset.dataUrl,
        (gltf) => {
          if (!cancelled) setObject(normalize(gltf.scene.clone(true)));
        },
        undefined,
        () => {
          if (!cancelled) setObject(null);
        }
      );
    }

    return () => {
      cancelled = true;
    };
  }, [asset.dataUrl, asset.format, item.width, item.height, item.depth]);

  return (
    <group>
      {object ? (
        <primitive object={object} />
      ) : (
        <mesh position={[0, item.height * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[item.width, item.height, item.depth]} />
          <meshStandardMaterial color="#9ca3af" roughness={0.6} />
        </mesh>
      )}
      {isSelected && (
        <mesh position={[0, item.height * 0.5, 0]}>
          <boxGeometry args={[item.width + 0.06, item.height + 0.06, item.depth + 0.06]} />
          <meshBasicMaterial color="#20bd57" wireframe />
        </mesh>
      )}
    </group>
  );
};
