"""R22 finish carpentry and furnishing details, millimetres above local FL.

The measured points below are in the approved west-entry plan, converted to
the assembly's authoring frame before the normal house reflection. Only
free-standing accessories inherit the switch for moveable furniture.
"""
from cadgen import build123d as bd, srgb
from math import cos, sin


def room_details(number, p):
    from .house_geometry import cuboid
    from .house_plan import floor_plan
    from .orientation import shape
    from shapely.ops import unary_union
    from .house_geometry import aperture_footprint, extruded_polygon, polygons

    z0 = (number-1)*p.storey_height
    fixed, loose = [], []
    oak, walnut, linen, ink, brass = '#D2AD82','#775642','#F1E8D8','#27323A','#BD9261'
    sage, terracotta, slate = '#618479','#B16546','#476578'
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
        round_item(name+':pot',x,y,z,r,r*1.48,'#D5C3B0')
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
                add(bd.Solid.extrude(face,(0,0,4)),f'{name}:leaf_{i}_{j}',[sage,'#47644A','#879858'][i%3],True)
    def art(name,x,y,z,w,h,accent):
        block(name+':frame',x,y,z,w,36,h,walnut)
        block(name+':mat',x+22,y-4,z+22,w-44,5,h-44,linen)
        block(name+':landscape',x+65,y-7,z+64,w-130,4,h*.34,accent)
        disk=bd.Solid.make_cylinder(h*.143,5,bd.Plane(origin=(x+w*.64,y-10,z0+z+h*.65),z_dir=(0,1,0)))
        add(disk,name+':sun',terracotta)
    def drape(name,x,y,w,h):
        block(name+':rail',x-130,y,h+30,w+260,52,36,walnut)
        for side,edge in enumerate([x-128,x+w-58]):
            for i in range(5):
                round_item(f'{name}:pleat_{side}_{i}',edge+i*41,y+35,45,23,h-15,
                           linen if i%2 else '#DAD0C0',False)
    def wardrobe(name,x,y,width,n,turn=False):
        for i in range(n):
            a=i*width/n
            u,v=(x,y+a+4) if turn else (x+a+4,y)
            w,d=(20,width/n-8) if turn else (width/n-8,20)
            block(f'{name}:front_{i}',u,v,50,w,d,1900,oak)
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
            obj.color=srgb('#E4D9C9')
            fixed.append(obj)
        if room.id in ('wc','wash','bath','foyer'):
            obj=extruded_polygon(face,z0,5)
            obj.label=f'F{number}:finishes:{room.id}:tile'
            obj.color=srgb('#9D9C93' if room.id=='foyer' else '#D3D5D0')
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
        block('foyer:mirror_frame',2045,446,470,35,997,1580,walnut)
        block('foyer:mirror',2041,476,500,5,937,1520,'#9CACAD')
        block('foyer:runner',850,1180,5,1100,550,7,'#72685E',True)
        block('foyer:wood_threshold',580,1125,5,1500,52,22,oak)
        block('living:rug',2580,555,0,1530,995,9,'#DAD1BD',True,3)
        for i in range(3):
            block(f'living:weave_{i}',2600+38*i,595,9,12,915,2,sage,True)
        for i in range(21):
            block(f'living:tv_slats_{i}',2350+87*i,180,1150,51,28,1110,oak)
        block('living:picture_ledge',2310,180,1140,1880,155,30,walnut)
        for i,(x,c) in enumerate([(2600,terracotta),(2870,linen),(4550,sage)]):
            block(f'living:pillow_{i}',x,1990,454,330,191,336,c,True,73)
        for i,(x,y) in enumerate([(3250,860),(3260,858)]):
            block(f'living:album_{i}',x,y,380+25*i,230,180,25,[slate,linen][i],True)
        planter('living:fern',4500,505,0,101)
        drape('living:linen',5440,212,2100,2210)
        block('living:air_conditioner',7750,2160,2260,260,890,277,linen,False,32)
        block('living:vent',7745,2205,2295,24,800,37,ink)
        for i,(x,y) in enumerate([(6530,1580),(7000,1580),(6530,2280),(7000,2280)]):
            block(f'dining:mat_{i}',x-165,y-201,730,330,402,5,'#989579',True)
            round_item(f'dining:plate_{i}',x,y,735,118,14,linen)
            round_item(f'dining:bowl_{i}',x,y,749,68,40,'#466371')
            round_item(f'dining:cup_{i}',x,y+151,735,41,86,terracotta)
        planter('dining:foliage',6765,1930,730,62)
        block('kitchen:panel',4460,3166,100,2510,22,710,oak)
        block('kitchen:duct_trim',6275,3375,2550,360,260,50,'#737B81')
        for i in range(17):
            block(f'kitchen:reed_{i}',4490+150*i,3153,100,20,16,710,walnut)
        block('kitchen:cutting_board',5580,3350,854,430,300,24,oak,True,10)
        for i in range(3):
            round_item(f'kitchen:jar_{i}',5350+140*i,4980,900,54,181+i*30,linen)
        block('kitchen:upper_cabinet',5220,4830,1530,1820,350,764,oak)
        for i in range(4):
            block(f'kitchen:overhead_{i}',5223+455*i,4814,1536,449,18,750,'#D4C6B2')
            block(f'kitchen:grip_{i}',5380+455*i,4798,1572,138,16,12,walnut)
        wardrobe('ldk:pantry',3180,4560,810,2)
        wardrobe('wash:store',3680,5380,600,2,True)
        block('wash:towel_bar',6030,6430,1320,60,475,30,brass)
        block('wash:linen',6010,6460,970,33,360,351,'#BCCFCD')
        block('wash:mat',4900,5920,5,1050,560,10,'#8AABA6',True)
        block('bath:mirror',7990,5450,800,20,610,1100,'#92A9AC')
        block('bath:tray',7850,5490,720,160,540,34,walnut)
        for i in range(3):
            round_item(f'bath:soap_{i}',7910,5570+139*i,754,43,160+i*28,[sage,linen,terracotta][i])
        block('bath:drain',7020,5530,5,160,160,4,'#88939A')
        for i in range(2):
            block(f'under_stairs:bin_{i}',280+350*i,5850,425,320,260,280,oak,True,14)
    else:
        for room,x,y,ax,ay,colour in [('master',4690,1000,6290,2400,terracotta),
                                     ('bed2',2940,2700,3690,1600,sage),
                                     ('bed3',4490,5200,6440,6450,slate)]:
            # Workstations face the same way as the existing chairs.
            block(room+':monitor_foot',x+342,y+275,730,250,170,18,ink,True)
            block(room+':monitor_stand',x+448,y+338,748,38,45,177,ink,True)
            block(room+':monitor',x+198,y+315,858,540,42,338,ink,True,10)
            block(room+':display',x+216,y+310,878,504,6,298,slate,True)
            block(room+':keyboard',x+260,y+60,730,420,155,20,'#E2DED7',True,7)
            for i in range(4):
                block(f'{room}:book_{i}',x+808+42*i,y+247,730,38,200,223+21*i,
                      [colour,linen,walnut,slate][i],True)
            round_item(room+':lamp_base',ax,ay,500,96,25,walnut)
            round_item(room+':lamp_stem',ax,ay,525,14,237,brass)
            round_item(room+':lamp_shade',ax,ay,732,136,198,linen)
        for i,(room,x,y,w,d,colour) in enumerate([('master',6660,1210,1300,340,terracotta),
                ('bed2',1720,1150,320,900,sage),('bed3',6745,4930,890,305,slate)]):
            block(room+':bed_runner',x,y,528,w,d,24,colour,True,11)
        block('master:rug',5890,1190,0,662,966,8,'#CCAD93',True)
        block('bed2:rug',1180,2190,0,1370,505,9,'#A3B19E',True)
        block('bed3:rug',5740,4980,0,800,1150,9,'#ACB7C3',True)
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
