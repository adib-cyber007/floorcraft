import { BUILTIN_MATERIALS } from '../../catalog/materials';
import { CATALOG_ITEMS } from '../../catalog/registry';
import { computeFloorBounds } from '../geometry/planar';
import { formatArea, formatCurrency } from '../geometry/units';
import type { Floor, Project, Room, RoomType } from '../schema/types';
import {
  DESIGN_STYLES,
  generateSmartRoomLayout,
  type DesignStyleId,
} from './smartFurnish';

export type CopilotAction =
  | { type: 'furnish-room'; roomId: string; roomFunction: RoomType; styleId: DesignStyleId }
  | { type: 'set-room-floor'; roomId: string; materialId: string }
  | { type: 'set-all-walls'; materialId: string }
  | { type: 'add-items'; items: Array<{ catalogId: string; x: number; y: number }> }
  | { type: 'stamp-room'; cx: number; cy: number; width: number; depth: number; preset: 'rectangle' | 'l-shape' | 't-shape' | 'octagon' }
  | { type: 'set-environment'; patch: Partial<Project['environment']> }
  | { type: 'set-units'; units: 'metric' | 'imperial' }
  | { type: 'toggle-roof'; show: boolean; style?: 'flat' | 'gabled' | 'hipped' }
  | { type: 'rotate-floor'; angleDeg: number }
  | { type: 'open-budget' }
  | { type: 'none' };

export interface CopilotReply {
  message: string;
  actions: CopilotAction[];
}

function findTargetRoom(prompt: string, floor: Floor): Room | undefined {
  const lower = prompt.toLowerCase();
  for (const r of floor.rooms) {
    if (lower.includes(r.name.toLowerCase()) || lower.includes(r.roomType)) {
      return r;
    }
  }
  return floor.rooms[0];
}

function detectStyle(prompt: string): DesignStyleId {
  const l = prompt.toLowerCase();
  if (l.includes('midcentury') || l.includes('walnut') || l.includes('warm') || l.includes('cognac')) return 'midcentury';
  if (l.includes('boutique') || l.includes('emerald') || l.includes('luxury') || l.includes('velvet')) return 'boutique';
  if (l.includes('industrial') || l.includes('loft') || l.includes('brick') || l.includes('concrete')) return 'industrial';
  return 'nordic';
}

function detectRoomFunction(prompt: string, fallback: RoomType): RoomType {
  const l = prompt.toLowerCase();
  if (l.includes('bed')) return 'bedroom';
  if (l.includes('kitchen')) return 'kitchen';
  if (l.includes('bath')) return 'bathroom';
  if (l.includes('dining')) return 'dining';
  if (l.includes('office') || l.includes('study')) return 'office';
  if (l.includes('living') || l.includes('lounge')) return 'living';
  return fallback === 'other' ? 'living' : fallback;
}

function matchMaterial(prompt: string) {
  const l = prompt.toLowerCase();
  // Exact keyword match on material names
  return BUILTIN_MATERIALS.find((m) => {
    const words = m.name.toLowerCase().split(' ');
    return l.includes(m.name.toLowerCase()) || words.some((w) => w.length > 3 && l.includes(w));
  });
}

/**
 * Deterministic spatial command interpreter for the FloorCraft AI Design Copilot.
 * Works 100% locally offline with zero API keys required.
 */
