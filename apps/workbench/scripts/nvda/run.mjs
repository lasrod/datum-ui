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
    await on.to('12', id, 'Apply'); await on.press('12', 'insert+space'); for (let i = 0; i < 6; i += 1) await on.press('12', 'down');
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
      press: async (step, keys, quiet) => { await reader.press(keys); await print(step, keys, await reader.heard(quiet)); },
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
