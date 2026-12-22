import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getThreeMaterial } from '../catalog/materials';
import type { CompiledOpeningPlacement } from '../core/compiler3d/buildFloorGeometry';
import type { CustomTexture, Stair } from '../core/schema/types';
import { MergedModel3D } from './MergedModel3D';

interface OpeningProps {
  placement: CompiledOpeningPlacement;
  isSelected: boolean;
  onSelect: () => void;
}

export const Opening3D: React.FC<OpeningProps> = ({ placement, isSelected, onSelect }) => {
  const { opening: op, center, angleY, wallThickness } = placement;
  const frameThick = 0.055;
  const frameDepth = wallThickness + 0.04;
  const w = op.width;
  const h = op.height;
  const y0 = op.sillHeight;

  const frameMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isSelected ? '#20bd57' : op.frameColor || '#2a2e34',
        roughness: 0.45,
        metalness: 0.2,
      }),
    [isSelected, op.frameColor]
  );

  const doorLeafMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#b48a5c',
        roughness: 0.55,
        metalness: 0.05,
      }),
    []
  );

  const glassMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#dbeeff',
        transparent: true,
        opacity: 0.34,
        roughness: 0.06,
        metalness: 0.1,
      }),
    []
  );

  const openRad = ((op.openAngle || 25) * Math.PI) / 180;
  const flipSign = op.flip ? -1 : 1;

  const model = useMemo(
    () => (
      <>
        {/* Left & right jamb frame */}
        <mesh position={[-w * 0.5 + frameThick * 0.5, h * 0.5, 0]} material={frameMat} castShadow>
          <boxGeometry args={[frameThick, h, frameDepth]} />
        </mesh>
        <mesh position={[w * 0.5 - frameThick * 0.5, h * 0.5, 0]} material={frameMat} castShadow>
          <boxGeometry args={[frameThick, h, frameDepth]} />
        </mesh>
        {/* Top header frame */}
        <mesh position={[0, h - frameThick * 0.5, 0]} material={frameMat} castShadow>
          <boxGeometry args={[w, frameThick, frameDepth]} />
        </mesh>

        {/* Door leaf */}
        {op.kind === 'door' && (
          <group
            position={[op.swing === 'left' ? -w * 0.5 + frameThick : w * 0.5 - frameThick, 0, 0]}
            rotation={[0, (op.swing === 'left' ? -openRad : openRad) * flipSign, 0]}
          >
            <mesh
              position={[
                (op.swing === 'left' ? 1 : -1) * (w - frameThick * 2) * 0.5,
                (h - frameThick) * 0.5,
                0,
              ]}
              material={doorLeafMat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[w - frameThick * 2, h - frameThick, 0.045]} />
            </mesh>
            {/* Handle */}
            <mesh
              position={[
                (op.swing === 'left' ? 1 : -1) * (w - frameThick * 2 - 0.11),
                1.02,
                0,
              ]}
            >
              <boxGeometry args={[0.11, 0.025, 0.11]} />
              <meshStandardMaterial color="#c8a556" metalness={0.85} roughness={0.25} />
            </mesh>
          </group>
        )}

        {/* Double Door */}
        {op.kind === 'double-door' && (
          <>
            {[-1, 1].map((side) => {
              const leafW = (w - frameThick * 2) * 0.5 - 0.01;
              return (
                <group
                  key={side}
                  position={[side * (w * 0.5 - frameThick), 0, 0]}
                  rotation={[0, side * openRad * 0.7 * flipSign, 0]}
                >
                  <mesh
                    position={[-side * leafW * 0.5, (h - frameThick) * 0.5, 0]}
                    material={doorLeafMat}
                    castShadow
                  >
                    <boxGeometry args={[leafW, h - frameThick, 0.045]} />
                  </mesh>
                </group>
              );
            })}
          </>
        )}

        {/* Sliding glass door */}
        {op.kind === 'sliding-door' && (
          <>
            <mesh position={[-w * 0.24, h * 0.5, -0.02]} material={glassMat}>
              <boxGeometry args={[w * 0.48, h - frameThick, 0.025]} />
            </mesh>
            <mesh position={[w * 0.18, h * 0.5, 0.025]} material={glassMat}>
              <boxGeometry args={[w * 0.48, h - frameThick, 0.025]} />
            </mesh>
            <mesh position={[0, h * 0.5, 0]} material={frameMat}>
              <boxGeometry args={[0.04, h - frameThick, 0.08]} />
            </mesh>
          </>
        )}

        {/* Windows */}
        {(op.kind === 'window' || op.kind === 'bay-window' || op.kind === 'floor-window') && (
          <>
            {/* Bottom sill */}
            <mesh position={[0, frameThick * 0.5, 0]} material={frameMat} castShadow>
              <boxGeometry args={[w + 0.08, frameThick, frameDepth + 0.05]} />
            </mesh>
            {/* Center mullion */}
            <mesh position={[0, h * 0.5, 0]} material={frameMat}>
              <boxGeometry args={[0.035, h - frameThick * 2, 0.05]} />
            </mesh>
            {/* Glazing */}
            <mesh position={[0, h * 0.5, 0]} material={glassMat}>
              <boxGeometry args={[w - frameThick * 2, h - frameThick * 2, 0.02]} />
            </mesh>
          </>
        )}
      </>
    ),
    [op, w, h, frameDepth, openRad, flipSign, frameMat, doorLeafMat, glassMat]
  );

  return (
    <group
      position={[center.x, y0, center.z]}
      rotation={[0, angleY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <MergedModel3D model={model} />
    </group>
  );
};

interface StairProps {
  stair: Stair;
  customTextures: CustomTexture[];
  isSelected: boolean;
  onSelect: () => void;
}

export const Stair3D: React.FC<StairProps> = ({ stair, customTextures, isSelected, onSelect }) => {
  const stepMat = useMemo(
    () => getThreeMaterial(stair.materialId, undefined, 1, customTextures),
    [stair.materialId, customTextures]
  );
  const railMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: isSelected ? '#20bd57' : stair.railingColor || '#25292e',
        roughness: 0.4,
        metalness: 0.55,
      }),
    [isSelected, stair.railingColor]
  );

  const steps = Math.max(4, stair.steps);
  const rise = stair.height / steps;

  const model = useMemo(
    () => (
      <>
        {stair.style === 'spiral' ? (
          <group>
            <mesh position={[0, stair.height * 0.5, 0]} material={railMat} castShadow>
              <cylinderGeometry args={[0.07, 0.07, stair.height, 14]} />
            </mesh>
            {Array.from({ length: steps }).map((_, i) => {
              const a = (i / steps) * Math.PI * 2;
              const r = stair.width * 0.5;
              return (
                <group key={i} position={[0, (i + 1) * rise, 0]} rotation={[0, a, 0]}>
                  <mesh position={[r * 0.5, 0, 0]} material={stepMat} castShadow receiveShadow>
                    <boxGeometry args={[r, 0.055, 0.28]} />
                  </mesh>
                </group>
              );
            })}
          </group>
        ) : (
          <group>
            {Array.from({ length: steps }).map((_, i) => {
              const run = stair.length / steps;
              const zPos = stair.length * 0.5 - (i + 0.5) * run;
              const yPos = (i + 1) * rise;
              return (
                <group key={i}>
                  <mesh position={[0, yPos - 0.025, zPos]} material={stepMat} castShadow receiveShadow>
                    <boxGeometry args={[stair.width, 0.055, run + 0.03]} />
                  </mesh>
                  {/* Railing balusters */}
                  {i % 2 === 0 &&
                    [-1, 1].map((side) => (
                      <mesh
                        key={side}
                        position={[side * (stair.width * 0.5 - 0.03), yPos + 0.45, zPos]}
                        material={railMat}
                        castShadow
                      >
                        <cylinderGeometry args={[0.015, 0.015, 0.9, 8]} />
                      </mesh>
                    ))}
                </group>
              );
            })}
            {/* Sloped handrails */}
            {[-1, 1].map((side) => {
              const slopeLen = Math.hypot(stair.length, stair.height);
              const pitch = Math.atan2(stair.height, stair.length);
              return (
                <mesh
                  key={side}
                  position={[side * (stair.width * 0.5 - 0.03), stair.height * 0.5 + 0.9, 0]}
                  rotation={[pitch, 0, 0]}
                  material={railMat}
                  castShadow
                >
                  <boxGeometry args={[0.045, 0.045, slopeLen]} />
                </mesh>
              );
            })}
          </group>
        )}
      </>
    ),
    [stair, steps, rise, stepMat, railMat]
  );

  return (
    <group
      position={[stair.x, 0, stair.y]}
      rotation={[0, -stair.rotY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <MergedModel3D model={model} />
    </group>
  );
};
