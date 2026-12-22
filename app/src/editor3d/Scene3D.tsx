import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sky, TransformControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  ArrowsOutCardinal,
  BookmarkSimple,
  Camera,
  Eye,
  Footprints,
  Lightbulb,
  Play,
  Resize,
  Sparkle,
  SquareHalf,
  Stop,
  Sun,
} from '@phosphor-icons/react';
import { getThreeMaterial } from '../catalog/materials';
import { CustomModelLoader } from '../catalog/models/CustomModelLoader';
import { ProceduralFurniture } from '../catalog/models/ProceduralFurniture';
import {
  compileRoofGeometry,
  compileRoomSlabGeometry,
  compileWallGeometry,
} from '../core/compiler3d/buildFloorGeometry';
import { WALL_CUTAWAY_DATA } from '../core/exporters/wallCutaway';
import { computeFloorBounds, getNodeMap, getWallEndpoints } from '../core/geometry/planar';
import { useFloorCraftStore } from '../core/store/useFloorCraftStore';
import type { Floor, PlacedItem, Project, Vec2, Wall, WallCutawayMode } from '../core/schema/types';
import { Opening3D, Stair3D } from './ArchitecturalOpenings3D';
import { registerScene3DBridge } from './sceneBridge';

const WallMesh3D: React.FC<{
  wall: Wall;
  start: Vec2;
  end: Vec2;
  project: Project;
  isSelected: boolean;
  wallCutawayMode: WallCutawayMode;
  floorCenter: THREE.Vector3;
  onWallClick: (wallId: string) => void;
  onOpeningClick: (wallId: string, openingId: string) => void;
}> = ({
  wall,
  start,
  end,
  project,
  isSelected,
  wallCutawayMode,
  floorCenter,
  onWallClick,
  onOpeningClick,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const { camera, invalidate } = useThree();
  const compiled = useMemo(() => compileWallGeometry(wall, start, end), [wall, start, end]);

  const materials = useMemo(() => {
    const front = getThreeMaterial(
      compiled.frontMaterialId,
      compiled.frontColor,
      1,
      project.customTextures
    );
    const back = getThreeMaterial(
      compiled.backMaterialId,
      compiled.backColor,
      1,
      project.customTextures
    );
    const cap = new THREE.MeshStandardMaterial({
      color: isSelected ? '#20bd57' : '#d6dae0',
      roughness: 0.78,
    });
    return [front, back, cap];
  }, [
    compiled.frontMaterialId,
    compiled.frontColor,
    compiled.backMaterialId,
    compiled.backColor,
    isSelected,
    project.customTextures,
  ]);

  useEffect(() => {
    return () => {
      compiled.geometry.dispose();
    };
  }, [compiled.geometry]);

  useEffect(() => invalidate(), [invalidate, compiled, wallCutawayMode, floorCenter]);

  // Dynamic auto-cutaway for camera-facing perimeter walls in Orbit mode
  useFrame(() => {
    const grp = groupRef.current;
    if (!grp) return;
    let targetScaleY = 1;
    if (wallCutawayMode === 'low') {
      targetScaleY = 0.28;
    } else if (wallCutawayMode === 'auto') {
      const toWallX = compiled.midpoint.x - floorCenter.x;
      const toWallZ = compiled.midpoint.y - floorCenter.z;
      const toCamX = camera.position.x - floorCenter.x;
      const toCamZ = camera.position.z - floorCenter.z;
      const dot = toWallX * toCamX + toWallZ * toCamZ;
      const distWall = Math.hypot(toWallX, toWallZ);
      const distCam = Math.hypot(toCamX, toCamZ);
      // Lower outer walls that sit directly between orbit camera and room interior
      if (distWall > 1.4 && distCam > 4.2 && dot / (distWall * distCam) > 0.42) {
        targetScaleY = 0.16;
      }
    }
    if (Math.abs(grp.scale.y - targetScaleY) < 0.002) {
      grp.scale.y = targetScaleY;
      return;
    }
    grp.scale.y = THREE.MathUtils.lerp(grp.scale.y, targetScaleY, 0.14);
    invalidate();
  });

  return (
    <group ref={groupRef} userData={WALL_CUTAWAY_DATA}>
      <mesh
        geometry={compiled.geometry}
        material={materials}
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onWallClick(compiled.wallId);
        }}
      />
      {compiled.openings.map((op) => (
        <Opening3D
          key={op.opening.id}
          placement={op}
          isSelected={false}
          onSelect={() => onOpeningClick(compiled.wallId, op.opening.id)}
        />
      ))}
    </group>
  );
};

