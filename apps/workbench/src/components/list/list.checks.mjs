// The List's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
// List with an action (#128, decisions/0047): the arrows move only, Enter, Space or a click opens, a held
// key opens once, the Tab stop is kept across a lost window focus, and focus is never drawn as a selection.
export default async function listChecks({ open, hash, check }) {
  {
    const page = await open(hash({ page: 'components' }));
    const list = page.locator('[data-list-action-demo]').getByRole('listbox', { name: 'Recent files' });
    const note = page.locator('[data-list-opened]');
    const opens = async () => Number(await note.getAttribute('data-list-opened'));
    const focused = () => page.evaluate(() => document.activeElement?.querySelector('.datum-list-item-label')?.textContent ?? document.activeElement?.tagName);
    const selected = () => list.evaluate((el) => el.querySelectorAll('[aria-selected="true"]').length);

    await list.getByRole('option', { name: /Braking system/ }).focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    check('action list: the arrows move the focus, select nothing and open nothing',
      (await focused()) === 'Perception' && (await selected()) === 0 && (await opens()) === 0, `${await focused()} ${await selected()} ${await opens()}`);

    // No selection surface or edge on the focused item: only the ring.
    const look = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement);
      return { outline: style.outlineStyle, edge: style.boxShadow };
    });
    check('action list: the focused item shows the ring and no selection edge', look.outline === 'solid' && look.edge === 'none', JSON.stringify(look));

    await page.keyboard.press('Enter');
    check('action list: Enter opens the focused item', (await opens()) === 1 && (await note.textContent()).startsWith('Opened Perception'), await note.textContent());
    // Held: the second keydown is a repeat.
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    check('action list: a held Enter opens once', (await opens()) === 2, String(await opens()));
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press(' ');
    check('action list: Space opens the focused item', (await opens()) === 3 && (await note.textContent()).startsWith('Opened Steering assistance'), await note.textContent());
    await page.keyboard.press('Shift+Enter');
    check('action list: Shift+Enter does not open', (await opens()) === 3, String(await opens()));

    // The window loses the focus and gets it back: the Tab stop is where it was.
    await page.evaluate(() => { document.activeElement.blur(); window.dispatchEvent(new Event('blur')); });
    const stop = await list.evaluate((el) => el.querySelector('[tabindex="0"] .datum-list-item-label')?.textContent);
    await page.locator('[data-list-action-demo]').evaluate((box) => {
      const before = document.createElement('button');
      before.textContent = 'Before';
      before.dataset.listBefore = '';
      box.prepend(before);
      before.focus();
    });
    await page.keyboard.press('Tab');
    check('action list: after the window loses the focus, Tab returns to the item last focused, still not selected',
      stop === 'Steering assistance' && (await focused()) === 'Steering assistance' && (await selected()) === 0, `${stop} ${await focused()}`);

    await list.getByRole('option', { name: /Braking system/ }).click();
    check('action list: a click opens the item', (await opens()) === 4 && (await note.textContent()).startsWith('Opened Braking system'), await note.textContent());
    await list.getByRole('option', { name: /Archived case/ }).click({ force: true });
    check('action list: a click on an unavailable item opens nothing and leaves the focus where it was',
      (await opens()) === 4 && (await focused()) === 'Braking system', `${await opens()} ${await focused()}`);
    await list.getByRole('option', { name: /Perception/ }).dblclick();
    check('action list: a double click opens once', (await opens()) === 5, String(await opens()));
    // Space shows the press while it is down, and opens as it comes up. The pointer goes away first, so
    // the surface is the press's, not the hover's.
    await page.mouse.move(0, 0);
    await page.keyboard.down(' ');
    const down = await page.evaluate(() => ({ pressed: document.activeElement.hasAttribute('data-pressed'), background: getComputedStyle(document.activeElement).backgroundColor }));
    const before = await opens();
    await page.keyboard.up(' ');
    check('action list: Space shows the pressed surface while down and opens on its release',
      down.pressed && down.background !== 'rgba(0, 0, 0, 0)' && before === 5 && (await opens()) === 6, `${JSON.stringify(down)} ${before} ${await opens()}`);
    await page.context().close();
  }
  {
    // In forced colours an action list draws one outline, the focus's: the item the Tab stop is kept on draws none.
    const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const list = page.locator('[data-list-action-demo]').getByRole('listbox', { name: 'Recent files' });
    await list.getByRole('option', { name: /Braking system/ }).focus();
    await page.keyboard.press('ArrowDown');
    const focusedOutline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    await page.keyboard.press('Tab');
    const kept = await list.evaluate((el) => getComputedStyle(el.querySelector('[tabindex="0"]')).outlineStyle);
    check('action list: in forced colours the focused item has the ring, and the item kept as the Tab stop has none',
      focusedOutline === 'solid' && kept === 'none', `${focusedOutline} ${kept}`);
    await page.context().close();
  }
}
