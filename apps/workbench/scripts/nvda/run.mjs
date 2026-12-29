// node apps/workbench/scripts/nvda/run.mjs --nvda <nvda.exe> [--url http://127.0.0.1:5180] [--only button]
// Prints what NVDA says at each step of the listening scripts it knows. A person or a reviewer judges it.
import { start, tabTo } from './nvda.mjs';

const args = Object.fromEntries(process.argv.slice(2).flatMap((each, i, all) => (each.startsWith('--') ? [[each.slice(2), all[i + 1]]] : [])));
const url = args.url ?? 'http://127.0.0.1:5180';

const SCRIPTS = {
  async button(on) {
    const id = 'button';
    await on.to('1', id, 'Apply'); await on.to('1', id, 'Run'); await on.to('1', id, 'Delete road');
    await on.to('2', id, 'Snap'); await on.to('3', id, 'Recenter');
    await on.to('4', id, 'Arrange'); await on.to('4', id, 'More actions');
    await on.to('5', id, 'Arrange', { role: 'button[aria-disabled=true]' }); await on.press('5', 'space');
    await on.to('6', id, 'Publish'); await on.to('7', id, 'Open popover');
    await on.to('8', id, 'Download'); await on.to('8', id, 'Recenter the view');
    await on.to('9', id, 'Create in 2 s'); await on.press('9', 'space', 3000); await on.to('9', id, 'Create in 20 ms'); await on.press('9', 'space');
    await on.to('10', id, 'Run on device'); await on.press('10', 'enter'); await on.press('10', 'enter'); await on.press('10', 'escape');
    await on.to('11', id, 'Wireframe'); await on.press('11', 'space'); await on.press('11', 'space');
    await on.heading('12', id); for (let i = 0; i < 6; i += 1) await on.press('12', 'b', 400);
  },
  async 'unavailable-with-a-reason'(on) {
    const id = 'unavailable-with-a-reason';
    await on.to('1', id, 'Snap to grid'); await on.press('2', 'space'); await on.press('2', 'space'); await on.press('3', 'escape');
    await on.to('4', id, 'All layers'); await on.press('4', 'space');
    await on.to('5', id, 'Run on device'); await on.press('5', 'enter'); await on.press('5', 'enter');
    await on.to('6', id, 'Undo'); await on.to('7', id, 'Edit something'); await on.press('7', 'enter'); await on.press('7', 'shift+tab');
    await on.press('8', 'enter');
    await on.to('9', id, 'Review R2'); await on.press('9', 'space');
    await on.to('10', id, 'Snap to grid'); for (let i = 0; i < 12; i += 1) await on.press('10', 'down', 400);
    await on.heading('11', id); for (let i = 0; i < 14; i += 1) await on.press('11', 'b', 400);
  },
  async tree(on) {
    const id = 'tree';
    await on.to('1', id, 'Change lane'); await on.press('2', 'down'); await on.press('2', 'up');
    await on.press('3', 'left'); await on.press('3', 'left'); await on.press('3', 'right'); await on.press('3', 'right');
    await on.press('4', 'home'); await on.press('4', 'end'); await on.press('4', 's');
    await on.to('5', id, 'Unintended braking'); await on.press('5', 'up'); await on.press('5', 'down');
    await on.press('6', 'alt+up'); await on.press('9 on the part', 'shift+f10'); await on.press('9', 'down'); await on.press('9', 'escape'); await on.press('7', 'alt+down');
    await on.press('8', 'home'); await on.press('8', 'alt+up');
    await on.press('9 on a row', 'shift+f10'); await on.press('9', 'down'); await on.press('9', 'escape');
    await on.to('10 with a row', id, 'Select Line'); await on.to('10', id, 'afe', { role: '[role=treeitem][tabindex="0"]' }); await on.press('10', 'end'); await on.press('10', 'alt+up'); await on.to('10 with the part', id, 'Select Line');
    await on.open('page=components&locale=en&example=tree&fixture=stress');
    await on.to('11', id, '', { role: '[role=treeitem]' }); await on.press('11', 'end', 1500); await on.press('11', 'home', 1500);
  },
  async table(on) {
    const row = { role: '[role=row]' };
    await on.to('1', 'table', 'E3', row); await on.press('2', 'down'); await on.press('2', 'up'); await on.press('2', 'end'); await on.press('2', 'down');
    await on.press('3', 'home'); await on.press('3', 'up'); await on.press('3', 'right'); await on.press('3', 'left');
    await on.press('3 focus mode again', 'insert+space'); await on.press('3', 'right'); await on.press('3', 'left');
    await on.press('4', 'enter', 1200); await on.press('4', 'enter', 1200); await on.press('4', 'down');
    await on.to('5', 'table', 'E3', row); await on.press('5', 'down'); await on.press('5', 'enter', 1200); await on.text('5', 'table', /[^\n]*(action|shown|diagram)[^\n]*/i);
    await on.to('6', 'table-links', 'E1', row); await on.press('6', 'f2'); await on.press('6', 'right'); await on.press('6', 'left'); await on.press('6 focus mode again', 'insert+space'); await on.press('6', 'right'); await on.press('6', 'right'); await on.press('6', 'left'); await on.press('6', 'escape'); await on.press('6', 'escape');
    await on.to('7', 'table-help', '', row); await on.press('7', 'f2'); await on.press('7', 'enter'); await on.press('7', 'escape'); await on.press('7', 'escape');
    await on.to('8', 'table-unavailable', 'E1', row); await on.press('8', 'down'); await on.press('8', 'enter'); await on.press('8', 'enter'); await on.text('8', 'table-unavailable', /Cited [^.]*/);
    await on.to('9', 'table-list', 'G1', row); await on.press('9', 'f2'); await on.press('10', 'right'); await on.press('10 focus mode again', 'insert+space'); await on.press('10', 'right'); await on.press('10', 'right'); await on.press('10', 'escape');
    await on.to('10 several marks', 'table-list', 'G1', { ...row, nth: 2 }); await on.press('10', 'f2'); await on.press('10', 'insert+space'); for (let i = 0; i < 4; i += 1) await on.press('10', 'right');
    await on.to('11', 'table-list', 'G1', { ...row, nth: 3 }); await on.press('11', 'f2'); await on.press('11', 'insert+space'); await on.press('11', 'right'); await on.press('11', 'right');
    await on.to('13', 'table-list', 'G1', row); await on.press('13', 'insert+space'); for (let i = 0; i < 16; i += 1) await on.press('13', 'down', 400);
    await on.open('page=components&locale=en&example=table&fixture=stress');
    await on.to('12', 'table', 'E', row); await on.press('12', 'end', 1500); await on.press('12', 'home', 1500);
  },
  async field(on) {
    const bad = { role: '[aria-invalid=true]' };
    await on.to('1', 'field', 'Name'); await on.to('2', 'field', 'Name', bad); await on.to('3', 'field', 'Name', { role: 'input[aria-describedby]:not([aria-invalid=true])' });
    await on.heading('4', 'field'); for (let i = 0; i < 60; i += 1) if (/zh-Hant/.test((await on.press('4', 'down', 250)).join())) break;
    await on.to('5', 'field', 'Language tag', { nth: 3 }); await on.press('5', 'end'); await on.press('5', 'space', 1200); await on.press('5', 'a', 1200); await on.press('5', 'backspace', 1200); await on.press('5', 'backspace', 1200);
    await on.to('6', 'multi-line-field', 'Description', { role: 'textarea' }); await on.press('6', 'enter'); await on.to('6 hint', 'multi-line-field', 'Description', { role: 'textarea[aria-describedby]:not([aria-invalid=true])' }); await on.to('6 invalid', 'multi-line-field', 'Description', bad);
    await on.to('7', 'field-in-a-language', 'English', { role: 'textarea' }); await on.to('8', 'field-in-a-language', 'Japanese', { role: 'textarea' });
    await on.to('9', 'field-in-a-language', 'English', { role: 'input' }); await on.to('9', 'field-in-a-language', 'no language', { role: 'textarea' });
    await on.to('10', 'field-action', 'Actions for Description EN'); await on.press('10', 'tab'); await on.press('10', 'shift+tab'); await on.press('10', 'enter'); await on.press('10', 'escape');
    await on.to('11', 'field-action', 'Stop citing'); await on.to('11', 'field-action', 'Stop citing', { role: 'button[aria-disabled=true]' }); await on.press('11', 'enter');
    await on.to('12', 'field-action', 'Add a description'); await on.press('12', 'enter', 1200); await on.press('13', 'escape', 1200); await on.press('13', 'escape', 1200); await on.to('13 full', 'field-action', 'Add a description', { role: 'button[aria-disabled=true]' }); await on.press('13', 'enter');
    await on.to('14', 'field-with-suggestions', 'Approval status', { nth: 9, role: '[role=combobox]' }); await on.press('14', 'down'); await on.press('14', 'down');
    await on.press('15', 'enter'); await on.press('15', 'a'); await on.press('15', 'b');
  },
};

