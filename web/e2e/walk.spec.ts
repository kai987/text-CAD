import { expect, test } from '@playwright/test';
import type { WalkFrame } from '../src/walk-controller';

test('click to look freely, walk in the new direction, and release the mouse independently', async ({page}, info) => {
  test.skip(info.project.name!=='desktop', 'Touch navigation is exercised in the walkthrough test.');
  await page.addInitScript(()=>localStorage.setItem('text-cad.locale','en'));
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{ if(message.type()==='error') errors.push(message.text()); });
  await page.goto('?model=house&view=3d&walk=entry&environment=day');
  const canvas=page.locator('.scene-host canvas');
  const frame=async():Promise<WalkFrame>=>JSON.parse((await canvas.getAttribute('data-walk-pose'))!);
  const lock=()=>canvas.evaluate(el=>document.pointerLockElement===el);
  await expect(page).toHaveTitle(/Japanese two-storey house/);
  await expect(canvas).toHaveAttribute('data-projection','first-person');
  await expect(page.locator('.walk-guidance')).toContainText('Click the scene');
  const box=(await canvas.boundingBox())!;
  // Click the facade above the interactive front door to capture the mouse.
  const x=box.x+box.width/2, y=box.y+box.height*.18;
  const start=await frame();
  // The standalone headless shell can deny pointer lock. Only accept the
  // bounded fallback if the browser actually reports this limitation.
  const support=await canvas.evaluateHandle(el=>{
    const state={denied: !el.requestPointerLock || !document.exitPointerLock};
    document.addEventListener('pointerlockerror',()=>{ state.denied=true; },{once:true});
    return state;
  });
  await page.mouse.click(x,y);
  await expect.poll(async()=> (await frame()).mouseLook).not.toBe('drag');
  const captured=await lock();
  if (captured) {
    await expect(page.locator('.walk-reticle')).toBeVisible();
    await expect(page.locator('.walk-guidance')).toContainText('Esc to release');
    await expect(canvas).toHaveAttribute('data-render-state','idle');
    expect((await frame()).yaw).toBe(start.yaw);
    expect((await frame()).pitch).toBeCloseTo(start.pitch);
    // Playwright's absolute mouse.move can be cancelled by recentering
    // in headless Chromium. Send relative motion under the actual lock.
    await canvas.dispatchEvent('mousemove',{movementX:150,movementY:-60});
  } else {
    expect(await support.evaluate(state=>state.denied)).toBe(true);
    await expect(page.locator('.walk-guidance')).toContainText('inside the scene');
    await page.mouse.move(x+150,y-60);
  }
  await expect.poll(async()=> (await frame()).yaw).toBeGreaterThan(start.yaw+.1);
  const turned=await frame();
  expect(turned.pitch).toBeGreaterThan(start.pitch);
  expect([turned.x,turned.y]).toEqual([start.x,start.y]);
  await page.keyboard.down('w');
  await expect.poll(async()=> (await frame()).y).toBeGreaterThan(start.y+100);
  await page.keyboard.up('w');
  expect((await frame()).x).toBeGreaterThan(start.x);
  await page.keyboard.press('Escape');
  await expect.poll(lock).toBe(false);
  await expect(page.locator('.walk-reticle')).toHaveCount(0);
  await expect.poll(async()=> (await frame()).mouseLook).toBe('drag');
  await expect(canvas).toHaveAttribute('data-render-state','idle');
  await expect(canvas).toHaveAttribute('data-projection','first-person');
  await expect(page).toHaveURL(/walk=entry/);
  const released=await frame();
  // On slow GPUs the key can stay down long enough to reach the door.
  // Its contextual action then takes the place of the general look hint.
  if (released.action==='openDoor' || released.action==='closeDoor') {
    const name=released.action==='openDoor'?'Open door':'Close door';
    await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
  } else {
    await expect(page.locator('.walk-guidance')).toContainText('Click the scene');
  }
  await page.mouse.move(x,y);
  expect((await frame()).yaw).toBe(released.yaw);
  await page.mouse.down();
  await page.mouse.move(x-90,y+30);
  await page.mouse.up();
  await expect.poll(async()=> (await frame()).yaw).toBeLessThan(released.yaw);
  expect(await lock()).toBe(false);
  await page.keyboard.press('Escape');
  await expect(canvas).toHaveAttribute('data-projection','orthographic');
  await expect(page.locator('[role="alert"],vite-error-overlay')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('house walkthrough opens doors, traverses the stair and restores the cutaway', async ({page}, info) => {
  // Desktop covers the entire street-to-stairs walk without teleporting.
  // Allow for software WebGL while keeping the individual waypoint deadlines.
  if (info.project.name === 'desktop') test.setTimeout(270_000);
  await page.addInitScript(()=>localStorage.setItem('text-cad.locale','en'));
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{ if(message.type()==='error') errors.push(message.text()); });
  await page.goto('?model=house&view=3d&mode=first&environment=day&indoorLights=on');
  await expect(page).toHaveTitle(/text-CAD/);
  const canvas=page.locator('.scene-host canvas');
  const go=page.locator('.walk-jump select');
  const pose=async():Promise<WalkFrame>=>JSON.parse((await canvas.getAttribute('data-walk-pose'))!);
  const idle=async()=>expect(canvas).toHaveAttribute('data-render-state','idle');
  const until=async(test:(frame:WalkFrame)=>boolean)=>expect.poll(
    async()=>test(await pose()),{intervals:[50,80,100]}).toBe(true);

  await page.getByRole('button',{name:'Walk through',exact:true}).click();
  await expect(canvas).toHaveAttribute('data-projection','first-person');
  await expect(page).toHaveURL(/walk=approach/);
  await expect(canvas).toBeVisible();
  await idle();
  const marker=page.locator('.walk-marker');
  const street=await marker.getAttribute('transform');
  await expect(page.locator('.walk-location')).toContainText('Street view');
  expect((await pose()).room).toBe('outside');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await go.selectOption('entry');
  await until(p=>p.y===-2850);
  await expect(marker).not.toHaveAttribute('transform',street!);

  if (info.project.name==='desktop') {
    // Return to the street on the entrance axis, then walk through both doors without a jump.
    await page.keyboard.down('s');
    await until(p=>p.y < -7000);
    await page.keyboard.up('s');
    await page.keyboard.down('w');
    await expect(canvas).toHaveAttribute('data-open-doors',/D01/);
    await until(p=>p.room==='foyer');
    await expect(canvas).toHaveAttribute('data-open-doors',/D02/);
    await until(p=>p.room==='ldk');
    await until(p=>p.y>6500);
    await page.keyboard.up('w');
    expect((await pose()).height).toBe(1400);
    await page.keyboard.down('a');
    await until(p=>p.level===2 && p.x<710);
    await page.keyboard.up('a');
    await page.keyboard.down('s');
    await until(p=>p.room==='hall');
    await page.keyboard.up('s');
    await idle();
    expect((await pose()).height).toBe(2800);
    await expect(page.locator('.walk-location')).toContainText('Upstairs hall');
    await expect(page.getByRole('button',{name:'Lower ladder'})).toBeVisible();
  } else {
    const pad=page.getByRole('button',{name:'Forward',exact:true});
    await pad.scrollIntoViewIfNeeded();
    const padBox=(await pad.boundingBox())!;
    const session=await page.context().newCDPSession(page);
    const finger={x:padBox.x+20,y:padBox.y+20};
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
    await until(p=>p.y > -1850);
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await idle();
    const before=(await pose()).yaw;
    const box=(await canvas.boundingBox())!;
    const centre={x:box.x+box.width/2,y:box.y+box.height/2};
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[centre]});
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...centre,x:centre.x+80}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await until(p=>p.yaw>before+.2);
    expect((await pose()).mouseLook).toBe('drag');
    await session.detach();
  }

  for(const [id,room] of [['master','master'],['balcony','balcony'],['attic','attic'],['living','ldk']]) {
    await go.selectOption(id);
    await until(p=>p.room===room);
    await expect(page).toHaveURL(new RegExp('walk='+id));
  }
  await page.getByRole('button',{name:'Night',exact:true}).click();
  await expect(canvas).toHaveAttribute('data-scene-environment','night');
  await idle();
  const map=page.getByRole('button',{name:'Floor map'});
  await map.click();
  await expect(page.locator('.walk-map')).toHaveCount(0);
  await go.selectOption('bed3');
  await expect(page.locator('.walk-location')).toContainText('North bedroom');
  await map.click();
  const {x,y}=await pose();
  await expect(marker).toHaveAttribute('transform',new RegExp('^translate\\('+x+' '+(-y)+'\\)'));
  if(info.project.name==='desktop') await page.keyboard.press('Escape');
  else await page.getByRole('button',{name:'Exit walk'}).tap();
  await expect(canvas).toHaveAttribute('data-projection','orthographic');
  await expect(canvas).not.toHaveAttribute('data-walk-pose',/.+/);
  await expect(page).not.toHaveURL(/walk=/);
  await expect(page).toHaveURL(/mode=first/);
  await expect(page.getByRole('button',{name:'First-floor interior',exact:true})).toHaveAttribute('aria-pressed','true');
  await idle();
  await expect(page.locator('[role="alert"],vite-error-overlay,.canvas-message')).toHaveCount(0);
  expect(errors).toEqual([]);
});
