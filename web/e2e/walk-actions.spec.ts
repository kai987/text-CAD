import { expect, test } from '@playwright/test';
import type { WalkFrame } from '../src/walk-controller';

test('operate doors and make a round trip through the attic hatch without jumping',async ({page},info)=>{
  test.setTimeout(180_000);
  const touch=info.project.name==='mobile';
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if (message.type()==='error') errors.push(message.text());});
  await page.addInitScript(()=>localStorage.setItem('text-cad.locale','en'));
  await page.goto('?model=house&view=3d&walk=hall&environment=day&indoorLights=on');
  const canvas=page.locator('.scene-host canvas');
  await expect(canvas).toHaveAttribute('data-projection','first-person');
  const frame=async():Promise<WalkFrame>=>JSON.parse((await canvas.getAttribute('data-walk-pose'))!);
  const idle=async()=>expect(canvas).toHaveAttribute('data-render-state','idle');
  async function aim(vertical=.5) {
    await idle();
    const box=(await canvas.boundingBox())!;
    const x=box.x+box.width/2, y=box.y+box.height*vertical;
    if (touch) await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
  }
  async function use(name:string,key='f') {
    const button=page.getByRole('button',{name,exact:true});
    await expect(button).toBeVisible();
    if (touch) await button.tap();
    else await page.keyboard.press(key);
  }

  await expect(page.getByRole('button',{name:'Lower ladder'})).toBeVisible();
  await aim(); // closed ceiling hatch
  await use('Climb up');
  await expect(page.getByRole('button',{name:'Climb down'})).toBeVisible();
  expect(await frame()).toMatchObject({room:'attic',level:3,height:5618,mouseLook:'drag'});
  await expect(page).toHaveURL(/walk=hall/);
  await use('Climb down');
  await expect(page.getByRole('button',{name:'Climb up'})).toBeVisible();
  expect(await frame()).toMatchObject({room:'hall',level:2,height:2800,ladder:'deployed'});
  await aim(); // back at the foot of the ladder
  await expect.poll(async()=>(await frame()).ladder).toBe('stowed');
  await use('Lower ladder');
  await use('Retract ladder','r');
  await expect.poll(async()=>(await frame()).ladder).toBe('stowed');

  await page.locator('.walk-jump select').selectOption('entry');
  await expect.poll(async()=>(await frame()).room).toBe('outside');
  await aim();
  await expect(canvas).toHaveAttribute('data-open-doors',/D01/);
  await aim();
  await expect(canvas).toHaveAttribute('data-open-doors','');
  await idle();
  expect((await frame()).mouseLook).toBe('drag');
  if (!touch) {
    await page.keyboard.down('w');
    await expect.poll(async()=>(await frame()).y).toBeGreaterThan(-500);
    await idle();
    await page.keyboard.up('w');
    expect((await frame()).room).toBe('outside');
    await use('Open door');
    await expect(canvas).toHaveAttribute('data-open-doors',/D01/);
  }
  await expect(page.locator('[role="alert"],vite-error-overlay,.canvas-message')).toHaveCount(0);
  expect(errors).toEqual([]);
});
