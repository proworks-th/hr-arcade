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
    'name': 'forest v2: loop trail + zones (3 Dec 2026, plan _test/maps/forest-plan.png)',
    'w': 46, 'h': 36, 'door': 23,
    'top': 1,                          # rows y < top are blocked (the far edge)
    'ground': [
        # the river: in from the top-left, down to the right edge; the pier's deep pool is part of it
        ('line', [(-1, 5), (8, 6), (16, 6), (24, 8), (32, 9), (40, 10), (46, 11)], 3, 6, 1),
        ('mask', 16, 3, ['..WWWWW..', '.WWWWWWW.', 'WWWWWWWWW', 'WWWWWWWWW', '.WWWWWWW.'], 6, 1),   # the deep pool off the pier
        ('mask', 9, 16, ['..WWWW..', '.WWWWWW.', 'WWWWWWWW', 'WWWWWWWW', '.WWWWWW.', '..WWWW..'], 6, 1),   # the lily pond
        ('rect', 19, 26, 27, 31, 0, 0),                    # camp clearing (Cooking, later)
        ('rect', 23, 31, 24, 36, 0, 0),                    # in from the village gate
        # the loop trail (2 wide): camp > bamboo > pond > river bank > pier > bridge > mine > grove > camp
        ('line', [(19, 28), (6, 28), (6, 12), (14, 10), (24, 12), (34, 13), (36, 17), (39, 17), (39, 28), (27, 28)], 2, 0, 0),
        ('line', [(23, 26), (23, 13)], 1, 0, 0),           # the middle shortcut
        ('rect', 40, 17, 40, 17, 0, 0),                    # under the mine mouth
        ('line', [(20, 11), (20, 8)], 2, 7, 0),            # the pier, out over the deep pool
        ('line', [(30, 12), (30, 8)], 2, 7, 0),            # the bridge
        ('rect', 28, 7, 31, 7, 1, 1),                      # rope across the far end: the north bank opens later
        ('line', [(30, 6), (30, 1), (26, 1)], 1, 0, 0),    # a path on the far bank, for later
        ('rect', 36, 13, 44, 16, 3, 1),                    # mine cliff (closed until its project)
    ],
    # fishing spots: stand here, face the water. kind deep = the pier's deep pool (better rod for its rare fish)
    'spots': [
        {'id': 'pier', 'kind': 'deep', 'at': (20, 8), 'face': 'up'},
        {'id': 'rw', 'kind': 'river', 'at': (12, 8), 'face': 'up'},
        {'id': 're', 'kind': 'river', 'at': (34, 11), 'face': 'up'},
        {'id': 'pe', 'kind': 'pond', 'at': (8, 19), 'face': 'right'},
        {'id': 'pn', 'kind': 'pond', 'at': (13, 22), 'face': 'up'},
    ],
    'mine': {'at': (36, 13)},          # top-left of the 9x4 cliff face; the mouth is 4..6 across, you stand under it
    'camp': {'fire': (23, 28), 'seats': [(21, 30), (25, 30), (21, 27)]},
    'lilies': [(11.5, 17.5), (14.2, 18.6), (12.6, 20.4), (15.4, 20.1)],
    'ropes': [(28, 7, 4)],             # x, y, length: posts and a rope where the way is closed for now
    # zones: look (decor), trees (scatter density here), chop (trees here can be chopped even off the path),
    # finds (forage items that show up here most of the time)
    'zones': [
        {'id': 'bamboo', 'name': 'ดงไผ่', 'box': (2, 30, 14, 34), 'look': 'bamboo', 'trees': 0, 'finds': ['nor']},
        {'id': 'meadow', 'name': 'ทุ่งดอกไม้', 'box': (16, 15, 21, 23), 'look': 'flowers', 'trees': 0, 'finds': ['dok']},
        {'id': 'grove', 'name': 'ดงร่มไม้', 'box': (26, 15, 35, 24), 'look': 'grove', 'trees': .34, 'chop': 1, 'finds': ['hed']},
    ],
    # trees: a ring round the edge, a scatter that keeps paths, banks and spots clear (the rules live in the engine)
    'ring': {'side_y0': 8, 'top_y': 2, 'top_step': 3, 'door_gap': 2},
    'scatter': {'y0': 1, 'density': .16},
    'forage_y0': 0,                    # forage cells only below this row (and only where you can walk)
    'closed': [(30, 3), (10, 2), (26, 1)],      # tiles that must NOT be reachable yet (the far bank)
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
            ground += [[x, y, x, y, g, b] for x, y in _line(pts, w) if -1 <= x <= W and -1 <= y <= H]   # lines may run off the edge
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
        'zones': [{'id': z['id'], 'box': list(z['box']), 'look': z.get('look', ''), 'trees': z.get('trees'), 'chop': z.get('chop', 0),
                   'finds': z.get('finds', [])} for z in L.get('zones', [])],
        'ropes': [list(r) for r in L.get('ropes', [])], 'closed': [list(c) for c in L.get('closed', [])],
    }
