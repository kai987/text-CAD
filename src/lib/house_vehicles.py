"""Original parametric parking studies. Body envelopes in mm, mirrors folded.
Published L/W/H and wheelbase constrain the silhouettes. Trim, track, tyres,
body sections and overhang split are illustrative, not manufacturer CAD.
"""
from math import cos, sin, pi
from cadgen import build123d as bd, srgb

CARS = (
    dict(id='century', name='Toyota Century SUV', length=5205, width=1990, height=1805,
         wheelbase=2950, front_axle=1040, radius=398, paint='#F0EDE3',
         source='https://global.toyota/en/newsroom/toyota/39708909.html'),
    dict(id='gtr', name='Nissan GT-R R35', length=4710, width=1895, height=1370,
         wheelbase=2780, front_axle=960, radius=351, paint='#185DB5',
         source='https://history.nissan.co.jp/GT-R/R35/1904/www-asia.nissan-cdn.net/content/dam/Nissan/jp/vehicles/gt-r/2203/pdf/gt-r_specsheet.pdf'),
)


def parked_cars(bays):
    result = []
    for car, (left, bottom, right, top) in zip(CARS, bays, strict=True):
        x = (left+right)/2
        rear = top - 445
        half = car['width']/2
        bounds = [x-half, rear-car['length'], x+half, rear]
        if bounds[0] < left or bounds[1] < bottom or bounds[2] > right:
            raise ValueError(f"{car['name']} exceeds its marked bay")
        result.append({**car, 'bounds_mm': bounds, 'front_clearance_mm': bounds[1]-bottom,
                       'rear_clearance_mm': top-rear, 'side_clearance_mm': bounds[0]-left})
    return result


