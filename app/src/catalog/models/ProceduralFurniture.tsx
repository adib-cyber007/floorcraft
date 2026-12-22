import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getThreeMaterial } from '../materials';
import { getCatalogItem } from '../registry';
import { MergedModel3D } from '../../editor3d/MergedModel3D';
import type { CustomTexture, PlacedItem } from '../../core/schema/types';

interface Props {
  item: PlacedItem;
  interiorLightsOn: boolean;
  customTextures: CustomTexture[];
  isSelected: boolean;
}

export const ProceduralFurniture: React.FC<Props> = ({
  item,
  interiorLightsOn,
  customTextures,
  isSelected,
}) => {
  const def = getCatalogItem(item.catalogId);
  const arch = def?.archetype ?? 'cabinet';
  const w = item.width;
  const h = item.height;
  const d = item.depth;
  const primaryHex = item.primaryColor || def?.primaryColor || '#d4cfc4';
  const secondaryHex = item.secondaryColor || def?.secondaryColor || '#333840';

  const primaryMat = useMemo(() => {
    if (item.primaryMaterialId) {
      return getThreeMaterial(item.primaryMaterialId, item.primaryColor, 1, customTextures);
    }
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(primaryHex),
      roughness: arch === 'bathtub' || arch === 'toilet' || arch === 'fridge' ? 0.2 : 0.72,
      metalness: arch === 'fridge' || arch === 'bbq' ? 0.55 : 0.04,
    });
  }, [item.primaryMaterialId, item.primaryColor, primaryHex, arch, customTextures]);

  const secondaryMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(secondaryHex),
        roughness: 0.45,
        metalness: secondaryHex === '#c8a556' || secondaryHex === '#b8bec6' ? 0.75 : 0.12,
      }),
    [secondaryHex]
  );

  const glassMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#dbeafe',
        transparent: true,
        opacity: 0.35,
        roughness: 0.08,
        metalness: 0.1,
      }),
    []
  );

  const emitMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#fff9eb',
        emissive: new THREE.Color(interiorLightsOn ? '#ffdf9e' : '#000000'),
        emissiveIntensity: interiorLightsOn ? 1.8 : 0,
        roughness: 0.3,
      }),
    [interiorLightsOn]
  );

  const renderModel = () => {
    switch (arch) {
      case 'sofa': {
        const legH = h * 0.14;
        const seatH = h * 0.34;
        const backD = d * 0.24;
        const armW = Math.min(0.2, w * 0.1);
        return (
          <group>
            {/* Base frame */}
            <mesh position={[0, legH + seatH * 0.4, 0]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, seatH * 0.8, d]} />
            </mesh>
            {/* Seat cushions */}
            {[-0.27, 0, 0.27].map((cx, i) => (
              <mesh
                key={i}
                position={[cx * (w - armW * 2), legH + seatH * 0.95, backD * 0.35]}
                material={primaryMat}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[(w - armW * 2) * 0.32, seatH * 0.42, d - backD - 0.05]} />
              </mesh>
            ))}
            {/* Backrest */}
            <mesh position={[0, legH + (h - legH) * 0.52, -d * 0.5 + backD * 0.5]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, h - legH, backD]} />
            </mesh>
            {/* Arms */}
            {[-1, 1].map((s) => (
              <mesh
                key={s}
                position={[s * (w * 0.5 - armW * 0.5), legH + (h - legH) * 0.38, 0]}
                material={primaryMat}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[armW, (h - legH) * 0.72, d]} />
              </mesh>
            ))}
            {/* 4 Legs */}
            {[-1, 1].map((sx) =>
              [-1, 1].map((sz) => (
                <mesh
                  key={`${sx}${sz}`}
                  position={[sx * (w * 0.5 - 0.1), legH * 0.5, sz * (d * 0.5 - 0.1)]}
                  material={secondaryMat}
                  castShadow
                >
                  <cylinderGeometry args={[0.025, 0.018, legH, 8]} />
                </mesh>
              ))
            )}
          </group>
        );
      }

      case 'sectional': {
        const legH = 0.1;
        const mainD = d * 0.48;
        const chaiseW = w * 0.36;
        return (
          <group>
            {/* Main horizontal sofa */}
            <mesh position={[0, legH + h * 0.22, -d * 0.5 + mainD * 0.5]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, h * 0.44, mainD]} />
            </mesh>
            <mesh position={[0, legH + h * 0.5, -d * 0.5 + 0.11]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, h * 0.86, 0.22]} />
            </mesh>
            {/* Chaise return */}
            <mesh position={[w * 0.5 - chaiseW * 0.5, legH + h * 0.22, d * 0.5 - (d - mainD) * 0.5]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[chaiseW, h * 0.44, d - mainD]} />
            </mesh>
            <mesh position={[w * 0.5 - 0.1, legH + h * 0.46, 0]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[0.2, h * 0.78, d]} />
            </mesh>
            <mesh position={[-w * 0.5 + 0.09, legH + h * 0.36, -d * 0.5 + mainD * 0.5]} material={primaryMat} castShadow>
              <boxGeometry args={[0.18, h * 0.58, mainD]} />
            </mesh>
          </group>
        );
      }

      case 'armchair': {
        const legH = h * 0.18;
        return (
          <group>
            <mesh position={[0, legH + h * 0.18, 0.04]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w * 0.86, h * 0.34, d * 0.84]} />
            </mesh>
            <mesh position={[0, legH + h * 0.48, -d * 0.34]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w * 0.86, h * 0.64, d * 0.22]} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * (w * 0.42), legH + h * 0.34, 0]} material={primaryMat} castShadow>
                <boxGeometry args={[w * 0.16, h * 0.44, d * 0.84]} />
              </mesh>
            ))}
            {[-1, 1].map((sx) =>
              [-1, 1].map((sz) => (
                <mesh key={`${sx}${sz}`} position={[sx * w * 0.36, legH * 0.5, sz * d * 0.34]} material={secondaryMat} castShadow>
                  <cylinderGeometry args={[0.025, 0.018, legH, 8]} />
                </mesh>
              ))
            )}
          </group>
        );
      }

      case 'ottoman':
        return (
          <group>
            <mesh position={[0, h * 0.55, 0]} material={primaryMat} castShadow receiveShadow>
              <cylinderGeometry args={[w * 0.5, w * 0.48, h * 0.82, 24]} />
            </mesh>
            <mesh position={[0, h * 0.08, 0]} material={secondaryMat} castShadow>
              <cylinderGeometry args={[w * 0.44, w * 0.44, h * 0.16, 24]} />
            </mesh>
          </group>
        );

      case 'coffee-table':
      case 'dining-table':
      case 'desk': {
        const topThick = Math.min(0.06, h * 0.12);
        const legH = h - topThick;
        const insetX = w * 0.42;
        const insetZ = d * 0.4;
        return (
          <group>
            <mesh position={[0, h - topThick * 0.5, 0]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, topThick, d]} />
            </mesh>
            {[-1, 1].map((sx) =>
              [-1, 1].map((sz) => (
                <mesh key={`${sx}${sz}`} position={[sx * insetX, legH * 0.5, sz * insetZ]} material={secondaryMat} castShadow>
                  <boxGeometry args={[0.05, legH, 0.05]} />
                </mesh>
              ))
            )}
            {arch === 'desk' && (
              <mesh position={[w * 0.3, h - topThick - 0.1, 0]} material={primaryMat} castShadow>
                <boxGeometry args={[w * 0.3, 0.16, d * 0.82]} />
              </mesh>
            )}
          </group>
        );
      }

      case 'chair':
      case 'office-chair':
      case 'bar-stool': {
        const seatY = arch === 'bar-stool' ? h * 0.82 : h * 0.52;
        return (
          <group>
            <mesh position={[0, seatY, 0]} material={primaryMat} castShadow receiveShadow>
              {arch === 'bar-stool' ? (
                <cylinderGeometry args={[w * 0.48, w * 0.46, 0.07, 16]} />
              ) : (
                <boxGeometry args={[w * 0.9, 0.06, d * 0.88]} />
              )}
            </mesh>
            {arch !== 'bar-stool' && (
              <mesh position={[0, seatY + (h - seatY) * 0.52, -d * 0.38]} material={primaryMat} castShadow>
                <boxGeometry args={[w * 0.86, h - seatY, 0.055]} />
              </mesh>
            )}
            {arch === 'office-chair' ? (
              <group>
                <mesh position={[0, seatY * 0.5, 0]} material={secondaryMat} castShadow>
                  <cylinderGeometry args={[0.035, 0.035, seatY, 10]} />
                </mesh>
                <mesh position={[0, 0.05, 0]} material={secondaryMat} castShadow>
                  <cylinderGeometry args={[w * 0.45, w * 0.45, 0.05, 5]} />
                </mesh>
              </group>
            ) : (
              [-1, 1].map((sx) =>
                [-1, 1].map((sz) => (
                  <mesh key={`${sx}${sz}`} position={[sx * w * 0.36, seatY * 0.5, sz * d * 0.36]} material={secondaryMat} castShadow>
                    <cylinderGeometry args={[0.018, 0.014, seatY, 8]} />
                  </mesh>
                ))
              )
            )}
          </group>
        );
      }

      case 'bed': {
        const frameH = 0.26;
        const mattH = 0.24;
        return (
          <group>
            {/* Platform base */}
            <mesh position={[0, frameH * 0.5, 0]} material={secondaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, frameH, d]} />
            </mesh>
            {/* Headboard */}
            <mesh position={[0, h * 0.5, -d * 0.5 + 0.06]} material={secondaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, h, 0.12]} />
            </mesh>
            {/* Mattress */}
            <mesh position={[0, frameH + mattH * 0.5, 0.04]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w - 0.08, mattH, d - 0.16]} />
            </mesh>
            {/* Duvet blanket */}
            <mesh position={[0, frameH + mattH + 0.025, d * 0.14]} castShadow receiveShadow>
              <boxGeometry args={[w - 0.04, 0.07, d * 0.62]} />
              <meshStandardMaterial color={primaryHex} roughness={0.92} />
            </mesh>
            {/* Pillows */}
            {(w > 1.3 ? [-w * 0.23, w * 0.23] : [0]).map((px, idx) => (
              <mesh key={idx} position={[px, frameH + mattH + 0.08, -d * 0.31]} castShadow>
                <boxGeometry args={[w > 1.3 ? w * 0.38 : w * 0.65, 0.14, 0.38]} />
                <meshStandardMaterial color="#ffffff" roughness={0.9} />
              </mesh>
            ))}
          </group>
        );
      }

      case 'bookshelf': {
        const shelves = 5;
        return (
          <group>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * (w * 0.5 - 0.02), h * 0.5, 0]} material={secondaryMat} castShadow>
                <boxGeometry args={[0.04, h, d]} />
              </mesh>
            ))}
            {Array.from({ length: shelves }).map((_, i) => (
              <mesh key={i} position={[0, 0.08 + (i * (h - 0.12)) / (shelves - 1), 0]} material={primaryMat} castShadow receiveShadow>
                <boxGeometry args={[w, 0.035, d]} />
              </mesh>
            ))}
          </group>
        );
      }

      case 'kitchen-island':
      case 'sink-counter':
      case 'vanity':
      case 'cabinet':
      case 'tv-console':
      case 'nightstand':
      case 'wardrobe':
      case 'dresser': {
        const counterH = arch === 'kitchen-island' || arch === 'sink-counter' || arch === 'vanity' ? 0.06 : 0.03;
        return (
          <group>
            <mesh position={[0, (h - counterH) * 0.5, 0]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, h - counterH, d]} />
            </mesh>
            <mesh position={[0, h - counterH * 0.5, 0]} material={secondaryMat} castShadow receiveShadow>
              <boxGeometry args={[w + 0.02, counterH, d + 0.02]} />
            </mesh>
            {(arch === 'sink-counter' || arch === 'vanity') && (
              <mesh position={[0, h + 0.01, 0]} castShadow>
                <boxGeometry args={[Math.min(0.6, w * 0.5), 0.03, d * 0.65]} />
                <meshStandardMaterial color="#cfd7df" metalness={0.65} roughness={0.25} />
              </mesh>
            )}
          </group>
        );
      }

      case 'fridge':
        return (
          <group>
            <mesh position={[0, h * 0.5, 0]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, h, d]} />
            </mesh>
            {[-0.08, 0.08].map((hx, i) => (
              <mesh key={i} position={[hx, h * 0.62, d * 0.5 + 0.02]} material={secondaryMat} castShadow>
                <boxGeometry args={[0.025, h * 0.42, 0.03]} />
              </mesh>
            ))}
          </group>
        );

      case 'stove':
        return (
          <group>
            <mesh position={[0, h * 0.48, 0]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, h * 0.96, d]} />
            </mesh>
            <mesh position={[0, h * 0.97, 0]} castShadow>
              <boxGeometry args={[w * 0.96, 0.02, d * 0.96]} />
              <meshStandardMaterial color="#181b1f" roughness={0.18} metalness={0.3} />
            </mesh>
            {[-0.22, 0.22].map((bx) =>
              [-0.2, 0.2].map((bz) => (
                <mesh key={`${bx}${bz}`} position={[w * bx, h * 0.99, d * bz]} castShadow>
                  <cylinderGeometry args={[0.09, 0.09, 0.01, 16]} />
                  <meshStandardMaterial color="#4b5563" roughness={0.35} />
                </mesh>
              ))
            )}
          </group>
        );

      case 'washer':
        return (
          <group>
            <mesh position={[0, h * 0.5, 0]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, h, d]} />
            </mesh>
            <mesh position={[0, h * 0.48, d * 0.5 + 0.01]} rotation={[Math.PI / 2, 0, 0]} material={secondaryMat} castShadow>
              <cylinderGeometry args={[w * 0.3, w * 0.3, 0.04, 20]} />
            </mesh>
          </group>
        );

      case 'tv':
        return (
          <group>
            <mesh position={[0, h * 0.55, 0]} material={primaryMat} castShadow>
              <boxGeometry args={[w, h * 0.86, 0.04]} />
            </mesh>
            <mesh position={[0, h * 0.06, 0]} material={secondaryMat} castShadow>
              <boxGeometry args={[w * 0.38, 0.04, d]} />
            </mesh>
            <mesh position={[0, h * 0.14, 0]} material={secondaryMat}>
              <boxGeometry args={[0.08, 0.16, 0.06]} />
            </mesh>
          </group>
        );

      case 'bathtub':
        return (
          <group>
            <mesh position={[0, h * 0.5, 0]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, h, d]} />
            </mesh>
            <mesh position={[0, h * 0.78, 0]}>
              <boxGeometry args={[w - 0.18, h * 0.52, d - 0.18]} />
              <meshStandardMaterial color="#d8eef8" roughness={0.15} />
            </mesh>
            <mesh position={[w * 0.42, h + 0.12, 0]} material={secondaryMat} castShadow>
              <cylinderGeometry args={[0.022, 0.022, 0.24, 10]} />
            </mesh>
          </group>
        );

      case 'shower':
        return (
          <group>
            <mesh position={[0, 0.04, 0]} material={primaryMat} receiveShadow>
              <boxGeometry args={[w, 0.08, d]} />
            </mesh>
            <mesh position={[w * 0.5 - 0.02, h * 0.5, 0]} material={glassMat}>
              <boxGeometry args={[0.02, h, d]} />
            </mesh>
            <mesh position={[0, h * 0.5, d * 0.5 - 0.02]} material={glassMat}>
              <boxGeometry args={[w, h, 0.02]} />
            </mesh>
            <mesh position={[0, h - 0.15, -d * 0.38]} material={secondaryMat}>
              <cylinderGeometry args={[0.1, 0.1, 0.03, 14]} />
            </mesh>
          </group>
        );

      case 'toilet':
        return (
          <group>
            <mesh position={[0, h * 0.52, -d * 0.32]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, h * 0.92, d * 0.3]} />
            </mesh>
            <mesh position={[0, h * 0.26, d * 0.12]} material={primaryMat} castShadow receiveShadow>
              <cylinderGeometry args={[w * 0.44, w * 0.36, h * 0.48, 16]} />
            </mesh>
          </group>
        );

      case 'mirror':
        return (
          <group>
            <mesh position={[0, h * 0.5, 0]} rotation={[Math.PI / 2, 0, 0]} material={secondaryMat} castShadow>
              <cylinderGeometry args={[w * 0.5, w * 0.5, d, 28]} />
            </mesh>
            <mesh position={[0, h * 0.5, d * 0.4]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[w * 0.46, w * 0.46, 0.015, 28]} />
              <meshStandardMaterial color="#e2ecf2" metalness={0.92} roughness={0.06} />
            </mesh>
          </group>
        );

      case 'chandelier':
      case 'pendant':
      case 'floor-lamp':
      case 'table-lamp':
      case 'sconce':
        return (
          <group>
            {arch === 'floor-lamp' && (
              <>
                <mesh position={[0, 0.03, 0]} material={primaryMat} castShadow>
                  <cylinderGeometry args={[0.18, 0.2, 0.05, 16]} />
                </mesh>
                <mesh position={[0, h * 0.46, 0]} material={primaryMat} castShadow>
                  <cylinderGeometry args={[0.016, 0.02, h * 0.88, 10]} />
                </mesh>
                <mesh position={[0, h * 0.9, 0]} material={emitMat} castShadow>
                  <cylinderGeometry args={[0.14, 0.22, 0.26, 16]} />
                </mesh>
              </>
            )}
            {arch === 'table-lamp' && (
              <>
                <mesh position={[0, h * 0.28, 0]} material={primaryMat} castShadow>
                  <cylinderGeometry args={[w * 0.26, w * 0.34, h * 0.54, 16]} />
                </mesh>
                <mesh position={[0, h * 0.72, 0]} material={emitMat} castShadow>
                  <cylinderGeometry args={[w * 0.36, w * 0.48, h * 0.46, 16]} />
                </mesh>
              </>
            )}
            {(arch === 'pendant' || arch === 'chandelier') && (
              <>
                <mesh position={[0, h * 0.72, 0]} material={primaryMat}>
                  <cylinderGeometry args={[0.01, 0.01, h * 0.55, 8]} />
                </mesh>
                <mesh position={[0, h * 0.28, 0]} material={primaryMat} castShadow>
                  <sphereGeometry args={[arch === 'chandelier' ? w * 0.24 : w * 0.44, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
                </mesh>
                <mesh position={[0, h * 0.22, 0]} material={emitMat}>
                  <sphereGeometry args={[0.09, 12, 12]} />
                </mesh>
              </>
            )}
            {arch === 'sconce' && (
              <mesh position={[0, h * 0.5, 0]} material={emitMat} castShadow>
                <cylinderGeometry args={[0.045, 0.045, h, 12]} />
              </mesh>
            )}
            {interiorLightsOn && (
              <pointLight
                position={[0, arch === 'pendant' || arch === 'chandelier' ? h * 0.12 : h * 0.82, 0]}
                intensity={arch === 'chandelier' ? 3.2 : 1.9}
                distance={7}
                decay={2}
                color="#ffe6bd"
              />
            )}
          </group>
        );

      case 'rug':
        return (
          <mesh position={[0, h * 0.5, 0]} material={primaryMat} receiveShadow>
            <boxGeometry args={[w, Math.max(0.015, h), d]} />
          </mesh>
        );

      case 'plant':
      case 'tree': {
        const potH = h * 0.26;
        return (
          <group>
            <mesh position={[0, potH * 0.5, 0]} material={secondaryMat} castShadow receiveShadow>
              <cylinderGeometry args={[w * 0.28, w * 0.22, potH, 14]} />
            </mesh>
            <mesh position={[0, potH + (h - potH) * 0.35, 0]} castShadow>
              <cylinderGeometry args={[0.03, 0.045, (h - potH) * 0.6, 8]} />
              <meshStandardMaterial color="#6d4f37" roughness={0.9} />
            </mesh>
            <mesh position={[0, potH + (h - potH) * 0.65, 0]} material={primaryMat} castShadow receiveShadow>
              <dodecahedronGeometry args={[Math.min(w, d) * 0.45, 1]} />
            </mesh>
            <mesh position={[w * 0.14, potH + (h - potH) * 0.55, d * 0.1]} material={primaryMat} castShadow>
              <dodecahedronGeometry args={[Math.min(w, d) * 0.32, 1]} />
            </mesh>
          </group>
        );
      }

      case 'wall-art':
        return (
          <group>
            <mesh position={[0, h * 0.5, 0]} material={secondaryMat} castShadow>
              <boxGeometry args={[w, h, d]} />
            </mesh>
            <mesh position={[0, h * 0.5, d * 0.42]} material={primaryMat}>
              <boxGeometry args={[w - 0.08, h - 0.08, 0.02]} />
            </mesh>
          </group>
        );

      case 'fireplace':
        return (
          <group>
            <mesh position={[0, h * 0.5, 0]} material={primaryMat} castShadow receiveShadow>
              <boxGeometry args={[w, h, d]} />
            </mesh>
            <mesh position={[0, h * 0.38, d * 0.22]} material={secondaryMat}>
              <boxGeometry args={[w * 0.62, h * 0.56, d * 0.6]} />
            </mesh>
            {interiorLightsOn && (
              <>
                <mesh position={[0, h * 0.24, d * 0.26]}>
                  <coneGeometry args={[0.16, 0.26, 8]} />
                  <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={2.5} />
                </mesh>
                <pointLight position={[0, h * 0.32, d * 0.48]} intensity={2.4} distance={6} decay={2} color="#ffae66" />
              </>
            )}
          </group>
        );

      case 'pool':
        return (
          <group>
            <mesh position={[0, h * 0.5, 0]} material={secondaryMat} receiveShadow>
              <boxGeometry args={[w, h, d]} />
            </mesh>
            <mesh position={[0, h + 0.005, 0]} receiveShadow>
              <boxGeometry args={[w - 0.34, 0.03, d - 0.34]} />
              <meshPhysicalMaterial color="#38bdf8" roughness={0.1} metalness={0.08} transmission={0.35} />
            </mesh>
          </group>
        );

      case 'pergola': {
        const post = 0.12;
        return (
          <group>
            {[-1, 1].map((sx) =>
              [-1, 1].map((sz) => (
                <mesh key={`${sx}${sz}`} position={[sx * (w * 0.5 - post), h * 0.5, sz * (d * 0.5 - post)]} material={primaryMat} castShadow>
                  <boxGeometry args={[post, h, post]} />
                </mesh>
              ))
            )}
            {Array.from({ length: 7 }).map((_, i) => (
              <mesh key={i} position={[-w * 0.45 + (i * w * 0.9) / 6, h - 0.06, 0]} material={secondaryMat} castShadow>
                <boxGeometry args={[0.07, 0.12, d]} />
              </mesh>
            ))}
          </group>
        );
      }

      case 'column':
        return (
          <mesh position={[0, h * 0.5, 0]} material={primaryMat} castShadow receiveShadow>
            <cylinderGeometry args={[w * 0.5, w * 0.5, h, 20]} />
          </mesh>
        );

      default:
        return (
          <mesh position={[0, h * 0.5, 0]} material={primaryMat} castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
          </mesh>
        );
    }
  };

  const model = useMemo(renderModel, [arch, w, h, d, primaryHex, primaryMat, secondaryMat, glassMat, emitMat, interiorLightsOn]);

  return (
    <group>
      <MergedModel3D model={model} />
      {isSelected && (
        <mesh position={[0, h * 0.5, 0]}>
          <boxGeometry args={[w + 0.06, h + 0.06, d + 0.06]} />
          <meshBasicMaterial color="#20bd57" wireframe />
        </mesh>
      )}
    </group>
  );
};