export function interpretCopilotPrompt(
  prompt: string,
  project: Project,
  floor: Floor
): CopilotReply {
  const lower = prompt.toLowerCase().trim();
  const actions: CopilotAction[] = [];
  const messages: string[] = [];

  if (!lower) {
    return { message: 'Enter a design request to update your floor plan.', actions: [] };
  }

  // 1. Analyze / Audit / Summary
  if (lower.includes('analyze') || lower.includes('audit') || lower.includes('summary') || lower.includes('report')) {
    const totalArea = floor.rooms.reduce((a, r) => a + r.area, 0);
    const totalFurnCost = floor.items.reduce((a, i) => a + (i.price ?? 0), 0);
    const roomSummary = floor.rooms
      .map((r) => `${r.name} (${formatArea(r.area, project.units)})`)
      .join(', ');
    const tips: string[] = [];
    if (floor.rooms.some((r) => r.area > 12) && floor.items.length < 4) {
      tips.push('Try Auto Furnish to populate empty rooms with scaled furniture.');
    }
    if (!floor.walls.some((w) => w.openings.some((o) => o.kind.includes('window')))) {
      tips.push('Consider adding exterior windows for natural daylighting in 3D.');
    }
    return {
      message: `${project.name} (${floor.name}): ${formatArea(totalArea, project.units)} across ${floor.rooms.length} rooms (${roomSummary || 'no enclosed rooms yet'}), ${floor.walls.length} walls, ${floor.items.length} placed items (~${formatCurrency(totalFurnCost)}). ${tips.join(' ')}`,
      actions: [],
    };
  }

  // 2. Smart Auto Furnish
  if (lower.includes('furnish') || lower.includes('decorate') || lower.includes('restyle') || lower.includes('stage')) {
    const styleId = detectStyle(lower);
    const styleName = DESIGN_STYLES.find((s) => s.id === styleId)?.name ?? 'Nordic Minimal';
    if (lower.includes('all rooms') || lower.includes('entire') || lower.includes('whole')) {
      for (const r of floor.rooms) {
        actions.push({
          type: 'furnish-room',
          roomId: r.id,
          roomFunction: r.roomType === 'other' ? 'living' : r.roomType,
          styleId,
        });
      }
      messages.push(`Furnished all ${floor.rooms.length} rooms in ${styleName} style.`);
    } else {
      const target = findTargetRoom(lower, floor);
      if (target) {
        const fn = detectRoomFunction(lower, target.roomType);
        const preview = generateSmartRoomLayout(target, fn, styleId);
        actions.push({ type: 'furnish-room', roomId: target.id, roomFunction: fn, styleId });
        messages.push(preview.summary);
      } else {
        messages.push('Draw or stamp a closed room first so I can furnish it accurately.');
      }
    }
  }

  // 3. Add / Stamp Room
  if ((lower.includes('add') || lower.includes('create') || lower.includes('stamp')) && lower.includes('room')) {
    const dimMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:x|by)\s*(\d+(?:\.\d+)?)/);
    const w = dimMatch ? Math.max(2, Math.min(14, Number(dimMatch[1]))) : 4.5;
    const d = dimMatch ? Math.max(2, Math.min(14, Number(dimMatch[2]))) : 3.6;
    const b = computeFloorBounds(floor);
    const cx = floor.nodes.length > 0 ? Number((b.maxX + w * 0.5 + 0.5).toFixed(2)) : 0;
    const cy = floor.nodes.length > 0 ? Number(((b.minY + b.maxY) * 0.5).toFixed(2)) : 0;
    const preset = lower.includes('l shape') || lower.includes('l-shape')
      ? 'l-shape'
      : lower.includes('octagon')
        ? 'octagon'
        : 'rectangle';
    actions.push({ type: 'stamp-room', cx, cy, width: w, depth: d, preset });
    messages.push(`Stamped a ${w}m × ${d}m ${preset} room beside your current layout.`);
  }

  // 4. Paint Walls / Floor Material Change
  if (lower.includes('paint') || lower.includes('wall') || lower.includes('floor')) {
    const mat = matchMaterial(lower);
    if (mat) {
      if (lower.includes('floor') || lower.includes('tile') || lower.includes('oak') || lower.includes('wood') || lower.includes('marble')) {
        const target = findTargetRoom(lower, floor);
        if (target) {
          actions.push({ type: 'set-room-floor', roomId: target.id, materialId: mat.id });
          messages.push(`Updated ${target.name} flooring to ${mat.name}.`);
        }
      }
      if (lower.includes('wall') || lower.includes('paint') || lower.includes('brick')) {
        actions.push({ type: 'set-all-walls', materialId: mat.id });
        messages.push(`Applied ${mat.name} finish across floor walls.`);
      }
    }
  }

  // 5. Place Specific Catalog Items
  if ((lower.includes('add') || lower.includes('place') || lower.includes('put')) && !lower.includes('room')) {
    const targetRoom = findTargetRoom(lower, floor);
    const baseX = targetRoom ? targetRoom.centroid.x : 0;
    const baseY = targetRoom ? targetRoom.centroid.y : 0;
    const matched = CATALOG_ITEMS.filter((c) => {
      const n = c.name.toLowerCase();
      return (
        lower.includes(n) ||
        c.tags.some((t) => t.length >= 3 && new RegExp(`\\b${t}\\b`, 'i').test(lower))
      );
    }).slice(0, 4);

    if (matched.length > 0) {
      actions.push({
        type: 'add-items',
        items: matched.map((c, idx) => ({
          catalogId: c.id,
          x: Number((baseX + (idx - (matched.length - 1) * 0.5) * 1.1).toFixed(2)),
          y: Number(baseY.toFixed(2)),
        })),
      });
      messages.push(
        `Placed ${matched.map((m) => m.name).join(', ')} inside ${targetRoom ? targetRoom.name : 'the canvas'}.`
      );
    }
  }

  // 6. Lighting, Roof, Units, Rotation, Budget
  if (lower.includes('golden')) {
    actions.push({ type: 'set-environment', patch: { skyPreset: 'golden', sunElevation: 18 } });
    messages.push('Switched 3D lighting to Golden Hour.');
  } else if (lower.includes('evening') || lower.includes('night')) {
    actions.push({ type: 'set-environment', patch: { skyPreset: 'evening', interiorLightsOn: true } });
    messages.push('Switched to Evening mood with interior lamps turned on.');
  } else if (lower.includes('daylight') || lower.includes('morning')) {
    actions.push({ type: 'set-environment', patch: { skyPreset: 'daylight', sunElevation: 50 } });
    messages.push('Switched to crisp Daylight lighting.');
  }

  if (lower.includes('lamp') || lower.includes('light')) {
    if (lower.includes('off')) {
      actions.push({ type: 'set-environment', patch: { interiorLightsOn: false } });
      messages.push('Turned interior lamps off.');
    } else if (lower.includes('on')) {
      actions.push({ type: 'set-environment', patch: { interiorLightsOn: true } });
      messages.push('Turned interior lamps on.');
    }
  }

  if (lower.includes('roof')) {
    const show = !lower.includes('hide') && !lower.includes('off');
    const style = lower.includes('flat') ? 'flat' : lower.includes('hip') ? 'hipped' : 'gabled';
    actions.push({ type: 'toggle-roof', show, style });
    messages.push(show ? `Enabled ${style} 3D roof.` : 'Hid 3D roof.');
  }

  if (lower.includes('imperial') || lower.includes('feet')) {
    actions.push({ type: 'set-units', units: 'imperial' });
    messages.push('Switched drafting measurements to Imperial (ft/in).');
  } else if (lower.includes('metric') || lower.includes('meter')) {
    actions.push({ type: 'set-units', units: 'metric' });
    messages.push('Switched drafting measurements to Metric (m/cm).');
  }

  if (lower.includes('rotate')) {
    actions.push({ type: 'rotate-floor', angleDeg: 90 });
    messages.push('Rotated floor plan by 90 degrees.');
  }

  if (lower.includes('budget') || lower.includes('cost') || lower.includes('price')) {
    actions.push({ type: 'open-budget' });
    messages.push('Opened the Shopping List and Budget Estimator.');
  }

  if (messages.length === 0) {
    return {
      message:
        'Try commands like: "Furnish Bedroom Alcove in Warm Midcentury style", "Change bathroom floor to Carrara marble", "Add a sofa and plant", "Add a 4x3.5m office room", "Evening lighting with lamps on", or "Analyze my floor plan".',
      actions: [],
    };
  }

  return { message: messages.join(' '), actions };
}