const wanted = (args.only ?? Object.keys(SCRIPTS).join(',')).split(',');
let failed = false;
for (const name of wanted) {
  console.log(`== ${name}`);
  let reader;
  try {
    reader = await start({ nvda: args.nvda, url: `${url}/#page=components&locale=en&example=${name}` });
    const print = async (step, did, words) => console.log(`${step}. ${did}: ${JSON.stringify(words)} | ${await reader.focused()}`);
    console.log(`front: ${await reader.front()}`);
    await print('0', 'arrival', await reader.heard());
    await SCRIPTS[name]({
      to: async (step, id, text, how) => print(step, `Tab to ${text}`, await tabTo(reader, id, text, how)),
      /** The example's heading, to read on from there in browse mode. */
      heading: async (step, id) => {
        await reader.page.goto('about:blank'); await reader.page.goto(`${url}/#page=components&locale=en&example=${id}`);
        await reader.heard(1500);
        await print(step, 'at the heading', []);
      },
      open: async (hash) => {
        await reader.page.goto('about:blank'); await reader.page.goto(`${url}/#${hash}`);
        await print('', `open ${hash}`, (await reader.heard(1500)).slice(0, 3));
      },
      text: async (step, id, pattern) => {
        const text = await reader.page.locator(`[data-example-id="${id}"]`).innerText();
        console.log(`${step}. on the page: ${text.match(pattern)?.[0] ?? `nothing like ${pattern}`}`);
      },
      press: async (step, keys, quiet) => {
        await reader.press(keys);
        const words = await reader.heard(quiet);
        await print(step, keys, words);
        return words;
      },
    });
  } catch (error) {
    failed = true;
    console.log(`stopped: ${error.message}`);
    if (reader) console.log(reader.log().slice(-4000));
  } finally {
    await reader?.stop();
  }
}
process.exit(failed ? 1 : 0);
