# forest_layout.py — THE one source for the forest map (ป่าริมหมู่บ้าน). gen_village_world.py compiles it into the engine
# (const FL in village-world.js) and _test/maps/plan_forest.py draws the plan from it, so the plan and the game never drift.
# Local tiles: x 0..W-1, y 0..H-1, top-left (0, 0). The door is in the bottom edge at x = door (it leads back to the village).
# Ground codes (engine): 0 dirt path · 1 grass · 3 stone · 6 water · 7 wooden boards. b = 1 blocks walking.
# Ops are painted in order, later ones on top:
#   ('rect', x0, y0, x1, y1, g, b)       a filled box, both corners included
#   ('line', [(x, y), ...], width, g, b) a thick polyline (rasterised here, so the engine and the plan get the same cells)
#   ('mask', x, y, rows, g, b)           rows of text, 'W' = paint
# Points (spots, mine, fire...) use the tile the player STANDS on to use them: the map check walks to those tiles.

LAYOUT = {
    'name': 'forest v1 (2 Dec 2026)',
    'w': 46, 'h': 36, 'door': 23,
    'top': 1,                          # rows y < top are blocked (the far edge)
    'ground': [
        ('rect', -1, 3, 46, 6, 6, 1),                      # the river, bank to bank
        ('rect', 9, 7, 13, 7, 6, 1), ('rect', 31, 7, 34, 7, 6, 1),   # two bends
        ('mask', 4, 17, ['..WWW..', '.WWWWW.', 'WWWWWWW', 'WWWWWWW', '.WWWWW.', '..WWW..'], 6, 1),   # the pond
        ('rect', 23, 7, 23, 36, 0, 0),                     # main path from the gate to the river
        ('rect', 23, 5, 23, 6, 7, 0),                      # the pier
        ('rect', 15, 8, 30, 8, 0, 0), ('rect', 6, 8, 14, 8, 0, 0), ('rect', 35, 8, 40, 8, 0, 0),   # bank walk
        ('rect', 12, 19, 22, 19, 0, 0),                    # west to the pond
        ('rect', 24, 14, 40, 14, 0, 0), ('rect', 40, 13, 40, 13, 0, 0),   # east to the mine
        ('rect', 26, 24, 31, 28, 0, 0), ('rect', 24, 26, 25, 26, 0, 0),   # camp clearing
        ('rect', 36, 9, 44, 12, 3, 1),                     # mine cliff (closed until its project)
    ],
    # fishing spots: stand here, face the water. kind deep = the pier's deep pool (better rod for its rare fish)
    'spots': [
        {'id': 'pier', 'kind': 'deep', 'at': (23, 5), 'face': 'up'},
        {'id': 'rw', 'kind': 'river', 'at': (11, 8), 'face': 'up'},
        {'id': 're', 'kind': 'river', 'at': (33, 8), 'face': 'up'},
        {'id': 'pe', 'kind': 'pond', 'at': (11, 19), 'face': 'left'},
        {'id': 'pn', 'kind': 'pond', 'at': (7, 23), 'face': 'up'},
    ],
    'mine': {'at': (36, 9)},           # top-left of the 9x4 cliff face; the mouth is 4..6 across, you stand under it
    'camp': {'fire': (28, 26), 'seats': [(29, 28), (30, 28)]},
    'lilies': [(6.4, 19.2), (8.6, 20.6), (9.2, 18.4)],
    # trees: a ring round the edge, a scatter that keeps paths, banks and spots clear (the rules live in the engine)
    'ring': {'side_y0': 9, 'top_y': 2, 'top_step': 3, 'door_gap': 2},
    'scatter': {'y0': 10, 'density': .16},
    'forage_y0': 9,                    # forage cells only below this row (south of the river)
    'zones': [],                       # names + boxes, for the plan picture only
}

MINE_W, MINE_H = 9, 4


def _line(pts, w):
    """Cells of a thick polyline, the same everywhere (plan and engine)."""
    out = []
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = int(max(abs(bx - ax), abs(by - ay)) * 2) + 1
        for i in range(n + 1):
            t = i / n
            x, y = int(ax + (bx - ax) * t + .5), int(ay + (by - ay) * t + .5)
            for dy in range(-(w // 2), w - w // 2):
                for dx in range(-(w // 2), w - w // 2):
                    c = (x + dx, y + dy)
                    if c not in out: out.append(c)
    return out


def compile_layout(L=LAYOUT):
    """Layout → plain data for the engine: ground as ['r', x0, y0, x1, y1, g, b] boxes, points in local tiles.
    Fails loudly on the mistakes a typo makes (outside the map, repeated ids)."""
    W, H = L['w'], L['h']
    ground = []
    for op in L['ground']:
        k = op[0]
        if k == 'rect':
            ground.append(list(op[1:7]))
        elif k == 'line':
            _, pts, w, g, b = op
            ground += [[x, y, x, y, g, b] for x, y in _line(pts, w)]
        elif k == 'mask':
            _, x0, y0, rows, g, b = op
            ground += [[x0 + i, y0 + j, x0 + i, y0 + j, g, b] for j, r in enumerate(rows) for i, c in enumerate(r) if c == 'W']
        else:
            raise ValueError('forest layout: unknown op ' + repr(k))
    for r in ground:
        assert -1 <= r[0] <= r[2] <= W and -1 <= r[1] <= r[3] <= H, f'forest layout: box outside the map {r}'
    ids = [s['id'] for s in L['spots']]
    assert len(ids) == len(set(ids)), f'forest layout: repeated spot id {ids}'
    for s in L['spots']:
        assert 0 <= s['at'][0] < W and 0 <= s['at'][1] < H, f"forest layout: spot {s['id']} outside the map"
    mx, my = L['mine']['at']
    assert 0 <= mx and mx + MINE_W <= W and 0 <= my and my + MINE_H < H, 'forest layout: mine outside the map'
    return {
        'w': W, 'h': H, 'door': L['door'], 'top': L['top'], 'ground': ground,
        'spots': [{'id': s['id'], 'kind': s['kind'], 'x': s['at'][0], 'y': s['at'][1], 'face': s['face']} for s in L['spots']],
        'mine': {'x': mx, 'y': my, 'stand': [mx + 4, my + MINE_H]},
        'camp': {'fire': list(L['camp']['fire']), 'seats': [list(p) for p in L['camp']['seats']]},
        'lilies': [list(p) for p in L['lilies']],
        'ring': L['ring'], 'scatter': L['scatter'], 'forage_y0': L['forage_y0'],
    }