const RoomMeshes3D: React.FC<{
  floor: Floor;
  project: Project;
  showCeilings: boolean;
  onRoomClick: (roomId: string) => void;
}> = ({ floor, project, showCeilings, onRoomClick }) => {
  const selection = useFloorCraftStore((s) => s.selection);

  const built = useMemo(() => {
    return floor.rooms.map((room) => {
      const floorGeom = compileRoomSlabGeometry(room, room.floorElevation, 0.14 + Math.max(0, room.floorElevation));
      const ceilGeom =
        showCeilings && room.showCeiling
          ? compileRoomSlabGeometry(room, room.floorElevation + room.ceilingHeight, 0.08)
          : null;
      return { room, floorGeom, ceilGeom };
    });
  }, [floor.rooms, showCeilings]);

  useEffect(() => {
    return () => {
      built.forEach((b) => {
        b.floorGeom?.dispose();
        b.ceilGeom?.dispose();
      });
    };
  }, [built]);

  return (
    <group>
      {built.map(({ room, floorGeom, ceilGeom }) => {
        const isSel = selection.kind === 'room' && selection.ids.includes(room.id);
        const floorMat = getThreeMaterial(
          room.floorMaterial.materialId,
          room.floorMaterial.colorOverride,
          room.floorMaterial.scale ?? 1,
          project.customTextures
        );
        const ceilMat = getThreeMaterial(
          room.ceilingMaterial.materialId,
          room.ceilingMaterial.colorOverride,
          1,
          project.customTextures
        );
        return (
          <group key={room.id}>
            {floorGeom && (
              <mesh
                geometry={floorGeom}
                material={floorMat}
                receiveShadow
                onClick={(e) => {
                  e.stopPropagation();
                  onRoomClick(room.id);
                }}
              />
            )}
            {isSel && floorGeom && (
              <mesh geometry={floorGeom} position={[0, 0.015, 0]}>
                <meshBasicMaterial color="#20bd57" wireframe />
              </mesh>
            )}
            {ceilGeom && (
              <mesh geometry={ceilGeom} material={ceilMat} receiveShadow />
            )}
          </group>
        );
      })}
    </group>
  );
};

const Roof3D: React.FC<{ floor: Floor; project: Project }> = ({ floor, project }) => {
  const geom = useMemo(() => (floor.showRoof ? compileRoofGeometry(floor) : null), [floor]);
  const mat = useMemo(
    () =>
      getThreeMaterial(
        floor.roofMaterial.materialId,
        floor.roofMaterial.colorOverride,
        1,
        project.customTextures
      ),
    [floor.roofMaterial, project.customTextures]
  );

  useEffect(() => {
    return () => {
      geom?.dispose();
    };
  }, [geom]);

  if (!geom) return null;
  return <mesh geometry={geom} material={mat} castShadow receiveShadow />;
};

