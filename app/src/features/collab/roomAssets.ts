const REF_PREFIX = 'asset:';
const MIN_LENGTH = 2048;

export interface RoomAsset {
  id: string;
  data: string;
}

function mapStrings(value: unknown, fn: (text: string) => string): unknown {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, fn));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapStrings(v, fn)]));
  }
  return value;
}

function newId(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Tracks the renders, textures and models one room connection already has, so each is sent once
 * and later project updates carry only a short reference to it.
 */
export class RoomAssets {
  private dataById = new Map<string, string>();
  private idByData = new Map<string, string>();

  add({ id, data }: RoomAsset) {
    this.dataById.set(id, data);
    this.idByData.set(data, id);
  }

  /** Replaces large embedded files with references and lists the files the room does not have yet. */
  detach<T>(value: T): { value: T; added: RoomAsset[] } {
    const added: RoomAsset[] = [];
    const detached = mapStrings(value, (text) => {
      if (text.length < MIN_LENGTH || !text.startsWith('data:')) return text;
      let id = this.idByData.get(text);
      if (!id) {
        id = newId();
        const asset = { id, data: text };
        this.add(asset);
        added.push(asset);
      }
      return REF_PREFIX + id;
    });
    return { value: detached as T, added };
  }

  /** Puts the embedded files back in place of their references. */
  attach<T>(value: T): T {
    return mapStrings(value, (text) =>
      text.startsWith(REF_PREFIX) ? (this.dataById.get(text.slice(REF_PREFIX.length)) ?? text) : text
    ) as T;
  }
}
