"""R22 upper-floor coordination: actual source solids, not engineering approval."""
import sys
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'src'))
from lib.house_plan import P, floor_plan
from lib.house_geometry import G, door_group, wall_groups
from lib.house_redesign_plan import dimensions, hall_basin_bounds
from lib.orientation import canonical
from lib.attic_geometry import A, attic_manifest, attic_access_group
from lib.indoor_lighting import indoor_fixture_layout, indoor_lighting_group
from shapely.geometry import box


class UpperLayoutTests(unittest.TestCase):
    def test_saved_floor_labels_use_japanese_stroke_font_and_editable_text(self):
        import ezdxf
        for floor in (1, 2):
            doc = ezdxf.readfile(ROOT / f'DXF/house_{floor}f_plan.dxf')
            style = doc.styles.get('kst32b')
            self.assertTrue(style.dxf.font.lower().endswith('.ttf'))
            for space in (doc.modelspace(), doc.layouts.get('JP_A3_1_50')):
                labels = list(space.query('TEXT'))
                self.assertTrue(labels)
                self.assertTrue(all(e.dxf.style == style.dxf.name for e in labels))

    def test_balcony_variant_round_trips_geometry_and_notes_in_both_formats(self):
        import tempfile
        from dataclasses import replace
        import ezdxf
        import pymupdf
        from unittest.mock import patch
        from generate_redesign_plans import write_floor_drawings
        variant = replace(P, balcony_depth=1200, kitchen_depth=700, toilet_width=950)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            # Use the bundled Japanese font on every platform, including CI.
            font = root/'test-japanese.ttf'
            font.write_bytes(pymupdf.Font(fontname='japan').buffer)
            with patch('generate_redesign_plans.FONT', font), patch('generate_plans.FONT', font):
                pdf = write_floor_drawings(root, variant)
            with pymupdf.open(pdf) as printed:
                for floor in (1, 2):
                    sheet = ezdxf.readfile(root/f'DXF/house_{floor}f_plan.dxf')
                    paper = ' '.join(e.dxf.text for e in sheet.layouts.get('JP_A3_1_50').query('TEXT'))
                    for text in (paper, printed[floor-1].get_text()):
                        for note in ('8190×1200', 'ポーチ先端100露出', '2550×700', '背面通路850', '950×1,820'):
                            self.assertIn(note, text)
                    if floor == 2:
                        self.assertIn(1200, [e.get_measurement() for e in sheet.modelspace().query('DIMENSION')])
                        self.assertIn('1200', printed[1].get_text().splitlines())
                        # Outer balcony edge is at the requested model-space depth.
                        self.assertTrue(any(e.dxf.start.y == e.dxf.end.y == -1200
                                            for e in sheet.modelspace().query('LINE')))

    def test_manifest_dimensions_match_variant_geometry(self):
        from dataclasses import replace
        from lib.house_redesign_plan import manifest, plan_measurements
        from lib.exterior_geometry import exterior_manifest
        variant = replace(P, balcony_depth=1200, kitchen_depth=700, toilet_width=950)
        notes = ' '.join(manifest(variant)['assumptions'])
        for text in ('8190 x 1200', 'projects 100 mm', '2550 x 700', 'aisle 850 mm', '950 x 1820'):
            self.assertIn(text, notes)
        facts = plan_measurements(variant)
        self.assertEqual(facts['balcony_clear_depth'], 1100)
        self.assertEqual(facts['rear_aisle'], 850)
        self.assertIn('outer 100 mm', exterior_manifest(p=variant)['entrance_shelter'])
        self.assertEqual(plan_measurements(replace(P, balcony_depth=1500))['porch_exposed'], 0)

    def test_stair_labels_follow_variant_geometry(self):
        from dataclasses import replace
        from unittest.mock import Mock
        import generate_redesign_plans as plans
        variant = replace(plans.P, tread=280, risers=16, storey_height=2880,
                          stair_width=920, stair_landing=960)
        drawing = Mock()
        floor = floor_plan(1, canonical(variant))
        plans.draw(drawing, floor, variant)
        labels = [entry.args[0] for entry in drawing.text.call_args_list]
        self.assertIn('16R x 180 / T280', labels)
        self.assertIn('W920 / 踊場960', labels)
        self.assertIn('820 × 1900', labels)
        stair_lines = [entry.args for entry in drawing.line.call_args_list if entry.args[2] == 'STAIR']
        self.assertEqual(stair_lines[1][0][1] - stair_lines[0][0][1], 280)

    def test_bath_fills_clear_room_span_and_shower_is_at_east_south_corner(self):
        from lib.fixture_geometry import fixture_group
        floor=floor_plan(1);bath=next(r for r in floor.rooms if r.id=='bath')
        tub=next(b for name,b in floor.fixtures if name=='浴槽')
        self.assertEqual((tub[0],tub[2]),(bath.shape.bounds[0],bath.shape.bounds[2]))
        group=next(g for g in fixture_group(floor,P).children if g.label.endswith('_bath'))
        rim=next(s for s in group.children if s.label.endswith(':tub_rim_ceramic')).bounding_box()
        self.assertAlmostEqual(rim.min.X,tub[0],places=3)
        self.assertAlmostEqual(rim.max.X,tub[2],places=3)
        head=next(s for s in group.children if s.label.endswith(':shower_head_chrome')).bounding_box()
        self.assertGreater((head.min.X+head.max.X)/2,tub[2]-200)
        self.assertLess((head.min.Y+head.max.Y)/2,tub[1]+200)

    def test_first_and_second_floor_vanities_use_identical_parts(self):
        from lib.fixture_geometry import fixture_group
        layouts=[floor_plan(n) for n in (1,2)]
        groups=[next(g for g in fixture_group(f,P).children if g.label.endswith('_vanity')) for f in layouts]
        fixtures=[next(b for name,b in f.fixtures if name in ('洗面','手洗い')) for f in layouts]
        self.assertEqual(sorted((fixtures[0][2]-fixtures[0][0],fixtures[0][3]-fixtures[0][1])),[450,600])
        volumes=[{s.label.split(':')[-1]:s.volume for s in g.children} for g in groups]
        self.assertEqual(volumes[0].keys(),volumes[1].keys())
        for name in volumes[0]:self.assertAlmostEqual(volumes[0][name],volumes[1][name],places=3)
    def test_relocated_trimmers_do_not_duplicate_regular_joists(self):
        from lib.structure_geometry import _attic_members, structure_dimensions, T
        q=canonical(P)
        joists,headers=_attic_members(q,G,structure_dimensions(q,G,T),[],T)
        for joist in joists:
            for header in headers:
                overlap=joist.intersect(header)
                self.assertLess(overlap.volume if overlap else 0,.01,
                                f'{joist.label} / {header.label}')

    def test_basin_centred_between_niche_ends(self):
        q=canonical(P);d=dimensions(q);b=hall_basin_bounds(q)
        self.assertAlmostEqual(b[1]-d['sy'],100)
        self.assertAlmostEqual(d['ym']-q.toilet_depth-q.internal_wall-b[3],100)
        self.assertEqual(b[3]-b[1],600)

    def test_two_bedroom_sliders_are_closed_along_their_openings(self):
        floor=floor_plan(2);doors=door_group(floor,P,G)
        leaves={s.label:s for s in doors.children}
        for ident in ('D21','D23'):
            door=next(d for d in floor.doors if d.id==ident)
            self.assertEqual(door.kind,'slide')
            self.assertIn(f'F2:{ident}_slide_track',leaves)
            b=leaves[f'F2:{ident}_door_slide'].bounding_box()
            footprint=box(b.min.X,b.min.Y,b.max.X,b.max.Y)
            start,end=(b.min.X,b.max.X) if door.axis=='h' else (b.min.Y,b.max.Y)
            self.assertAlmostEqual(start,door.start+5)
            self.assertAlmostEqual(end,door.start+door.width-5)
            self.assertLess(footprint.intersection(door.opening(P.internal_wall)).area,.001,
                            'face-mounted door stays outside wall thickness')
            self.assertTrue(any(r.shape.covers(footprint) for r in floor.rooms if r.id in (door.a,door.b)))

    def test_hatch_west_wall_gap_and_hall_lamp_clearance(self):
        record=attic_manifest(P,G);deck=record['deck_bounds_mm'];hatch=record['hatch_bounds_mm']
        self.assertAlmostEqual(hatch[0]-deck[0],100)
        hall=next(r.shape for r in floor_plan(2).rooms if r.id=='hall')
        for key in ('deployed_plan_bounds_mm','bottom_landing_bounds_mm'):
            self.assertTrue(hall.covers(box(*record['ladder'][key])))
        access=attic_access_group(P,G)
        light_group=indoor_lighting_group(2,P,G)
        lamp=next(g for g in light_group.children if g.label=='F2:indoor_light:hall')
        overlap=access.intersect(lamp)
        self.assertLess(overlap.volume if overlap else 0,.01)

    def test_wall_light_on_basin_wall_and_named_power_metadata(self):
        lights=indoor_fixture_layout(P,G)
        f=next(f for f in lights if f['id']=='indoor_F2_hall_vanity')
        self.assertEqual(f['style'],'wall_vanity')
        basin=next(b for name,b in floor_plan(2).fixtures if name=='手洗い')
        self.assertAlmostEqual(f['mount_center_mm'][1],(basin[1]+basin[3])/2)
        self.assertAlmostEqual(f['mount_center_mm'][0],basin[2])
        self.assertEqual(len(lights),17)

    def test_paper_pendant_is_centred_above_the_dining_table(self):
        from lib.furniture_geometry import furniture_placements
        table=next(i for i in furniture_placements(floor_plan(1,P),'house',P) if i.id=='dining_table')
        centre=table.footprint().centroid
        lamp=next(f for f in indoor_fixture_layout(P,G) if f['style']=='paper_pendant')
        self.assertEqual(lamp['mount_center_mm'][:2],[centre.x,centre.y])
        self.assertAlmostEqual(lamp['light_position_glb_m'][1]*1000-table.height,920)


if __name__=='__main__':unittest.main()
