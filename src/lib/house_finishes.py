"""House-only finishes shared by the STEP colour pass and the GLB texture pass.

All colours are sRGB design swatches. Texture values multiply these swatches.
The apartment uses some of the same furniture builders but keeps its own palette.
"""
from dataclasses import dataclass
from math import cos, pi, sin
from random import Random

from cadgen import srgb


@dataclass(frozen=True)
class Finish:
    colour: str | None
    texture: str
    roughness: float


OAK = Finish('#C7A47C', 'veneer', .58)
SMOKED = Finish('#88694E', 'veneer', .57)
FABRIC = Finish(None, 'linen', .97)
STONE = Finish(None, 'limestone', .79)
WASHI = Finish(None, 'washi', .92)
PLASTER = Finish(None, 'plaster', .94)
DARK = Finish('#484843', 'limestone', .65)


def finish(name):
    """Match the same leaf names before and after the house's X reflection."""
    leaf = name.rsplit(':', 1)[-1]
    if name.startswith('stairs:') and ('tread' in name or leaf == 'mid_landing'):
        return Finish('#D1B18A', 'oak', .65)
    if name == 'roof:attic_ceiling_slab':
        return Finish('#F8F6EE', 'plaster', .95)
    if not name.startswith(('F1:', 'F2:')):
        return None
    if leaf == 'floor_slab':
        return Finish('#DCC29E', 'oak', .66)
    if leaf.startswith(('wall_external_', 'wall_partition_')):
        return Finish('#F6F4ED', 'plaster', .95)
    if '_door_' in leaf and not leaf.startswith('D01_'):
        return Finish('#BF9C77', 'veneer', .55)
    if leaf.startswith('storage_'):
        return Finish('#C7BEB0', 'veneer', .67)
    if name.endswith((':lamp_shade', ':dining:diffuser')):
        return WASHI
    if ':finishes:' in name:
        if leaf.startswith(('tv_stone_', 'splash', 'stone_panel', 'panel_end')) or leaf == 'panel':
            return STONE
        if leaf.startswith(('tv_slats_', 'lattice_', 'reed_', 'blind_slat_', 'overhead_', 'front_',
                            'oak_rail', 'soffit', 'shelf', 'vanity_shelf', 'wood_threshold', 'cutting_board')):
            return Finish(None, 'veneer', .59)
        if leaf == 'accent_panel':
            return PLASTER
        if leaf.startswith(('pleat_', 'towel', 'linen')) and leaf not in ('towel_bar','linen_cabinet'):
            return FABRIC
    if ':fixture_' in name:
        if leaf == 'counter_stone':
            return Finish('#D8D4CB', 'limestone', .43)
        if leaf.endswith('_wood'):
            if '_kitchen:' in name:
                return DARK
            if '_cupboard:' in name:
                return Finish('#9D978D', 'plaster', .62)
            return OAK
    if ':furniture:decor:' in name:
        if leaf.startswith(('pillow_', 'rug', 'runner', 'bed_runner', 'mat')):
            return FABRIC
        if leaf.startswith('lid_'):
            return SMOKED
    elif ':furniture:' in name:
        if ':sofa:' in name and 'leg' not in leaf:
            return Finish('#C8BFB1' if 'seat' in leaf or 'cushion' in leaf else '#A59A8C', 'linen', .98)
        if leaf == 'blanket':
            return Finish('#DED9CF', 'linen', .97)
        if leaf.startswith(('pillow_', 'mattress', 'seat_cushion')):
            return Finish('#FAF7EF', 'linen', .95)
        if leaf == 'headboard' or ':television:drawer_' in name or ':coffee_table:top' in name:
            return SMOKED
        if leaf.startswith(('leg_', 'chaise_leg_','back_post_', 'console', 'frame')):
            return SMOKED
        if leaf in ('backrest', 'seat_frame', 'top'):
            return OAK
    return None


def colour_house(part):
    if part.children:
        for child in part.children:
            colour_house(child)
    else:
        surface = finish(part.label)
        if surface and surface.colour:
            part.color = srgb(surface.colour)


# Metres per tile. A grain runs in U, rotated upright on tall cabinet faces.
REPEAT = {'veneer': (1.48, .48), 'plaster': (.92, .92), 'linen': (.28, .28),
          'limestone': (1.3, .97), 'washi': (.24, .24)}


def surface_uv(kind, name, point, normal):
    x, up, z = point
    nx, ny, nz = map(abs, normal)
    width, height = REPEAT[kind]
    if kind == 'washi':
        # Circumferential paper ribs must stay level on the curved shade.
        return ((x-z)/width, up/height)
    if ny >= max(nx, nz):
        u, v = x, -z
        if ':dining_table:' in name:
            u, v = v, u
    else:
        u, v = (-z if nx > nz else x), up
        if kind == 'veneer' and any(term in name for term in (
                '_door_', ':storage_', ':overhead_', ':front_', ':leg_', ':lattice_', ':tv_slats_', ':reed_')):
            u, v = v, u
    return (u/width, v/height)


def tile_pixels(kind, size):
    """Seeded seamless grey tiles for plaster, woven cloth, stone and timber."""
    rng = Random(87)
    # Periodic value noise at multiple scales avoids obvious repeating waves.
    def field(n):
        grid = [[rng.uniform(-1, 1) for _ in range(n)] for _ in range(n)]
        def sample(x,y):
            a,b=x*n/size,y*n/size
            i,j=int(a),int(b)
            u,v=a-i,b-j
            left,right=i%n,(i+1)%n
            top,bottom=grid[j%n],grid[(j+1)%n]
            return ((1-u)*top[left]+u*top[right])*(1-v)+((1-u)*bottom[left]+u*bottom[right])*v
        return sample

    broad, medium, fine = field(5), field(19), field(71)
    threads = [rng.uniform(-10,10) for _ in range(size)]
    for y in range(size):
        for x in range(size):
            noise = rng.uniform(-1,1)
            if kind in ('veneer', 'oak'):
                # Offset the end grain of the eight 150 mm floorboards.
                i = y//32 if kind == 'oak' else 0
                t = 2*pi*x/size
                wave = y + 1.6*sin(t+i) + .55*sin(3*t+i) + .65*broad(x,y)
                shade = 237 + threads[y]*.6 + 5*sin(wave*1.84) + 6*sin(wave*.32) + 4*noise
                if kind == 'oak':
                    shade += 6*cos(i*2.3)
                    if y%32 == 0 or (x+101*i)%size == 0:
                        shade = 190
            elif kind == 'linen':
                shade = 234 + threads[x]+threads[y]+9*noise+10*((x+y)%2-.5)+5*fine(x,y)
            elif kind == 'washi':
                shade = (169 if y%16 < 2 else 245) + noise*7 + 3*fine(x,y)
            elif kind == 'limestone':
                shade = 237 + 11*broad(x,y) + 8*medium(x,y) + 5*fine(x,y) + 5*noise
            else:
                shade = 248 + 3*medium(x,y) + 3*fine(x,y) + noise*4
            yield (max(0,min(255,round(shade))),)*3