def vehicle(car, ground):
    """Loft the body and greenhouse separately, with cut wheel arches."""
    parts = []
    tag = 'vehicles:'+car['id']
    suv = car['id']=='century'
    length, half, height, tyre, paint = (car[k] for k in ('length','width','height','radius','paint'))
    half /= 2
    dark, glass, metal, alloy = '#161D25','#263945','#B9C1C5','#5E6774'
    left, front, right, _ = car['bounds_mm']
    def add(name, obj, color):
        obj.label = tag+':'+name
        obj.color = srgb(color)
        parts.append(obj)
    def box(name, a,b,c, x,y,z, color):
        add(name, bd.Solid.make_box(x-a,y-b,z-c,bd.Plane(origin=(a,b,c))),color)
    def cylinder(x,y,z,r,h,axis):
        return bd.Solid.make_cylinder(r,h,bd.Plane(origin=(x,y,z),z_dir=axis))
    def panel(name, points, axis, color):
        add(name,bd.Solid.extrude(bd.Face(bd.Wire.make_polygon(points,close=True)),axis),color)
    def shell(sections):
        wires=[]
        for y,w,z,base in sections:
            section=[(-w*.90,base),(w*.90,base),(w,base+95),(w,z-92),
                     (.93*w,z-20),(.67*w,z),(-.67*w,z),(-.93*w,z-20),(-w,z-92),(-w,base+95)]
            wires.append(bd.Wire.make_polygon([(x,y,h) for x,h in section],close=True))
        return bd.Solid.make_loft(wires,ruled=True)
    belt = 1080 if suv else 825
    floor = 185 if suv else 125
    body = shell([(41,half*.88,918 if suv else 582,floor+56),
                  (260,half*.98,991 if suv else 674,floor),
                  (car['front_axle'],half,1040 if suv else 794,floor),
                  (length*.37,half*.987,belt,floor),
                  (length*.63,half*.987,belt,floor),
                  (car['front_axle']+car['wheelbase'],half,belt+35,floor),
                  (length-260,half*.97,belt+41,floor+38),
                  (length-28,half*.89,belt+12,floor+68)])
    for axle in (car['front_axle'],car['front_axle']+car['wheelbase']):
        for sign in (-1,1):
            body=body.cut(cylinder(sign*(half-335),axle,tyre,tyre+43,380,(sign,0,0)))
    add('coachwork',body,paint)
    # Shaped windscreen, roof, rear glass and side lights.
    start,roof_a,roof_b,end = (1390,2040,4500,4950) if suv else (1380,2140,3020,3900)
    w0,w1=half*.93,half*(.806 if suv else .740)
    def cabin(name, rows, color):
        wires=[]
        for y,bottom,top,low,high in rows:
            wires.append(bd.Wire.make_polygon([(-low,y,bottom),(low,y,bottom),(high,y,top),(-high,y,top)],close=True))
        add(name,bd.Solid.make_loft(wires,ruled=True),color)
    cabin('smoked_glass',[(start,belt-120,belt+34,w0,w0-28),(roof_a,belt-110,height-54,w0,w1),
                         (roof_b,belt-100,height-54,w0,w1),(end,belt-55,belt+62,w0-60,w0-94)],glass)
    cabin('roof',[(roof_a-52,height-103,height-73,w1,w1-72),(roof_a+200,height-60,height,w1+10,w1-105),
                  (roof_b-145,height-60,height,w1+10,w1-105),(roof_b+58,height-114,height-79,w1,w1-65)],paint)
    for s in (-1,1):
        def trim(name, a,b,c, x,y,z, color):
            box(f'{name}_{s}',min(s*a,s*x),b,c,max(s*a,s*x),y,z,color)
        def strut(name,a,b,width,color):
            v=bd.Vector(*b)-bd.Vector(*a)
            axis=bd.Vector(0,1,0).cross(v.normalized()).normalized()
            pl=bd.Plane(origin=a,x_dir=axis,z_dir=v)
            face=bd.Face.make_rect(52,width,pl)
            add(f'{name}_{s}',bd.Solid.extrude(face,v),color)
        strut('windshield_pillar',(s*(w0-8),start,belt),(s*w1,roof_a,height-65),78,paint)
        strut('rear_pillar',(s*w1,roof_b,height-99),(s*(w0-75),end,belt+38),172 if suv else 168,paint)
        for j,y in enumerate((2730,3890) if suv else (2950,)):
            strut(f'pillar_{j}',(s*w0,y,belt-45),(s*w1,y,height-44),103,dark)
        trim('sill',half*.951,car['front_axle']+tyre+45,floor,half*.993,
             car['front_axle']+car['wheelbase']-tyre-45,floor+79,dark)
        trim('window_surround',w0-30,start,belt-39,w0+36,end-160,belt+5,metal if suv else dark)
        trim('folded_mirror',w0-22,roof_a-204,belt+26,half,roof_a+20,belt+138,dark)
        for j,y in enumerate((2420,3490) if suv else (2650,)):
            trim(f'pull_{j}',half*.953,y,belt-133,half*.997,y+153,belt-91,metal)
        for j,y in enumerate((car['front_axle'],car['front_axle']+car['wheelbase'])):
            def disc(name, offset, radius, thickness, color):
                add(f'wheel_{s}_{j}_{name}',cylinder(s*(half-offset),y,tyre,radius,thickness,(s,0,0)),color)
            disc('tyre',298,tyre,273,'#20242B')
            disc('rim',32,tyre*.757,12,metal)
            disc('rotor',21,tyre*.66,10,'#303943')
            disc('hub',15,tyre*.19,14,alloy)
            spokes=12 if suv else 6
            for spoke in range(spokes):
                angle=2*pi*spoke/spokes
                points=[(s*(half-13),y+tyre*r*cos(angle+da),tyre+tyre*r*sin(angle+da))
                        for r,da in [(.15,-.22),(.72,-.07),(.72,.07),(.15,.22)]]
                panel(f'spoke_{s}_{j}_{spoke}',points,(s*10,0,0),metal if suv else alloy)
        if suv:
            for i,z in enumerate((625,780)):
                trim(f'headlight_{i}',480,12,z,842,110,z+108,dark)
                trim(f'led_{i}',512,2,z+30,823,14,z+65,'#E9F8FF')
                trim(f'tail_{i}',442,length-85,z+50,865,length,z+142,'#A62232')
            trim('intake',520,8,330,796,82,486,dark)
        else:
            # The lens sits proud of the nose and sweeps back over the fender.
            def lens(name, sections, colour):
                wires=[bd.Wire.make_polygon([(s*x,y,z) for x,z in points],close=True)
                       for y,points in sections]
                add(f'{name}_{s}',bd.Solid.make_loft(wires,ruled=True),colour)
            lens('headlight',[(12,[(499,450),(809,484),(837,610),(608,573)]),
                              (219,[(606,546),(890,558),(881,673),(680,687)]),
                              (483,[(781,623),(910,609),(875,700),(824,730)])],dark)
            lens('led',[(4,[(523,468),(796,497),(817,593),(616,559)]),
                        (210,[(635,569),(879,574),(867,685),(691,695)]),
                        (459,[(794,640),(895,635),(873,705),(829,730)])],'#AFCEDE')
            for i,x in enumerate((630,748)):
                add(f'headlight_projector_{s}_{i}',cylinder(s*x,1,515+i*15,35,12,(0,1,0)),'#ECF8FF')
            panel(f'grille_v_{s}',[(s*x,2,z) for x,z in [(461,556),(417,550),(301,413),
                  (0,413),(0,384),(317,384)]],(0,14,0),metal)
            panel(f'hood_vent_{s}',[(s*330,564,728),(s*466,564,728),(s*386,904,787)],(0,0,-14),dark)
            trim('intake',545,5,233,822,67,375,dark)
            trim('daylight',572,0,315,801,9,341,'#D3EEFF')
            for idx,dx in enumerate((480,724)):
                add(f'taillight_{s}_{idx}',cylinder(s*dx,length-44,634,104,42,(0,1,0)),'#AD182B')
                add(f'tail_centre_{s}_{idx}',cylinder(s*dx,length-4,634,58,4,(0,1,0)),'#590F19')
            trim('spoiler_mount',498,length-300,837,559,length-195,990,paint)
    if not suv:
        box('rear_wing',-837,length-333,974,837,length-128,1033,paint)
    gw,lo,hi=(452,322,878) if suv else (458,181,548)
    box('grille_surround',-gw-24,22,lo-16,gw+24,72,hi+21,metal if suv else dark)
    box('grille',-gw,15,lo,gw,28,hi,'#11171B')
    for j in range(1,13):
        if suv:
            x=-gw+2*gw*j/13
            box(f'grille_bar_{j}',x-9,8,lo,x+9,19,hi,metal)
        else:
            z=lo+(hi-lo)*j/13
            box(f'grille_bar_{j}',-gw,8,z,gw,19,z+6,alloy)
    box('front_plate',-162,0,lo+58,162,20,lo+213,'#EBEAE1')
    box('rear_plate',-162,length-49,435,162,length,590,'#EBEAE1')
    box('splitter',-half*.9,0,floor,half*.9,268,floor+64,dark)
    return bd.Compound(children=parts,label=tag).moved(bd.Location(((left+right)/2,front,ground)))


def vehicle_group(bays,ground):
    return bd.Compound(children=[vehicle(c,ground) for c in parked_cars(bays)],label='yard:vehicles')
