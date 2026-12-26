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
  const canvas=page.locator('.scene-host canvas');
  const pose=async():Promise<WalkFrame>=>JSON.parse((await canvas.getAttribute('data-walk-pose'))!);
  const idle=()=>expect(canvas).toHaveAttribute('data-render-state','idle');
  const go=page.locator('.walk-jump select');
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
  await expect(page.locator('.walk-location')).toContainText('Shared corridor');
  await hit();
  await expect(canvas).toHaveAttribute('data-open-doors','D01');
  if (!touch) {
    await page.keyboard.down('w');
    await expect.poll(async()=>(await pose()).room).toBe('ldk');
    await page.keyboard.up('w');
    await idle();
    expect((await pose()).height).toBe(0);
  } else {
    await go.selectOption('living');
    await button('Room controls').tap();
  }
  await expect(button('Open east slider')).toBeVisible();
  await go.selectOption('balcony');
  await expect(page.locator('.walk-location')).toContainText('Balcony');
  await hit();
  await expect(button('Close east slider')).toBeVisible();
  await expect(button('Open west slider')).toBeVisible();
  await idle();
  if (!touch) {
    // The doorway reports 'ldk' while the player is still on the sill.
    // Keep moving until the actual position has cleared the opening.
    await page.keyboard.down('w');
    try {
      await expect.poll(async()=>(await pose()).y).toBeGreaterThan(200);
    } finally {
      await page.keyboard.up('w');
    }
    await idle();
    const inside=await pose();
    expect(inside.room).toBe('ldk');
    expect(inside.y).toBeGreaterThan(200);
  }
  await button('Close west curtains').click();
  await expect(button('Open west curtains')).toBeVisible();
  await go.selectOption('master');
  await expect(page.locator('.walk-location')).toContainText('West bedroom');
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
