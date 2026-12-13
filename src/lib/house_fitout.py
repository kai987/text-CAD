"""R22 finish carpentry and furnishing details, millimetres above local FL.

The measured points below are in the approved west-entry plan, converted to
the assembly's authoring frame before the normal house reflection. Only
free-standing accessories inherit the switch for moveable furniture.
"""
from cadgen import build123d as bd, srgb
from math import cos, pi, sin


def turned(profile, x, y, z):
    """Closed radial section, in (radius, height) pairs relative to the base."""
    wire = bd.Wire.make_polygon([(x+r,y,z+h) for r,h in profile], close=True)
    return bd.Solid.revolve(bd.Face(wire),360,bd.Axis((x,y,z),(0,0,1)))


def room_details(number, p):
    from .house_geometry import cuboid
    from .house_plan import floor_plan
    from .orientation import shape
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    from .house_geometry import aperture_footprint, extruded_polygon, polygons

    z0 = (number-1)*p.storey_height
    fixed, loose = [], []
    oak, walnut, linen, ink, brass = '#C3A37C','#78583E','#F4F0E5','#383734','#AB8851'
    sage, clay, slate = '#777E65','#A96B50','#505F6B'
    greige, ash, stone = '#B9AFA1','#D5BC98','#ACABA3'
    def add(obj,name,color,mobile=False):
        obj.label=f'F{number}:'+('furniture:decor:' if mobile else 'finishes:')+name
        obj.color=srgb(color)
        (loose if mobile else fixed).append(obj)
    def block(name,x,y,z,w,d,h,color,mobile=False,r=0):
        obj=cuboid((x,y,z+z0,x+w,y+d,z+h+z0))
        if r:
            obj=bd.fillet(obj.edges(),r)
        add(obj,name,color,mobile)
    def round_item(name,x,y,z,radius,height,color,mobile=True):
        add(bd.Solid.make_cylinder(radius,height,bd.Plane(origin=(x,y,z+z0))),name,color,mobile)
    def planter(name,x,y,z,r):
        add(turned([(0,0),(.69*r,0),(.94*r,r*.4),(r,1.48*r),(0,1.48*r)],x,y,z+z0),name+':pot','#C1B5A4',True)
        round_item(name+':earth',x,y,z+1.48*r,r*.87,6,walnut)
        for i in range(11):
            a=i*2.4
            length=(2.05+i%4*.38)*r
            h=z+z0+r*1.42
            tips=[(x,y,h),(x+length*.54*cos(a)-.38*r*sin(a),y+length*.54*sin(a)+.38*r*cos(a),h+1.38*r),
                  (x+length*cos(a),y+length*sin(a),h+(2.35+.45*(i%3))*r)]
            # Folded blades give the plant a readable silhouette from the stair and entry.
            tips.append((x+length*.54*cos(a)+.38*r*sin(a),y+length*.54*sin(a)-.38*r*cos(a),h+1.38*r))
            for j,side in enumerate((1,3)):
                face=bd.Face(bd.Wire.make_polygon([tips[0],tips[side],tips[2]],close=True))
                add(bd.Solid.extrude(face,(0,0,4)),f'{name}:leaf_{i}_{j}',['#5A694C','#364932','#838957'][i%3],True)
    def art(name,x,y,z,w,h,accent):
        block(name+':frame',x,y,z,w,36,h,walnut)
        block(name+':mat',x+22,y-4,z+22,w-44,4,h-44,linen)
        # Two overlapping mountain ridges and a small copper sun on a paper ground.
        for i,(ridge,c) in enumerate([([.46,.39,.55,.43,.48],accent),([.25,.36,.28,.37,.31],ink)]):
            path=[(.10,.11),(.9,.11)]+[(.9-.2*j,v) for j,v in enumerate(ridge)]
            face=bd.Face(bd.Wire.make_polygon([(x+u*w,y-4-3*i,z0+z+v*h) for u,v in path],close=True))
            add(bd.Solid.extrude(face,(0,-3,0)),f'{name}:ridge_{i}',c)
        disk=bd.Solid.make_cylinder(min(w,h)*.105,3,bd.Plane(origin=(x+w*.68,y-7,z0+z+h*.68),z_dir=(0,1,0)))
        add(disk,name+':sun',clay)
    def drape(name,x,y,w,h):
        block(name+':rail',x-140,y-32,h,w+280,114,28,ash)
        for side,edge in enumerate((x,x+w)):
            # Open centre for the balcony doors. A single rippled solid per
            # layer gives folds visible both from above and at eye level.
            for layer,start,width,depth,amplitude,c in [
                    ('sheer',-30,345,0,15,linen),('drape',-135,239,48,25,greige)]:
                line=[(edge+(1-2*side)*(start+width*i/48),y+depth+amplitude*sin(pi*i/6))
                      for i in range(49)]
                profile=Polygon(line+[(a,b+6) for a,b in reversed(line)])
                add(extruded_polygon(profile,z0+18,h-18),f'{name}:pleat_{layer}_{side}',c)
    def blind(name,y,width,drop):
        block(name+':blind_head',7950,y,2155,60,width,38,walnut)
        for i in range(drop):
            block(f'{name}:blind_slat_{i}',7954,y,2124-40*i,52,width,9,oak)
        for i in (0,1):
            block(f'{name}:blind_tape_{i}',7950,y+128+i*(width-272),2124-40*(drop-1),
                  4,16,31+40*(drop-1),walnut)
        block(name+':sill',7950,y,879,60,width,21,ash)
    def wardrobe(name,x,y,width,n,turn=False):
        for i in range(n):
            a=i*width/n
            u,v=(x,y+a+4) if turn else (x+a+4,y)
            w,d=(20,width/n-8) if turn else (width/n-8,20)
            block(f'{name}:front_{i}',u,v,50,w,d,1740 if name=='foyer:shoe' else 1935,
                  ash if name=='foyer:shoe' else '#D5CFC2')
            block(f'{name}:pull_{i}',u+(21 if turn else w-48),v+(d-52 if turn else -20),890,
                  22,22,255,walnut,False,5)
    # Follow the actual room perimeters and leave all doorways and floor-height
    # windows clear. This geometry is already in the canonical authoring frame.
    plan=floor_plan(number,p)
    openings=[aperture_footprint(d.axis,d.at,d.start,d.width,500) for d in plan.doors]
    openings.extend(aperture_footprint(*w,500) for w in plan.windows if w[1]==p.external_wall/2 and w[0]=='h')
    for room in plan.rooms:
        if room.id in ('stairs','under_stairs','balcony'):continue
        face=room.shape
        border=face.difference(face.buffer(-12,join_style=2)).difference(unary_union(openings))
        for i,profile in enumerate(polygons(border)):
            obj=extruded_polygon(profile,z0+7,69)
            obj.label=f'F{number}:finishes:{room.id}:skirting_{i}'
            obj.color=srgb('#DDD8CD')
            fixed.append(obj)
        if room.id in ('wc','wash','bath','foyer'):
            obj=extruded_polygon(face,z0,5)
            obj.label=f'F{number}:finishes:{room.id}:tile'
            obj.color=srgb('#77756D' if room.id=='foyer' else '#C2BFB5')
            fixed.append(obj)
    native_count=len(fixed)
    # Both toilets have a wall cabinet, towel and a small paper holder.
    block('wc:linen_cabinet',2210,6830,1040,840,270,364,oak)
    block('wc:shelf',2195,6810,1000,870,290,40,walnut)
    block('wc:cabinet_gap',2627,6826,1040,6,4,364,walnut)
    block('wc:paper_holder',2180,5975,625,110,154,130,linen,False,20)
    block('wc:towel_bar',3022,5500,1200,58,360,26,brass)
    block('wc:towel',3004,5550,860,33,246,342,sage)
    if number==1:
        wardrobe('foyer:shoe',580,350,1100,3,True)
        block('foyer:shoe:cap',180,344,1800,434,1112,29,walnut)
        block('foyer:shoe:light_strip',575,362,1829,14,1070,7,linen)
        art('foyer:art',238,1744,1020,508,644,sage)
        block('foyer:mirror_frame',2045,446,470,35,997,1580,walnut)
        block('foyer:mirror',2041,476,500,5,937,1520,'#9CACAD')
        block('foyer:runner',850,1180,5,1100,550,7,'#72685E',True)
        block('foyer:wood_threshold',580,1125,5,1500,52,22,oak)
        block('living:rug',2520,547,0,1600,995,9,'#DAD3C4',True,3)
        for i in range(3):
            block(f'living:weave_{i}',2545+22*i,564,9,7,960,2,'#9D937D',True)
        # Matte mineral wall behind the low TV console. The asymmetrical oak
        # screen stops short of the south glazing and the console back.
        block('living:tv_backing',2290,180,430,1800,12,2080,'#736E64')
        for row in range(4):
            for col in range(2):
                block(f'living:tv_stone_{row}_{col}',2292+900*col,192,432+520*row,896,17,516,stone)
        for side,x,width in [('left',2290,249),('right',3941,149)]:
            block('living:tv_stone_return_'+side,x,180,80,width,29,348,stone)
        block('living:lattice_back',4090,180,80,666,12,2430,'#635040')
        for i in range(13):
            block(f'living:tv_slats_{i}',4097+51*i,192,80,32,39,2430,oak)
        block('living:valance',2275,180,2510,2496,200,90,linen)
        block('living:light_strip',2290,265,2500,2466,24,10,linen)
        for i,(x,c) in enumerate([(2570,slate),(2930,linen),(4490,sage)]):
            block(f'living:pillow_{i}',x,1990,454,330,191,336,c,True,73)
        for i,(x,y) in enumerate([(3250,860),(3260,858)]):
            block(f'living:album_{i}',x,y,380+25*i,230,180,25,[slate,linen][i],True)
        planter('living:fern',4500,505,0,93)
        drape('living:linen',5440,212,2100,2210)
        blind('dining',1680,1840,7)
        block('living:air_conditioner',7750,2160,2260,260,890,277,linen,False,32)
        block('living:vent',7745,2205,2295,24,800,37,ink)
        for i,(x,y) in enumerate([(6530,1580),(7000,1580),(6530,2280),(7000,2280)]):
            block(f'dining:mat_{i}',x-165,y-214,730,330,428,5,'#A59A83',True)
            add(turned([(0,0),(78,0),(120,15),(120,22),(83,8),(0,8)],x,y,735),f'dining:plate_{i}',linen,True)
            add(turned([(0,0),(31,0),(31,7),(60,21),(75,68),(69,68),(54,26),(28,12),(0,12)],
                       x,y,743),f'dining:bowl_{i}',slate,True)
            add(turned([(0,0),(32,0),(41,85),(37,85),(28,7),(0,7)],x+79,y+147,735),f'dining:cup_{i}',sage,True)
            for j in (0,1):
                block(f'dining:chopstick_{i}_{j}',x-112,y-159+15*j,735,224,7,7,walnut,True)
        planter('dining:foliage',6765,1930,730,62)
        block('kitchen:panel',4460,3166,100,2510,22,710,'#575650')
        block('kitchen:panel_end',4426,3166,12,21,645,802,'#77756E')
        for i in range(14):
            block(f'kitchen:reed_{i}',6198+55*i,3148,100,35,18,710,oak)
        block('kitchen:soffit',4350,3050,2550,2690,2130,50,ash)
        block('kitchen:splash',5240,5167,880,1750,13,650,'#C7C4B8')
        block('kitchen:light_strip',5240,4860,1515,1750,24,15,linen)
        block('kitchen:cutting_board',5580,3350,854,430,300,24,oak,True,10)
        for i in range(3):
            round_item(f'kitchen:jar_{i}',5350+140*i,4980,880,54,181+i*30,linen)
            round_item(f'kitchen:lid_{i}',5350+140*i,4980,1061+i*30,55,12,walnut)
        block('kitchen:upper_cabinet',5220,4830,1530,1820,350,1014,walnut)
        for i in range(4):
            block(f'kitchen:overhead_{i}',5223+455*i,4812,1531,449,18,1011,ash)
            block(f'kitchen:grip_{i}',5380+455*i,4796,1550,138,16,10,ink)
        wardrobe('ldk:pantry',3180,4560,810,2)
        wardrobe('wash:store',3680,5380,600,2,True)
        block('wash:towel_bar',6030,6430,1320,60,475,30,brass)
        block('wash:linen',6010,6460,970,33,360,351,linen)
        block('wash:mat',4900,5920,5,1050,560,10,sage,True)
        block('wash:splash',5180,7094,820,908,6,1320,stone)
        block('wash:vanity_shelf',5180,6960,1500,908,134,24,oak)
        block('wash:light_strip',5210,6980,1486,566,22,14,linen)
        planter('wash:foliage',5920,7007,1524,30)
        # Start just above the tub's raised faucet foot (564 mm).
        block('bath:stone_panel',7994,5300,565,16,1760,2025,'#878479')
        block('bath:mirror',7974,5450,800,20,610,1100,'#92A9AC')
        block('bath:tray',7834,5490,720,160,540,34,walnut)
        for i,c in enumerate([sage,linen,clay]):
            x,y,h=7910,5570+139*i,143+i*22
            add(turned([(0,0),(38,0),(43,6),(43,h-14),(37,h),(16,h+6),(16,h+20),(0,h+20)],
                       x,y,754),f'bath:soap_{i}',c,True)
            round_item(f'bath:soap_cap_{i}',x,y,774+h,19,18,ink)
            block(f'bath:soap_pump_{i}',x-49,y-7,792+h,63,14,8,ink,True,3)
        block('bath:drain',7020,5530,5,160,160,4,'#88939A')
        for i in range(2):
            block(f'under_stairs:bin_{i}',280+350*i,5850,425,320,260,280,oak,True,14)
    else:
        for room,x,y,ax,ay,colour in [('master',4690,1000,6290,2400,clay),
                                     ('bed2',2940,2700,3690,1600,sage),
                                     ('bed3',4490,5200,6440,6450,slate)]:
            # Workstations face the same way as the existing chairs.
            block(room+':monitor_foot',x+342,y+275,730,250,170,18,ink,True)
            block(room+':monitor_stand',x+448,y+338,748,38,45,177,ink,True)
            block(room+':monitor',x+198,y+315,858,540,42,338,ink,True,10)
            block(room+':display',x+216,y+310,878,504,6,298,'#262C30',True)
            block(room+':keyboard',x+260,y+60,730,420,155,20,'#E2DED7',True,7)
            for i in range(4):
                block(f'{room}:book_{i}',x+808+42*i,y+247,730,38,200,223+21*i,
                      [colour,linen,walnut,slate][i],True)
            round_item(room+':lamp_base',ax,ay,500,97,25,walnut)
            round_item(room+':lamp_stem',ax,ay,525,20,47,brass)
            add(turned([(0,0),(87,0),(122,43),(134,103),(134,154),(114,213),
                        (67,249),(0,249)],ax,ay,z0+572),room+':lamp_shade',linen,True)
            round_item(room+':lamp_cap',ax,ay,821,60,8,walnut)
        for room,x,y,w,d,colour in [('master',6660,1210,1300,340,'#89745F'),
                ('bed2',1720,1150,320,900,sage),('bed3',6745,4930,890,305,slate)]:
            block(room+':bed_runner',x,y,555,w,d,24,colour,True,11)
            for i in range(2):
                a=28+i*18
                block(f'{room}:weave_{i}',x+(a if room=='bed2' else 9),y+(9 if room=='bed2' else a),
                      579,6 if room=='bed2' else w-18,d-18 if room=='bed2' else 6,2,linen,True)
        block('master:rug',5890,1190,0,662,966,8,'#C1B49D',True)
        block('bed2:rug',1180,2190,0,1370,505,9,'#B5B69F',True)
        block('bed3:rug',5740,4980,0,800,1150,9,'#A7ABAA',True)
        # Low timber trim and muted plaster, kept clear of the east windows.
        block('master:accent_panel',7992,1980,812,18,1690,1788,'#9A9180')
        block('master:oak_rail',7955,1980,815,37,1690,42,walnut)
        for i in range(10):
            block(f'master:lattice_{i}',7964,3170+49*i,857,28,27,1743,oak)
        block('bed2:accent_panel',4292,330,80,18,2320,2520,'#9FA28A')
        block('bed3:accent_panel',7992,4390,80,18,2700,780,'#808C8D')
        blind('master',680,1240,8)
        blind('bed3',4980,1840,9)
        drape('master:curtain',5940,214,1600,2120)
        drape('bed2:curtain',1190,214,1800,2120)
        wardrobe('master:closet',5910,3710,2000,4)
        wardrobe('bed2:closet',780,2100,1000,2,True)
        wardrobe('bed3:closet',3390,6480,2300,4)
        art('bed2:art',858,3244,1000,685,886,sage)
        art('master:art',4700,4244,1170,870,720,slate)
        art('bed3:art',5750,7064,960,795,905,sage)
        art('hall:art',1350,4244,1070,608,895,slate)
        for i,(x,y) in enumerate([(5130,180),(2950,180),(3540,6830)]):
            block(f'climate:unit_{i}',x,y,2260,820,270,272,linen,False,31)
            block(f'climate:louver_{i}',x+45,y+(265 if i<2 else -8),2290,730,18,42,ink)
    # Fixed room linings are independent from removable belongings.
    def reflect(parts):
        return [shape(part,p.width) for part in parts]
    return (bd.Compound(children=fixed[:native_count]+reflect(fixed[native_count:]),label=f'F{number}:finishes'),
            bd.Compound(children=reflect(loose),label=f'F{number}:furniture:decor'))