const SelectableItem3D: React.FC<{
  item: PlacedItem;
  project: Project;
  isSelected: boolean;
  showGizmo: boolean;
  transformMode: 'translate' | 'rotate' | 'scale';
  orbitRef: React.RefObject<OrbitControlsImpl | null>;
  onSelect: () => void;
}> = ({ item, project, isSelected, showGizmo, transformMode, orbitRef, onSelect }) => {
  const groupRef = useRef<THREE.Group>(null);
  const updateItem = useFloorCraftStore((s) => s.updateItem);
  const pushHistoryCheckpoint = useFloorCraftStore((s) => s.pushHistoryCheckpoint);
  const customAsset = item.customModelId
    ? project.customModels.find((m) => m.id === item.customModelId)
    : undefined;

  const commitTransform = () => {
    const g = groupRef.current;
    if (!g) return;
    if (transformMode === 'translate') {
      updateItem(
        item.id,
        {
          x: Number(g.position.x.toFixed(3)),
          z: Math.max(0, Number(g.position.y.toFixed(3))),
          y: Number(g.position.z.toFixed(3)),
        },
        false
      );
    } else if (transformMode === 'rotate') {
      updateItem(
        item.id,
        {
          rotX: Number(g.rotation.x.toFixed(4)),
          rotY: Number((-g.rotation.y).toFixed(4)),
          rotZ: Number(g.rotation.z.toFixed(4)),
        },
        false
      );
    } else if (transformMode === 'scale') {
      updateItem(
        item.id,
        {
          width: Math.max(0.15, Number((item.width * g.scale.x).toFixed(3))),
          height: Math.max(0.1, Number((item.height * g.scale.y).toFixed(3))),
          depth: Math.max(0.12, Number((item.depth * g.scale.z).toFixed(3))),
        },
        false
      );
      g.scale.set(1, 1, 1);
    }
  };

  return (
    <>
      <group
        ref={groupRef}
        position={[item.x, item.z, item.y]}
        rotation={[item.rotX, -item.rotY, item.rotZ]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        {customAsset ? (
          <CustomModelLoader item={item} asset={customAsset} isSelected={isSelected} />
        ) : (
          <ProceduralFurniture
            item={item}
            interiorLightsOn={project.environment.interiorLightsOn}
            customTextures={project.customTextures}
            isSelected={isSelected}
          />
        )}
      </group>

      {showGizmo && isSelected && !item.locked && (
        <TransformControls
          object={groupRef as React.RefObject<THREE.Group>}
          mode={transformMode}
          size={0.75}
          onMouseDown={() => {
            pushHistoryCheckpoint();
            if (orbitRef.current) orbitRef.current.enabled = false;
          }}
          onMouseUp={() => {
            commitTransform();
            if (orbitRef.current) orbitRef.current.enabled = true;
          }}
        />
      )}
    </>
  );
};

const CameraRig3D: React.FC<{
  project: Project;
  activeFloor: Floor;
  exportGroupRef: React.RefObject<THREE.Group | null>;
  orbitRef: React.RefObject<OrbitControlsImpl | null>;
  tourPlaying: boolean;
}> = ({ project, activeFloor, exportGroupRef, orbitRef, tourPlaying }) => {
  const { gl, scene, camera, invalidate } = useThree();
  const cameraMode = useFloorCraftStore((s) => s.cameraMode);
  const cameraRequest = useFloorCraftStore((s) => s.cameraRequest);
  const requestCamera = useFloorCraftStore((s) => s.requestCamera);

  const keysRef = useRef<Set<string>>(new Set());
  const lookDragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const yawPitchRef = useRef<{ yaw: number; pitch: number }>({ yaw: 0, pitch: -0.05 });
  const tourClockRef = useRef(0);

  useEffect(() => invalidate(), [invalidate, cameraMode, tourPlaying]);

  // Textures finish loading outside React, so nothing else would redraw the scene with them.
  useEffect(() => {
    const manager = THREE.DefaultLoadingManager;
    const previous = manager.onLoad;
    manager.onLoad = () => {
      previous?.();
      invalidate();
    };
    return () => {
      manager.onLoad = previous;
    };
  }, [invalidate]);

  // Register live Three.js bridge for Phase 5 Render Studio, 360 Panorama, and GLTF/OBJ export
  useEffect(() => {
    registerScene3DBridge({
      gl,
      scene,
      camera: camera as THREE.PerspectiveCamera,
      exportGroup: exportGroupRef.current,
      getCameraState: () => {
        const t = orbitRef.current?.target ?? new THREE.Vector3();
        return {
          position: {
            x: Number(camera.position.x.toFixed(3)),
            y: Number(camera.position.y.toFixed(3)),
            z: Number(camera.position.z.toFixed(3)),
          },
          target: {
            x: Number(t.x.toFixed(3)),
            y: Number(t.y.toFixed(3)),
            z: Number(t.z.toFixed(3)),
          },
          fov: (camera as THREE.PerspectiveCamera).fov || 50,
        };
      },
    });
    return () => registerScene3DBridge(null);
  }, [gl, scene, camera, exportGroupRef, orbitRef]);

  // Apply explicit camera bookmark jump
  useEffect(() => {
    if (!cameraRequest) return;
    camera.position.set(
      cameraRequest.position.x,
      cameraRequest.position.y,
      cameraRequest.position.z
    );
    if (orbitRef.current) {
      orbitRef.current.target.set(
        cameraRequest.target.x,
        cameraRequest.target.y,
        cameraRequest.target.z
      );
      orbitRef.current.update();
    } else {
      camera.lookAt(cameraRequest.target.x, cameraRequest.target.y, cameraRequest.target.z);
    }
    const dir = new THREE.Vector3()
      .subVectors(
        new THREE.Vector3(cameraRequest.target.x, cameraRequest.target.y, cameraRequest.target.z),
        camera.position
      )
      .normalize();
    yawPitchRef.current = {
      yaw: Math.atan2(-dir.x, -dir.z),
      pitch: Math.asin(THREE.MathUtils.clamp(dir.y, -0.95, 0.95)),
    };
    requestCamera(null);
    invalidate();
  }, [cameraRequest, camera, orbitRef, requestCamera, invalidate]);

  // Position eye-level camera inside first room when entering Walkthrough mode
  useEffect(() => {
    if (cameraMode === 'walkthrough') {
      const firstRoom = activeFloor.rooms[0];
      const cx = firstRoom ? firstRoom.centroid.x : 0;
      const cz = firstRoom ? firstRoom.centroid.y : 0;
      const eyeY = activeFloor.elevationY + 1.65;
      camera.position.set(cx, eyeY, cz + 1.2);
      yawPitchRef.current = { yaw: 0, pitch: -0.04 };
      invalidate();
    }
  }, [cameraMode, activeFloor.id, activeFloor.elevationY, activeFloor.rooms, camera, invalidate]);

  // Keyboard & drag-look listeners for Walkthrough
  useEffect(() => {
    if (cameraMode !== 'walkthrough') return;
    const dom = gl.domElement;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keysRef.current.add(e.code);
      invalidate();
    };
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 0 || e.button === 2) {
        lookDragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!lookDragRef.current.active) return;
      const dx = e.clientX - lookDragRef.current.lastX;
      const dy = e.clientY - lookDragRef.current.lastY;
      lookDragRef.current.lastX = e.clientX;
      lookDragRef.current.lastY = e.clientY;
      yawPitchRef.current.yaw -= dx * 0.0045;
      yawPitchRef.current.pitch = THREE.MathUtils.clamp(
        yawPitchRef.current.pitch - dy * 0.004,
        -1.2,
        1.2
      );
      invalidate();
    };
    const onPointerUp = () => {
      lookDragRef.current.active = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      keysRef.current.clear();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [cameraMode, gl, invalidate]);

  // Walkthrough movement & Auto-Tour playback
  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);

    if (tourPlaying) {
      invalidate();
      tourClockRef.current += dt * 0.22;
      const waypoints =
        activeFloor.rooms.length > 0
          ? activeFloor.rooms.map((r) => new THREE.Vector3(r.centroid.x, activeFloor.elevationY + 1.65, r.centroid.y))
          : [new THREE.Vector3(0, 1.65, 2), new THREE.Vector3(2, 1.65, -2)];
      const idx = Math.floor(tourClockRef.current) % waypoints.length;
      const nextIdx = (idx + 1) % waypoints.length;
      const frac = tourClockRef.current - Math.floor(tourClockRef.current);
      const smooth = frac * frac * (3 - 2 * frac);
      const pos = new THREE.Vector3().lerpVectors(waypoints[idx], waypoints[nextIdx], smooth);
      camera.position.lerp(pos, 0.08);
      const lookTarget = waypoints[nextIdx].clone();
      lookTarget.y = activeFloor.elevationY + 1.35;
      camera.lookAt(lookTarget);
      return;
    }

    if (cameraMode !== 'walkthrough') return;

    const { yaw, pitch } = yawPitchRef.current;
    const euler = new THREE.Euler(pitch, yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    const speed = 3.6 * dt;
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, yaw, 0));
    const right = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0, yaw, 0));
    const keys = keysRef.current;
    if (keys.size > 0) invalidate();

    if (keys.has('KeyW') || keys.has('ArrowUp')) camera.position.addScaledVector(forward, speed);
    if (keys.has('KeyS') || keys.has('ArrowDown')) camera.position.addScaledVector(forward, -speed);
    if (keys.has('KeyD') || keys.has('ArrowRight')) camera.position.addScaledVector(right, speed);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) camera.position.addScaledVector(right, -speed);
    if (keys.has('KeyE')) camera.position.y += speed * 0.6;
    if (keys.has('KeyQ')) camera.position.y = Math.max(0.5, camera.position.y - speed * 0.6);
  });

  return null;
};

