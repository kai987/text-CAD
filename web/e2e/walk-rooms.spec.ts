import { expect, test } from '@playwright/test';

test('operate glazing and shades, then retain independent room lighting across visits',async ({page},info)=>{
  test.setTimeout(210_000);
  const touch=info.project.name==='mobile';
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if (message.type()==='error') errors.push(message.text());});
  await page.addInitScript(()=>localStorage.setItem('text-cad.locale','en'));
  await page.goto('?model=house&view=3d&walk=bed3&environment=night&indoorLights=on');
  const canvas=page.locator('.scene-host canvas');
  const power=page.getByRole('switch',{name:'Room light',exact:true});
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  const idle=()=>expect(canvas).toHaveAttribute('data-render-state','idle');
  const go=page.locator('.walk-jump select');
  async function clickScene(u:number,v:number) {
    await idle();
    const box=(await canvas.boundingBox())!;
    const x=box.x+box.width*u,y=box.y+box.height*v;
    if (touch) await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
  }
  await expect(canvas).toHaveAttribute('data-projection','first-person');
  await expect(power).toBeChecked();
  if (touch) await button('Room controls').tap();
  await expect(button('Open east window')).toBeVisible();
  // The near pane is visible beyond the desk. A second click through the
  // opening closes it even though the pane is now behind the fixed leaf.
  await clickScene(.515,.38);
  await expect(button('Close east window')).toBeVisible();
  await expect(button('Open north window')).toBeVisible();
  await clickScene(.515,.38);
  await expect(button('Open east window')).toBeVisible();
  if (touch) await button('Close blinds').tap();
  else await page.keyboard.press('c');
  await expect(button('Open blinds')).toBeVisible();
  if (touch) await power.tap();
  else await page.keyboard.press('l');
  await expect(power).not.toBeChecked();
  await expect(canvas).not.toHaveAttribute('data-active-indoor-light-ids',/indoor_F2_bed3/);
  await expect(canvas).toHaveAttribute('data-active-indoor-lights','16');

  await go.selectOption('bed2');
  await expect(power).toBeChecked();
  await button('Close curtains').click();
  await expect(button('Open curtains')).toBeVisible();
  await clickScene(.565,.4);
  await expect(button('Close curtains')).toBeVisible();
  await go.selectOption('bed3');
  await expect(power).not.toBeChecked();
  await expect(button('Open blinds')).toBeVisible();
  await page.getByRole('switch',{name:'Indoor lights',exact:true}).click();
  await expect(canvas).toHaveAttribute('data-active-indoor-lights','0');
  await power.click();
  await expect(canvas).toHaveAttribute('data-active-indoor-light-ids','["indoor_F2_bed3"]');
  await page.getByRole('switch',{name:'Indoor lights',exact:true}).click();
  await expect(canvas).toHaveAttribute('data-active-indoor-lights','17');
  await button('Exit walk').click();
  await expect(canvas).toHaveAttribute('data-projection','orthographic');
  await expect(page.locator('.walk-room,[role="alert"],vite-error-overlay,.canvas-message')).toHaveCount(0);
  expect(errors).toEqual([]);
});
