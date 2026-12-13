"""R22 original room luminaires. Sizes, colour and intensity are demo inputs.

No product selection, photometry, wiring, wet-area rating or installation design.
Lamps belong to the floor's equipment layer, independent of loose furniture.
"""
from .orientation import orient_shape, orient_record
from cadgen import build123d as bd, srgb


@orient_record
def indoor_fixture_layout(p,g):
    from .house_plan import floor_plan
    fixtures=[]
    for n in (1,2):
        for room in floor_plan(n,p).rooms:
            if room.kind=='outside':continue
            # Use known clear positions rather than the bedroom labels or beds.
            point=room.shape.representative_point();x,y=point.x,point.y
            if room.id=='ldk':x,y=p.width-3440,1430  # centre above the coffee table
            if room.id=='hall':x,y=6500,3800  # West of relocated hatch and lower standing zone.
            if room.id=='under_stairs':x,y=room.label
            if room.id=='stairs':x,y=room.shape.bounds[2]-450,room.shape.bounds[3]-50
            z=(n-1)*p.storey_height
            ceiling=z+p.storey_height-g.slab_thickness
            if room.id=='under_stairs':
                landing_y=room.shape.bounds[3]+60
                step=int((landing_y-y)//p.tread)+1
                rise=p.storey_height/p.risers
                ya=landing_y-step*p.tread
                ceiling=p.storey_height/2+step*rise-g.stair_tread_thickness+20-g.stair_stringer_depth-10-(y-ya)/p.tread*rise-35
            emitter=ceiling-(100 if room.id=='stairs' else 320)
            prefix=f'F{n}:indoor_light:{room.id}'
            fixtures.append({'id':f'indoor_F{n}_{room.id}','category':'indoor','room':room.id,'floor':n,
                'style':'wall' if room.id=='stairs' else 'pendant','group':prefix,'diffuser_label':prefix+':diffuser','mount_center_mm':[x,y,ceiling],
                'light_position_glb_m':[x/1000,emitter/1000,-y/1000],
                'target_glb_m':[x/1000,(z+650)/1000,-y/1000],
                'color_hex':'#FFE1B8','beam_angle_degrees':130,
                'visual_intensity':3.0 if room.id in ('ldk','master','bed2','bed3') else 1.2,
                'visual_range_m':4.8})
    # Derived from the actual table footprint in the canonical authoring plan.
    from .furniture_geometry import furniture_placements
    table=next(item for item in furniture_placements(floor_plan(1,p),'house',p) if item.id=='dining_table')
    centre=table.footprint().centroid
    x,y=centre.x,centre.y
    bottom=table.height+920
    prefix='F1:indoor_light:dining'
    fixtures.append({'id':'indoor_F1_dining','category':'indoor','room':'ldk','floor':1,
        'style':'paper_pendant','group':prefix,'diffuser_label':prefix+':diffuser',
        'mount_center_mm':[x,y,p.storey_height-g.slab_thickness],
        'light_position_glb_m':[x/1000,bottom/1000,-y/1000],
        'target_glb_m':[x/1000,table.height/1000,-y/1000],
        'color_hex':'#FFDCAD','beam_angle_degrees':125,'visual_intensity':1.65,'visual_range_m':2.75})
    from .house_redesign_plan import hall_basin_bounds
    x1,y1,x2,y2=hall_basin_bounds(p);x=x1;y=(y1+y2)/2;z=p.storey_height
    prefix='F2:indoor_light:hall_vanity'
    fixtures.append({'id':'indoor_F2_hall_vanity','category':'indoor','room':'hall','floor':2,
        'style':'wall_vanity','group':prefix,'diffuser_label':prefix+':diffuser',
        'mount_center_mm':[x,y,z+1750],
        'light_position_glb_m':[(x+70)/1000,(z+1650)/1000,-y/1000],
        'target_glb_m':[(x+600)/1000,(z+1000)/1000,-y/1000],
        'color_hex':'#FFE1B8','beam_angle_degrees':120,'visual_intensity':1.2,'visual_range_m':2.0})
    # Short pendants remain below the 6900 mm attic interior cut plane.
    from .attic_geometry import attic_dimensions
    d=attic_dimensions(p,g);x=p.width/2;z=d['deck_top_z']
    for ident,suffix,y in [('indoor_attic','attic',p.depth-1300),('indoor_attic_south','attic_south',1300)]:
        prefix='attic:indoor_light:'+suffix
        fixtures.append({'id':ident,'category':'indoor','room':'attic','floor':3,'style':'short_pendant',
            'group':prefix,'diffuser_label':prefix+':diffuser',
            'mount_center_mm':[x,y,d['ceiling_bottom_z']],
            'light_position_glb_m':[x/1000,(d['ceiling_bottom_z']-160)/1000,-y/1000],
            'target_glb_m':[x/1000,(z+300)/1000,-y/1000],'color_hex':'#FFE1B8',
            'beam_angle_degrees':130,'visual_intensity':1.5,'visual_range_m':3.0})
    return fixtures


def _lamp(f):
    from .house_geometry import cuboid
    x,y,top=f['mount_center_mm'];prefix=f['group'];attic=f['floor']==3
    if f.get('style')=='wall_vanity':
        body=cuboid((x+2,y-150,top-200,x+60,y+150,top))
        diffuser=cuboid((x+60,y-135,top-185,x+65,y+135,top-15))
        body.label=prefix+':shade';body.color=srgb('#30363B')
        diffuser.label=prefix+':diffuser';diffuser.color=srgb('#FFE7C6')
        return bd.Compound(children=[body,diffuser],label=prefix)
    if f.get('style')=='wall':
        body=cuboid((x-80,y-30,top-200,x+80,y+50,top))
        diffuser=cuboid((x-65,y-35,top-180,x+65,y-30,top-20))
        body.label=prefix+':shade';body.color=srgb('#30363B')
        diffuser.label=prefix+':diffuser';diffuser.color=srgb('#FFE7C6')
        return bd.Compound(children=[body,diffuser],label=prefix)
    if f['style']=='paper_pendant':
        from .house_fitout import turned
        bottom=round(f['light_position_glb_m'][1]*1000)
        children=[]
        cord=top-18-(bottom+330)
        for suffix,profile,color in [
            ('mount',[(0,0),(42,0),(42,18),(0,18)],'#37332D'),
            ('stem',[(0,-cord),(4,-cord),(4,0),(0,0)],'#37332D'),
            ('shade',[(0,304),(48,304),(48,315),(27,315),(27,330),(0,330)],'#725436'),
            ('diffuser',[(0,0),(80,0),(159,16),(230,61),(266,115),(276,154),
                         (266,193),(230,247),(159,286),(80,304),(0,304)],'#FFF5D9')]:
            obj=turned(profile,x,y,top-18 if suffix in ('mount','stem') else bottom)
            obj.label=prefix+':'+suffix
            obj.color=srgb(color)
            children.append(obj)
        return bd.Compound(children=children,label=prefix)
    bottom=top-(155 if attic else 320)
    parts=[(cuboid((x-45,y-45,top-12,x+45,y+45,top)),':mount','#30363B'),
           (cuboid((x-4,y-4,bottom+55,x+4,y+4,top-12)),':stem','#30363B')]
    wide=f['room'] in ('ldk','master','bed2','bed3')
    radius=216 if wide else 105
    outer=bd.Solid.make_cylinder(radius,55,bd.Plane(origin=(x,y,bottom)))
    bore=bd.Solid.make_cylinder(radius-8,55,bd.Plane(origin=(x,y,bottom)))
    parts.extend([(outer.cut(bore),':shade','#AC8B63' if wide else '#F1EEE7'),
                  (bd.Solid.make_cylinder(radius-8,5,bd.Plane(origin=(x,y,bottom))),':diffuser','#FFE7C6')])
    children=[]
    for shape,suffix,color in parts:
        shape.label=prefix+suffix;shape.color=srgb(color);children.append(shape)
    return bd.Compound(children=children,label=prefix)


@orient_shape
def indoor_lighting_group(floor_number,p,g):
    return bd.Compound(children=[_lamp(f) for f in indoor_fixture_layout(p,g) if f['floor']==floor_number],
                       label=f'F{floor_number}:indoor_lights' if floor_number<3 else 'attic:indoor_lights')


def apply_indoor_lighting_metadata(document,p,g):
    fixtures={f['diffuser_label']:f for f in indoor_fixture_layout(p,g)}
    for node in document['nodes']:
        if node.get('name') in fixtures:node.setdefault('extras',{})['indoorLight']=fixtures[node['name']]
    document['asset'].setdefault('extras',{})['indoorLighting']={'revision':'R22','fixtures':list(fixtures.values())}


def indoor_lighting_manifest(p,g):
    return {'revision':'R22','fixtures':indoor_fixture_layout(p,g),
            'assumptions':['R22室内灯具按房间分别命名；吊灯及阁楼灯尺寸、暖白色和相对亮度为演示假设，可独立一键开关；照度、电气、防水等级和施工安装未设计。']}
