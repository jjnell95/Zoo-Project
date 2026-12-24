import type { Command, Ghost, Sim, TerrainId } from '../core/types.ts';
import { TERRAIN, TERRAIN_IDS } from '../content/index.ts';

type Paint = Extract<Command, { type: 'terrain' }>;
type Change = [number, TerrainId | undefined];

/** An uncommitted map of materials. It lives in the editor, so a save,
 * a cancelled stroke or the running zoo never observes a half-finished job. */
export class PaintPlan {
  private colors = new Map<number, TerrainId>();
  private strokes: Change[][] = [];
  get size() { return this.colors.size; }

  private put(into: Map<number, TerrainId>, sim: Sim, cmd: Paint) {
    const before: Change[] = [], world = sim.state.world;
    for (const [i,tile] of cmd.tiles.entries()) {
      const soil = cmd.soils?.[i] ?? cmd.terrain;
      const old = into.get(tile), next = TERRAIN_IDS[world.terrain[tile]] === soil ? undefined : soil;
      if (next === old) continue;
      before.push([tile, old]);
      if (next) into.set(tile, next); else into.delete(tile);
    }
    return before;
  }

  add(sim: Sim, cmd: Paint) {
    const changes = this.put(this.colors, sim, cmd);
    if (!this.size) this.clear();
    else if (changes.length) {
      this.strokes.push(changes);
      if (this.strokes.length > 48) this.strokes.shift();
    }
  }
  undo() {
    const last = this.strokes.pop();
    if (!last) return this.clear();
    for (const [tile, old] of last.reverse()) {
      if (old) this.colors.set(tile, old); else this.colors.delete(tile);
    }
  }
  clear() { this.colors.clear(); this.strokes.length = 0; }

  /** With a stroke, return a preview without touching the stored plan. */
  command(sim: Sim, stroke?: Paint): Paint | null {
    const map = stroke ? new Map(this.colors) : this.colors;
    if (stroke) this.put(map, sim, stroke);
    if (!map.size) return null;
    const soils = Array.from(map.values());
    return { type: 'terrain', terrain: soils[0], tiles: Array.from(map.keys()), soils };
  }

  static ghost(cmd: Paint): Ghost {
    return { kind: 'tiles', tiles: cmd.tiles, colors: cmd.soils?.map(id => TERRAIN[id].color) };
  }
}
