// Journeys across several components, in a real browser: the translation task, the diagram workspace and stacked docks (#390).
// Run by interact.mjs, whose helpers they take, so every check prints and counts as the others do.
export default async function taskJourneys({ check, engine, hash, open, skip }) {
  // --- Translation: the same rules on another task -----------------------------------------------
  {
    const page = await open(hash({ page: 'screen-translation' }));
    const approve = page.getByRole('button', { name: 'Approve' });
    check('translation: Approve waits for the open segments', (await approve.getAttribute('aria-disabled')) === 'true');
    await page.getByRole('textbox', { name: 'Target 3' }).fill('The ego vehicle target speed is 50 km/h.');
    await page.getByRole('button', { name: 'Mark reviewed' }).click();
    check('translation: Approve becomes available when none are open', (await approve.getAttribute('aria-disabled')) === null);
    await page.getByRole('textbox', { name: 'Target 4' }).focus();
    const terms = await page.locator('.scr-tl-glossary').textContent();
    check('translation: the glossary follows the segment in focus', terms.includes('waiting to turn right') && !terms.includes('pedestrian'), terms.slice(0, 60));
    await page.context().close();
  }
  {
    // To the next segment that is empty or flagged, from the keyboard (#385).
    const page = await open(hash({ page: 'screen-translation', fixture: 'stress' }), { viewport: { width: 900, height: 420 } });
    const next = page.getByRole('button', { name: 'Next open segment' });
    const target = (n) => page.getByRole('textbox', { name: `Target ${n}`, exact: true });
    const press = async () => { await next.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(100); };
    const at = () => page.evaluate(() => {
      const el = document.activeElement;
      const [box, pane] = [el, document.querySelector('.scr-tl-doc')].map((e) => e.getBoundingClientRect());
      return { row: el.closest('tr')?.cells[0].textContent, caret: el.selectionStart, value: el.value, shown: box.top >= pane.top - 1 && box.bottom <= Math.min(pane.bottom, innerHeight) + 1 };
    });
    await target(2).focus();
    await target(2).evaluate((el) => el.setSelectionRange(5, 5));
    const steps = [];
    for (let i = 0; i < 3; i += 1) { await press(); steps.push(await at()); }
    check('translation: Next open segment goes to an empty one, a flagged one, and round to the first', steps.map((s) => s.row).join() === '3,5,2', JSON.stringify(steps.map((s) => s.row)));
    check('translation: Next open segment brings each wholly into view', steps.every((s) => s.shown), JSON.stringify(steps.map((s) => s.shown)));
    check('translation: Next open segment changes no text and nothing to save, and a target keeps its caret', steps[2].caret === 5 && steps[0].value === '' && (await page.getByRole('button', { name: 'Save' }).getAttribute('aria-disabled')) === 'true', JSON.stringify(steps[2]));

    await target(3).fill('Edited');
    await press();
    check('translation: an edited segment is passed over, and its text is kept', (await at()).row === '5' && (await target(3).inputValue()) === 'Edited', JSON.stringify(await at()));
    await target(5).locator('xpath=ancestor::tr').getByRole('button', { name: 'Mark reviewed' }).click();
    await press();
    await press();
    check('translation: when one is left it is found from itself', (await at()).row === '2', JSON.stringify(await at()));
    await target(2).locator('xpath=ancestor::tr').getByRole('button', { name: 'Mark reviewed' }).click();
    check('translation: the last one settled keeps the focus in its text', (await at()).row === '2', JSON.stringify(await at()));
    await press();
    check('translation: with none open it stays, keeps the focus, and says why', (await next.getAttribute('aria-disabled')) === 'true' && (await next.evaluate((el) => el === document.activeElement))
      && (await page.getByRole('button', { name: 'Approve' }).getAttribute('aria-disabled')) === null, await next.getAttribute('aria-describedby'));
    await page.getByRole('tab', { name: 'Files' }).click();
    await page.getByRole('option', { name: /safety_case/ }).click();
    check('translation: with no file open it is unavailable too', (await next.getAttribute('aria-disabled')) === 'true');
    await page.context().close();
  }

  // --- Diagram canvas: one Tab stop, tree keys, scroll pans, Ctrl zooms, it follows the theme ----------
  {
    const page = await open(hash({ page: 'components' }));
    const diagram = page.getByRole('tree', { name: 'Assurance diagram' });
    await diagram.scrollIntoViewIfNeeded();
    const world = page.locator('.wb-diagram-main .wb-diagram-world');
    const view = async () => {
      const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(await world.getAttribute('style'));
      return { x: Number(m[1]), y: Number(m[2]), zoom: Number(m[3]) };
    };
    const stops = await diagram.evaluate((el) => [el, ...el.querySelectorAll('*')].filter((n) => n.tabIndex >= 0).length);
    check('diagram: one Tab stop for the whole canvas', stops === 1, `${stops}`);

    await diagram.focus();
    const named = async () => diagram.evaluate((el) => document.getElementById(el.getAttribute('aria-activedescendant'))?.getAttribute('aria-label'));
    const first = await named();
    await page.keyboard.press('ArrowDown');
    const second = await named();
    await page.keyboard.press('ArrowLeft');
    const back = await named();
    check('diagram: ↓ moves to the next node, ← to its parent, and each is named by its text first', first?.startsWith('The braking system') && second?.startsWith('Urban roads') && back === first, `${first} → ${second} → ${back}`);
    await page.keyboard.press('End');
    const selected = await diagram.evaluate((el) => document.getElementById(el.getAttribute('aria-activedescendant'))?.getAttribute('aria-selected'));
    check('diagram: selection follows the keyboard, and a status is spoken', selected === 'true' && (await named())?.endsWith('No evidence linked'), await named());

    const rect = await diagram.boundingBox();
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    const before = await view();
    await page.mouse.wheel(40, 60);
    await page.waitForTimeout(50);
    const panned = await view();
    check('diagram: scroll pans on both axes, and does not zoom', panned.x === before.x - 40 && panned.y === before.y - 60 && panned.zoom === before.zoom, JSON.stringify(panned));

    // Pointer events land on whole pixels, so measure from where the pointer really is.
    const px = Math.round(rect.x + rect.width * 0.3) - rect.x;
    const py = Math.round(rect.y + rect.height * 0.4) - rect.y;
    await page.mouse.move(rect.x + px, rect.y + py);
    const at = await view();
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -40);
    await page.keyboard.up('Control');
    await page.waitForTimeout(50);
    const zoomed = await view();
    const under = (v) => [(px - v.x) / v.zoom, (py - v.y) / v.zoom];
    const drift = Math.hypot(under(zoomed)[0] - under(at)[0], under(zoomed)[1] - under(at)[1]);
    check('diagram: Ctrl with the wheel zooms, and the point under the pointer stays', zoomed.zoom > at.zoom && drift < 0.01, `${at.zoom.toFixed(2)} → ${zoomed.zoom.toFixed(2)}, drift ${drift.toFixed(3)}`);

    await diagram.focus();
    await page.keyboard.press('Shift+Digit1');
    await page.waitForTimeout(50);
    const fitted = await page.evaluate(() => {
      const host = document.querySelector('.wb-diagram-main').getBoundingClientRect();
      return [...document.querySelectorAll('.wb-diagram-main [role=treeitem]')].every((item) => {
        const r = item.getBoundingClientRect();
        return r.left >= host.left && r.right <= host.right && r.top >= host.top && r.bottom <= host.bottom;
      });
    });
    check('diagram: Shift+1 fits every node in the view', fitted);
    await page.keyboard.press('Shift+Digit0');
    await page.waitForTimeout(50);
    check('diagram: Shift+0 returns to 100%', (await view()).zoom === 1);

    // The ground is drawn from surface.canvas, so a theme change must reach the pixels.
    const ground = () => page.evaluate(() => {
      const canvas = document.querySelector('.wb-diagram-main canvas');
      const [r, g, b] = canvas.getContext('2d').getImageData(2, 2, 1, 1).data;
      return `${r},${g},${b}`;
    });
    const dark = await ground();
    await page.evaluate(() => { location.hash = location.hash.replace('theme=dark', 'theme=light'); });
    // The ground once it is drawn again, opaque and no longer the dark one. Read in the same step as the wait: a
    // second read could meet a canvas that is blank again, and a slow machine needs more than 3 s (#63, #390).
    const light = await page.waitForFunction((before) => {
      const data = document.querySelector('.wb-diagram-main canvas')?.getContext('2d').getImageData(2, 2, 1, 1).data;
      const now = data?.[3] === 255 && `${data[0]},${data[1]},${data[2]}`;
      return now && now !== before ? now : null;
    }, dark, { timeout: 15000 }).then((found) => found.jsonValue(), ground);
    check('diagram: a theme change redraws the canvas in the new theme', dark === '21,24,25' && light === '243,243,236', `${dark} → ${light}`);

    // A redraw after the pixel ratio changes uses the new ratio, not the one read at the last theme
    // change. Chrome's emulation fires no resolution media query, so the event that starts a redraw
    // when a window moves to another screen is not reached here: a scroll starts this one.
    const ratioCheck = 'diagram: a redraw after a pixel ratio change sizes the backing store for it';
    if (engine === 'chromium') {
      const cdp = await page.context().newCDPSession(page);
      const width = () => page.evaluate(() => document.querySelector('.wb-diagram-main canvas').width);
      const one = await width();
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 2, mobile: false });
      const host = await page.locator('.wb-diagram-main').boundingBox();
      await page.mouse.move(host.x + host.width / 2, host.y + host.height / 2);
      await page.mouse.wheel(0, 10);
      await page.waitForFunction((before) => document.querySelector('.wb-diagram-main canvas').width !== before, one, { timeout: 3000 }).catch(() => {});
      const two = await width();
      check(ratioCheck, two === one * 2, `${one} → ${two}`);
    } else skip(ratioCheck, 'changes an open page\'s pixel ratio through CDP; Firefox and WebKit set it only when a page is made');
    await page.context().close();
  }

  // --- Stacked dock: the seam, hiding a view to a rail, and the View menu on the same layout ----------
  {
    const page = await open(hash({ page: 'compositions' }));
    const frame = page.locator('.wb-diagram-workspace');
    await frame.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const rem = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    const parts = () => frame.evaluate((el) => Object.fromEntries([...el.querySelectorAll('.datum-workspace-stack > *')]
      .map((node) => [`${node.dataset.view}:${node.classList.contains('datum-rail') ? 'rail' : node.classList.contains('datum-splitter') ? 'seam' : 'view'}`, node.getBoundingClientRect().toJSON()])));
    let b = await parts();
    const cases = b['cases:view'];
    const outline = b['outline:view'];
    check('stacked dock: two blocks, one above the other, 8px apart, in equal shares',
      Math.abs(outline.top - cases.bottom - 8) < 0.6 && Math.abs(cases.left - outline.left) < 0.6 && Math.abs(cases.height - outline.height) < 1.5, `${cases.height} ${outline.height}`);
    const seam = frame.locator('.datum-workspace-stack > .datum-splitter');
    const grip = b['cases:seam'];
    check('stacked dock: the hit area of the seam is centred on the gap', Math.abs(grip.y + grip.height / 2 - (cases.bottom + 4)) < 0.6, `${grip.y} ${grip.height}`);
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await page.mouse.down();
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2 + 48, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    b = await parts();
    check('stacked dock: dragging the seam resizes the view before it, and the other takes the rest',
      Math.abs(b['cases:view'].height - cases.height - 48) < 2 && Math.abs(b['outline:view'].height - outline.height + 48) < 2, `${b['cases:view'].height} ${b['outline:view'].height}`);
    await seam.focus();
    await page.keyboard.press('End');
    await page.waitForTimeout(150);
    b = await parts();
    const atEnd = b['outline:view'].height / rem;
    await page.keyboard.press('Home');
    await page.waitForTimeout(150);
    b = await parts();
    check('stacked dock: End leaves the other view its minimum, and Home goes to this one\'s',
      Math.abs(atEnd - 8) < 0.6 && Math.abs(b['cases:view'].height / rem - Number(await seam.getAttribute('aria-valuemin'))) < 0.6, `${atEnd} ${b['cases:view'].height / rem}`);
    await seam.dblclick();
    await page.waitForTimeout(150);
    b = await parts();
    check('stacked dock: double-click returns to equal shares', Math.abs(b['cases:view'].height - b['outline:view'].height) < 1.5);

    await frame.locator('[data-workspace-hide-view="outline"]').click();
    await page.waitForTimeout(200);
    b = await parts();
    check('stacked dock: a hidden view leaves a rail in its place, the other takes the room, and focus moves to the rail',
      !!b['outline:rail'] && Math.abs(b['outline:rail'].top - b['cases:view'].bottom - 8) < 0.6 && b['cases:view'].height > cases.height + outline.height - 60
      && (await page.evaluate(() => document.activeElement.dataset.workspaceShowView)) === 'outline');
    await frame.locator('.datum-menubar-item').nth(2).click();
    await page.waitForTimeout(200);
    const panels = await page.locator('.datum-popover [role=menuitemcheckbox]').evaluateAll((items) => items.map((item) => item.getAttribute('aria-checked')).join(' '));
    await page.locator('.datum-popover [role=menuitemcheckbox]').nth(1).click();
    await page.waitForTimeout(200);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    b = await parts();
    check('stacked dock: the View menu shows the same layout, and checking a panel shows the view again', panels === 'true false true true false false' && !!b['outline:view'], panels);
    await frame.locator('[data-workspace-hide-view="cases"]').click();
    await page.waitForTimeout(150);
    await frame.locator('[data-workspace-hide-view="outline"]').click();
    await page.waitForTimeout(200);
    const rail = frame.locator('.datum-workspace > .datum-rail[data-dock="start"] .datum-button');
    const names = await rail.allTextContents();
    await rail.nth(1).click();
    await page.waitForTimeout(200);
    b = await parts();
    check('stacked dock: hiding the last view closes the dock to a rail with a button per view, which opens on the one chosen',
      names.length === 2 && !!b['outline:view'] && !!b['cases:rail'], `${names.join(' | ')} → ${Object.keys(b).join(' ')}`);
    await page.context().close();

    // Touch: the seam's hit area reaches into both blocks, and both keep it clear of their controls.
    const touch = await open(hash({ page: 'compositions', density: 'touch' }));
    const clear = await touch.locator('.wb-diagram-workspace').evaluate((el) => {
      const seam = el.querySelector('.datum-workspace-stack > .datum-splitter').getBoundingClientRect();
      const controls = [...el.querySelectorAll('.datum-workspace-stack :is(.datum-button, .datum-list-item)')].map((node) => node.getBoundingClientRect());
      return { height: seam.height, overlaps: controls.filter((box) => box.bottom > seam.top + 0.5 && box.top < seam.bottom - 0.5).length };
    });
    check('stacked dock: at touch the seam is a 24px target that covers no control', clear.height === 24 && clear.overlaps === 0, JSON.stringify(clear));

    // Narrower than the wide tier, the stacked views are tabs.
    const medium = await open(hash({ page: 'compositions' }), { viewport: { width: 1024, height: 900 } });
    const tabs = await medium.locator('.wb-diagram-workspace').evaluate((el) => ({
      tier: el.querySelector('.datum-workspace').dataset.tier, stacks: el.querySelectorAll('.datum-workspace-stack').length, tabs: [...el.querySelectorAll('[role=tab]')].map((tab) => tab.textContent),
    }));
    check('stacked dock: below the wide tier its views are tabs', tabs.tier !== 'wide' && tabs.stacks === 0 && tabs.tabs.includes('Cases') && tabs.tabs.includes('Outline'), JSON.stringify(tabs));
    await touch.context().close();
    await medium.context().close();
  }

  // --- A View menu asks the workspace: right at the wide tier and below it ---------------------------
  {
    const marks = (page) => page.locator('.datum-popover [role=menuitemcheckbox]').evaluateAll((items) => items.map((item) => `${item.textContent.trim()}:${item.getAttribute('aria-checked')}`).join(' '));
    const openView = async (page) => {
      await page.locator('.wb-diagram-workspace .datum-menubar-item').nth(2).click();
      await page.waitForTimeout(200);
    };
    const medium = await open(hash({ page: 'compositions' }), { viewport: { width: 1024, height: 900 } });
    const frame = medium.locator('.wb-diagram-workspace');
    await frame.scrollIntoViewIfNeeded();
    await medium.waitForTimeout(300);
    await openView(medium);
    const first = await marks(medium);
    await medium.locator('.datum-popover [role=menuitemcheckbox]').nth(1).click();
    await medium.waitForTimeout(250);
    const selected = await frame.locator('[role=tab][aria-selected=true]').first().textContent();
    const second = await marks(medium);
    check('view menu: below the wide tier it marks the tab that shows, and checking a panel selects its tab',
      first === 'Cases:false Outline:false Details:true Problems:true Review:false Evidence:false' && selected === 'Outline' && second === 'Cases:false Outline:true Details:false Problems:true Review:false Evidence:false', `${first} → ${second}, tab ${selected}`);
    await medium.locator('.datum-popover [role=menuitemcheckbox]').nth(0).click();
    await medium.waitForTimeout(250);
    const third = await marks(medium);
    await medium.locator('.datum-popover [role=menuitemcheckbox]').nth(0).click();
    await medium.waitForTimeout(250);
    const closed = await frame.locator('.datum-workspace').getAttribute('data-end');
    check('view menu: unchecking the tab that shows closes the dock it is in, and every panel in it is unmarked',
      third === 'Cases:true Outline:false Details:false Problems:true Review:false Evidence:false' && closed === 'closed' && (await marks(medium)) === 'Cases:false Outline:false Details:false Problems:true Review:false Evidence:false', `${third} → ${await marks(medium)}, ${closed}`);
    await medium.context().close();
  }
}