const FloorGroup3D: React.FC<{
  floor: Floor;
  project: Project;
  isActiveFloor: boolean;
  wallCutawayMode: WallCutawayMode;
  showCeilings: boolean;
  orbitRef: React.RefObject<OrbitControlsImpl | null>;
}> = ({ floor, project, isActiveFloor, wallCutawayMode, showCeilings, orbitRef }) => {
  const selection = useFloorCraftStore((s) => s.selection);
  const activeTool = useFloorCraftStore((s) => s.activeTool);
  const eyedropperSample = useFloorCraftStore((s) => s.eyedropperSample);
  const transformMode3D = useFloorCraftStore((s) => s.transformMode3D);
  const cameraMode = useFloorCraftStore((s) => s.cameraMode);

  const {
    setSelection,
    setEyedropperSample,
    applyMaterialRef,
    notify,
  } = useFloorCraftStore();

  const nodeMap = useMemo(() => getNodeMap(floor.nodes), [floor.nodes]);
  const floorCenter = useMemo(() => {
    const b = computeFloorBounds(floor);
    return new THREE.Vector3((b.minX + b.maxX) * 0.5, floor.elevationY, (b.minY + b.maxY) * 0.5);
  }, [floor]);

  const effectiveCutaway: WallCutawayMode =
    cameraMode === 'walkthrough' || !isActiveFloor ? 'full' : wallCutawayMode;

  const handleWallClick = (wallId: string) => {
    if (activeTool === 'eyedropper') {
      const w = floor.walls.find((x) => x.id === wallId);
      if (!w) return;
      if (!eyedropperSample) {
        setEyedropperSample({
          materialId: w.frontMaterial.materialId,
          colorOverride: w.frontMaterial.colorOverride,
          sourceLabel: 'Wall finish',
        });
        notify('Sampled wall finish in 3D. Click another wall or floor to paint.', 'success');
      } else {
        const ref = { materialId: eyedropperSample.materialId, colorOverride: eyedropperSample.colorOverride };
        applyMaterialRef('wall-front', wallId, ref);
        applyMaterialRef('wall-back', wallId, ref);
        notify('Painted wall in 3D', 'success');
      }
      return;
    }
    setSelection({ kind: 'wall', ids: [wallId] });
  };

  const handleRoomClick = (roomId: string) => {
    if (activeTool === 'eyedropper') {
      const r = floor.rooms.find((x) => x.id === roomId);
      if (!r) return;
      if (!eyedropperSample) {
        setEyedropperSample({
          materialId: r.floorMaterial.materialId,
          colorOverride: r.floorMaterial.colorOverride,
          sourceLabel: r.name,
        });
        notify(`Sampled floor from ${r.name}. Click another room or wall to apply.`, 'success');
      } else {
        applyMaterialRef('room-floor', roomId, {
          materialId: eyedropperSample.materialId,
          colorOverride: eyedropperSample.colorOverride,
        });
        notify(`Painted ${r.name} floor`, 'success');
      }
      return;
    }
    setSelection({ kind: 'room', ids: [roomId] });
  };

  return (
    <group position={[0, floor.elevationY, 0]}>
      <RoomMeshes3D
        floor={floor}
        project={project}
        showCeilings={showCeilings}
        onRoomClick={handleRoomClick}
      />

      {floor.walls.map((wall) => {
        const ends = wall.hidden ? null : getWallEndpoints(wall, nodeMap);
        if (!ends) return null;
        return (
          <WallMesh3D
            key={wall.id}
            wall={wall}
            start={ends.start}
            end={ends.end}
            project={project}
            isSelected={selection.kind === 'wall' && selection.ids.includes(wall.id)}
            wallCutawayMode={effectiveCutaway}
            floorCenter={floorCenter}
            onWallClick={handleWallClick}
            onOpeningClick={(wallId, openingId) =>
              setSelection({ kind: 'opening', ids: [openingId], parentWallId: wallId })
            }
          />
        );
      })}

      {floor.items
        .filter((i) => !i.hidden)
        .map((item) => (
          <SelectableItem3D
            key={item.id}
            item={item}
            project={project}
            isSelected={selection.kind === 'item' && selection.ids.includes(item.id)}
            showGizmo={isActiveFloor && cameraMode === 'orbit' && selection.ids.length === 1}
            transformMode={transformMode3D}
            orbitRef={orbitRef}
            onSelect={() => {
              if (activeTool === 'eyedropper') {
                if (!eyedropperSample) {
                  setEyedropperSample({
                    materialId: item.primaryMaterialId || 'paint-white',
                    colorOverride: item.primaryColor,
                    sourceLabel: item.name,
                  });
                  notify(`Sampled ${item.name}. Click another object to paint.`, 'success');
                } else {
                  applyMaterialRef('item', item.id, {
                    materialId: eyedropperSample.materialId,
                    colorOverride: eyedropperSample.colorOverride,
                  });
                  notify(`Applied finish to ${item.name}`, 'success');
                }
                return;
              }
              setSelection({ kind: 'item', ids: [item.id] });
            }}
          />
        ))}

      {floor.stairs
        .filter((s) => !s.hidden)
        .map((st) => (
          <Stair3D
            key={st.id}
            stair={st}
            customTextures={project.customTextures}
            isSelected={selection.kind === 'stair' && selection.ids.includes(st.id)}
            onSelect={() => setSelection({ kind: 'stair', ids: [st.id] })}
          />
        ))}

      <Roof3D floor={floor} project={project} />
    </group>
  );
};

