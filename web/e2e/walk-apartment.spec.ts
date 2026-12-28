import {test,expect} from '@playwright/test';
import type {WalkFrame} from '../src/walk-controller';

test('walk the 2LDK, use a balcony door, adjust room lamps and return to the cutaway',async({page},info)=>{
  test.setTimeout(210_000);
  const touch=info.project.name==='mobile';
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error') errors.push(e.text());});
  await page.addInitScript(()=>localStorage.setItem('text-cad.locale','en'));
  await page.goto('?model=apartment&view=3d&mode=interior&environment=day&indoorLights=on');
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  const power=page.getByRole('switch',{name:'Room light',exact:true});
  const canvasSelector='.scene-host canvas';
  const canvas=page.locator(canvasSelector);
  const location=page.locator('.walk-location');
  const pose=async():Promise<WalkFrame>=>JSON.parse((await canvas.getAttribute('data-walk-pose'))!);
  const idle=()=>expect(canvas).toHaveAttribute('data-render-state','idle');
  const go=page.locator('.walk-jump select');
  const plan=await page.request.get('artifacts/output/review/apartment_2ldk_manifest.json');
  await expect(plan).toBeOK();
  const {external_wall:south,ldk_depth:depth}=(await plan.json()).parameters;
  const north=south+depth;
  const clearance=({y}:WalkFrame)=>Math.min(y-south,north-y);
  const margin=200; // mm inside the LDK, beyond the player's 162 mm radius

  async function walkIntoLivingArea(from:'entry'|'balcony') {
    await idle();
    const cross=async()=>{
      // Keep one continuous input. On software WebGL the full entry route can
      // take longer than a single assertion, even while the player advances.
      if(from==='entry') await expect(location,'Walk through the entrance into the hallway').toContainText('Hallway');
      // The balcony sill already reports 'ldk'. Check the actual clearance
      // on animation frames without round-tripping to Node for each sample.
      await test.step(`Walk from ${from==='entry'?'hallway':from} into the LDK`,async()=>{
        await page.waitForFunction(({selector,south,north,margin})=>{
          const raw=document.querySelector(selector)?.getAttribute('data-walk-pose');
          if(!raw) return false;
          const {room,y}:WalkFrame=JSON.parse(raw);
          return room==='ldk' && Math.min(y-south,north-y)>margin;
        },{selector:canvasSelector,south,north,margin},{polling:'raf',timeout:45_000});
      });
    };
    if(touch) {
      const pad=button('Forward');
      await pad.scrollIntoViewIfNeeded();
      const {x,y,width,height}=(await pad.boundingBox())!;
      const session=await page.context().newCDPSession(page);
      try {
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]});
        await cross();
      } finally {
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await session.detach();
      }
    } else {
      await page.keyboard.down('w');
      try {
        await cross();
      } finally {
        await page.keyboard.up('w');
      }
    }
    await idle();
    const inside=await pose();
    expect(inside).toMatchObject({room:'ldk',height:0});
    expect(clearance(inside)).toBeGreaterThan(margin);
  }
  async function hit(x=.5,y=.5) {
    await idle();
    const box=(await canvas.boundingBox())!;
    const px=box.x+x*box.width,py=box.y+y*box.height;
    if(touch) await page.touchscreen.tap(px,py);
    else await page.mouse.click(px,py);
  }

  await expect(page).toHaveTitle(/Japanese apartment/);
  await button('Walk through').click();
  await expect(canvas).toHaveAttribute('data-projection','first-person');
  await expect(page).toHaveURL(/walk=entry/);
  await expect(go.locator('option[value="attic"],option[value="stairs"],option[value="parking"]')).toHaveCount(0);
  await expect(location).toContainText('Shared corridor');
  await hit();
  await expect(canvas).toHaveAttribute('data-open-doors','D01');
  await walkIntoLivingArea('entry');
  if(touch) await button('Room controls').tap();
  await expect(button('Open east slider')).toBeVisible();
  await go.selectOption('balcony');
  await expect(location).toContainText('Balcony');
  await hit();
  await expect(button('Close east slider')).toBeVisible();
  await expect(button('Open west slider')).toBeVisible();
  await walkIntoLivingArea('balcony');
  // The door cannot close on the player. Verify clearance through the UI too.
  await button('Close east slider').click();
  await expect(button('Open east slider')).toBeVisible();
  await idle();
  await button('Open east slider').click();
  await expect(button('Close east slider')).toBeVisible();
  await button('Close west curtains').click();
  await expect(button('Open west curtains')).toBeVisible();
  await go.selectOption('master');
  await expect(location).toContainText('West bedroom');
  if(touch) await button('Open north window').tap();
  else await page.keyboard.press('v');
  await expect(button('Close north window')).toBeVisible();
  await button('Close blinds').click();
  await expect(button('Open blinds')).toBeVisible();
  await power.click();
  await expect(canvas).toHaveAttribute('data-active-indoor-lights','10');
  await go.selectOption('bed2');
  await expect(power).toBeChecked();
  await expect(button('Open north window')).toBeVisible();
  await button('Night').click();
  await go.selectOption('master');
  await expect(power).not.toBeChecked();
  await expect(button('Open blinds')).toBeVisible();
  await expect(button('Close north window')).toBeVisible();
  await go.selectOption('living');
  await expect(button('Open west curtains')).toBeVisible();
  await expect(button('Close east slider')).toBeVisible();
  await button('Exit walk').click();
  await expect(canvas).toHaveAttribute('data-projection','orthographic');
  await expect(canvas).toHaveAttribute('data-active-indoor-lights','0');
  await expect(button('Interior cutaway')).toHaveAttribute('aria-pressed','true');
  await expect(page).not.toHaveURL(/walk=/);
  await expect(page.locator('.walk-room,.canvas-message,[role="alert"],vite-error-overlay')).toHaveCount(0);
  expect(errors).toEqual([]);
});