export const Scene3D: React.FC = () => {
  const project = useFloorCraftStore((s) => s.getActiveProject());
  const activeFloor = useFloorCraftStore((s) => s.getActiveFloor());
  const cameraMode = useFloorCraftStore((s) => s.cameraMode);
  const wallCutawayMode = useFloorCraftStore((s) => s.wallCutawayMode);
  const transformMode3D = useFloorCraftStore((s) => s.transformMode3D);
  const selection = useFloorCraftStore((s) => s.selection);

  const {
    setCameraMode,
    setWallCutawayMode,
    setTransformMode3D,
    clearSelection,
    updateEnvironment,
    addCameraBookmark,
    requestCamera,
    setModal,
  } = useFloorCraftStore();

  const orbitRef = useRef<OrbitControlsImpl | null>(null);
  const exportGroupRef = useRef<THREE.Group | null>(null);
  const [tourPlaying, setTourPlaying] = useState(false);

  if (!project || !activeFloor) return null;

  const env = project.environment;
  const azRad = (env.sunAzimuth * Math.PI) / 180;
  const elRad = (env.sunElevation * Math.PI) / 180;
  const sunDist = 28;
  const sunPos: [number, number, number] = [
    Math.cos(elRad) * Math.sin(azRad) * sunDist,
    Math.sin(elRad) * sunDist,
    Math.cos(elRad) * Math.cos(azRad) * sunDist,
  ];

  const skyBg =
    env.skyPreset === 'evening'
      ? '#162033'
      : env.skyPreset === 'golden'
        ? '#f4d9be'
        : env.skyPreset === 'overcast'
          ? '#d6dde5'
          : '#dfeaf4';

  const sunColor =
    env.skyPreset === 'evening'
      ? '#9db7e6'
      : env.skyPreset === 'golden'
        ? '#ffbe7b'
        : '#fffaf0';

  const showCeilings = cameraMode === 'walkthrough' || activeFloor.showRoof;

  const handleSaveViewpoint = () => {
    const camState = orbitRef.current
      ? {
          position: {
            x: Number(orbitRef.current.object.position.x.toFixed(2)),
            y: Number(orbitRef.current.object.position.y.toFixed(2)),
            z: Number(orbitRef.current.object.position.z.toFixed(2)),
          },
          target: {
            x: Number(orbitRef.current.target.x.toFixed(2)),
            y: Number(orbitRef.current.target.y.toFixed(2)),
            z: Number(orbitRef.current.target.z.toFixed(2)),
          },
        }
      : { position: { x: 8, y: 7, z: 8 }, target: { x: 0, y: 1, z: 0 } };
    addCameraBookmark({
      name: `View ${project.cameras.length + 1}`,
      position: camState.position,
      target: camState.target,
      fov: 48,
      mode: cameraMode,
    });
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#dfeaf4]">
      <Canvas
        shadows
        frameloop="demand"
        dpr={[1, 2]}
        gl={{ preserveDrawingBuffer: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
        camera={{ position: [9.5, 8.5, 9.8], fov: 46, near: 0.08, far: 180 }}
        onPointerMissed={() => clearSelection()}
      >
        <color attach="background" args={[skyBg]} />
        <fog attach="fog" args={[skyBg, 26, 82]} />

        {env.skyPreset !== 'evening' && (
          <Sky
            sunPosition={sunPos}
            turbidity={env.skyPreset === 'overcast' ? 10 : 4}
            rayleigh={env.skyPreset === 'golden' ? 2.5 : 0.9}
          />
        )}

        <ambientLight intensity={env.skyPreset === 'evening' ? 0.22 : env.ambientIntensity} />
        <hemisphereLight
          args={[
            env.skyPreset === 'evening' ? '#4a618c' : '#eef6ff',
            '#c8bfa8',
            env.skyPreset === 'evening' ? 0.28 : 0.65,
          ]}
        />
        <directionalLight
          position={sunPos}
          intensity={env.skyPreset === 'evening' ? 0.45 : env.sunIntensity}
          color={sunColor}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-18}
          shadow-camera-right={18}
          shadow-camera-top={18}
          shadow-camera-bottom={-18}
          shadow-bias={-0.0004}
        />

        {/* Subtle surrounding ground */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.15, 0]} receiveShadow>
          <planeGeometry args={[120, 120]} />
          <meshStandardMaterial
            color={env.skyPreset === 'evening' ? '#243129' : '#d5dfd0'}
            roughness={0.96}
          />
        </mesh>

        {/* Exportable Architecture Group */}
        <group ref={exportGroupRef} name="FloorCraftModel">
          {project.floors.map((fl) => (
            <FloorGroup3D
              key={fl.id}
              floor={fl}
              project={project}
              isActiveFloor={fl.id === activeFloor.id}
              wallCutawayMode={wallCutawayMode}
              showCeilings={showCeilings}
              orbitRef={orbitRef}
            />
          ))}
        </group>

        {cameraMode === 'orbit' && !tourPlaying && (
          <OrbitControls
            ref={orbitRef}
            makeDefault
            enableDamping
            dampingFactor={0.08}
            maxPolarAngle={Math.PI * 0.485}
            minDistance={1.5}
            maxDistance={46}
          />
        )}

        <CameraRig3D
          project={project}
          activeFloor={activeFloor}
          exportGroupRef={exportGroupRef}
          orbitRef={orbitRef}
          tourPlaying={tourPlaying}
        />
      </Canvas>

      {/* Top Floating 3D Controls Bar (Unified Responsive Flex — Never Overlaps) */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {/* Orbit vs 360 Walkthrough */}
          <div className="flex items-center rounded-xl border border-[#e2e5e9] bg-white/95 p-1 shadow-sm backdrop-blur">
            <button
              type="button"
              onClick={() => {
                setTourPlaying(false);
                setCameraMode('orbit');
              }}
              className={`fc-transition flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap ${
                cameraMode === 'orbit' && !tourPlaying
                  ? 'bg-[#111315] text-white'
                  : 'text-[#374151] hover:bg-[#f1f3f5]'
              }`}
            >
              <Eye size={13} />
              Orbit
            </button>
            <button
              type="button"
              onClick={() => {
                setTourPlaying(false);
                setCameraMode('walkthrough');
              }}
              className={`fc-transition flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap ${
                cameraMode === 'walkthrough' && !tourPlaying
                  ? 'bg-[#20bd57] text-white'
                  : 'text-[#374151] hover:bg-[#f1f3f5]'
              }`}
            >
              <Footprints size={13} />
              360° Walk
            </button>
            <button
              type="button"
              onClick={() => setTourPlaying((p) => !p)}
              className={`fc-transition flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap ${
                tourPlaying ? 'bg-[#2563eb] text-white' : 'text-[#374151] hover:bg-[#f1f3f5]'
              }`}
              title="Play automated room to room virtual tour"
            >
              {tourPlaying ? <Stop size={13} /> : <Play size={13} />}
              Tour
            </button>
          </div>

          {/* Wall Cutaway Toggle */}
          <div className="flex items-center rounded-xl border border-[#e2e5e9] bg-white/95 p-1 shadow-sm backdrop-blur">
            {(['auto', 'full', 'low'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setWallCutawayMode(m)}
                className={`fc-transition rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap ${
                  wallCutawayMode === m
                    ? 'bg-[#e9f9ef] text-[#116431]'
                    : 'text-[#4b5563] hover:bg-[#f1f3f5]'
                }`}
                title={
                  m === 'auto'
                    ? 'Automatically hide camera facing walls'
                    : m === 'full'
                      ? 'Show all walls at full height'
                      : 'Dollhouse low wall cutaway'
                }
              >
                {m === 'auto' ? 'Cutaway' : m === 'full' ? 'Full' : 'Low'}
              </button>
            ))}
          </div>

          {/* 3D Transform Gizmo Mode (when item selected) */}
          {selection.kind === 'item' && selection.ids.length === 1 && cameraMode === 'orbit' && (
            <div className="flex items-center gap-1 rounded-xl border border-[#20bd57] bg-white/95 p-1 shadow-sm backdrop-blur">
              <button
                type="button"
                onClick={() => setTransformMode3D('translate')}
                className={`rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap ${
                  transformMode3D === 'translate' ? 'bg-[#20bd57] text-white' : 'text-[#374151]'
                }`}
              >
                <ArrowsOutCardinal size={13} className="inline mr-1" />
                Move
              </button>
              <button
                type="button"
                onClick={() => setTransformMode3D('rotate')}
                className={`rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap ${
                  transformMode3D === 'rotate' ? 'bg-[#20bd57] text-white' : 'text-[#374151]'
                }`}
              >
                <SquareHalf size={13} className="inline mr-1" />
                Rotate
              </button>
              <button
                type="button"
                onClick={() => setTransformMode3D('scale')}
                className={`rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap ${
                  transformMode3D === 'scale' ? 'bg-[#20bd57] text-white' : 'text-[#374151]'
                }`}
              >
                <Resize size={13} className="inline mr-1" />
                Scale
              </button>
            </div>
          )}
        </div>

        {/* Lighting & Snapshot Quick Bar */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-xl border border-[#e2e5e9] bg-white/95 p-1 shadow-sm backdrop-blur">
            {(['daylight', 'golden', 'overcast', 'evening'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => updateEnvironment({ skyPreset: preset })}
                className={`fc-transition rounded-lg px-2 py-1 text-xs font-semibold capitalize whitespace-nowrap ${
                  env.skyPreset === preset
                    ? 'bg-[#111315] text-white'
                    : 'text-[#4b5563] hover:bg-[#f1f3f5]'
                }`}
              >
                {preset}
              </button>
            ))}
            <button
              type="button"
              onClick={() => updateEnvironment({ interiorLightsOn: !env.interiorLightsOn })}
              className={`fc-transition ml-0.5 flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap ${
                env.interiorLightsOn
                  ? 'bg-[#fef3c7] text-[#92400e]'
                  : 'text-[#6b7280] hover:bg-[#f1f3f5]'
              }`}
              title="Toggle interior lamps and chandeliers"
            >
              <Lightbulb size={13} weight={env.interiorLightsOn ? 'fill' : 'regular'} />
              Lamps
            </button>
          </div>

          <button
            type="button"
            onClick={() => setModal('render', true)}
            className="fc-transition flex items-center gap-1.5 rounded-xl bg-[#20bd57] px-3 py-1.5 text-xs font-semibold text-white shadow-sm whitespace-nowrap hover:bg-[#199f47] active:scale-[0.98]"
          >
            <Camera size={14} weight="bold" />
            Render & 360°
          </button>
        </div>
      </div>

      {/* Bottom Camera Bookmarks & Walkthrough Hint */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-[#e2e5e9] bg-white/95 px-2.5 py-1.5 shadow-sm backdrop-blur">
          <Sun size={14} className="text-[#d97706]" />
          <span className="text-xs font-medium text-[#4b5563]">Sun</span>
          <input
            type="range"
            min={0}
            max={360}
            value={env.sunAzimuth}
            onChange={(e) => updateEnvironment({ sunAzimuth: Number(e.target.value) })}
            className="w-20 accent-[#20bd57]"
            aria-label="Sun azimuth angle"
          />
          <button
            type="button"
            onClick={handleSaveViewpoint}
            className="ml-2 flex items-center gap-1 rounded-lg border border-[#e2e5e9] px-2 py-1 text-xs font-semibold text-[#111315] hover:bg-[#f1f3f5]"
          >
            <BookmarkSimple size={13} />
            Save view
          </button>
          {project.cameras.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => {
                setTourPlaying(false);
                setCameraMode(cam.mode);
                requestCamera(cam);
              }}
              className="rounded-lg bg-[#f1f3f5] px-2 py-1 text-xs font-medium text-[#374151] hover:bg-[#e9f9ef] hover:text-[#116431]"
            >
              {cam.name}
            </button>
          ))}
        </div>

        {cameraMode === 'walkthrough' && !tourPlaying && (
          <div className="rounded-full bg-[#111315]/85 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur">
            <Sparkle size={13} className="inline mr-1.5 text-[#25e459]" />
            Drag to look 360° · W A S D / Arrows to walk · Q / E eye height
          </div>
        )}
      </div>
    </div>
  );
};
