import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SimulationStudioScreen } from './SimulationStudio';

const option = (name: RegExp) => screen.getByRole('option', { name });
const inspectorTitle = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
const applyButton = () => screen.getByRole('button', { name: 'Apply' });
const revertButton = () => screen.getByRole('button', { name: 'Revert' });
/** The live region beside Apply. The clock's <output> is also a status role. */
const commitNote = () => within(applyButton().parentElement!).getByRole('status');

describe('selection', () => {
  it('reaches the outliner, inspector and viewport from one change', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    expect(inspectorTitle().join()).toContain('Ego vehicle');

    await user.click(option(/^Target 1/));

    expect(option(/^Target 1/)).toHaveAttribute('aria-selected', 'true');
    expect(inspectorTitle().join()).toContain('Target 1');
    expect(inspectorTitle().join()).not.toContain('Ego vehicle');
    expect(screen.getByRole('img', { name: /Selected: Target 1/ })).toBeInTheDocument();
  });

  it('keeps telemetry labelled as ego while another object is selected', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await user.click(option(/^Target 1/));
    expect(screen.getByRole('tab', { name: 'Ego vehicle telemetry' })).toBeInTheDocument();
  });

  it('opens a diagnostic row on its object, and marks the row that matches the selection', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen fixture="stress" />);
    const opener = screen.getByRole('button', { name: /^road_0412 lane −1: open Lane −1/ });
    await user.click(opener);
    expect(option(/^Lane −1/)).toHaveAttribute('aria-selected', 'true');
    const row = opener.closest('tr')!;
    expect(row).toHaveAttribute('aria-current', 'true');
  });
});

describe('focus', () => {
  it('moves to the subject when a reference replaces the pressed button', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await user.click(screen.getByRole('button', { name: 'Open lane −1' }));
    expect(screen.getByText('Lane −1', { selector: '.datum-panel-subject' })).toHaveFocus();
  });

  it('moves to the subject when a mode switch replaces the pressed button', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await user.click(option(/^Lane −1/));
    await user.click(screen.getByRole('button', { name: 'Switch to Road' }));
    expect(screen.getByText('Lane −1', { selector: '.datum-panel-subject' })).toHaveFocus();
  });

  it('moves to the diagnostics tab from the notice on an object', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen fixture="stress" />);
    await user.click(screen.getByRole('button', { name: 'Show diagnostics' }));
    expect(screen.getByRole('tab', { name: /^Diagnostics/ })).toHaveFocus();
  });
});

describe('panels', () => {
  it('closes from its own header, moves focus to the rail, and opens from there', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await user.click(screen.getByRole('button', { name: 'Hide Outliner' }));
    expect(screen.queryByRole('listbox', { name: 'Outliner' })).not.toBeInTheDocument();
    const rail = screen.getByRole('button', { name: 'Outliner' });
    expect(rail).toHaveFocus();

    await user.click(rail);
    expect(screen.getByRole('listbox', { name: 'Outliner' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide Outliner' })).toHaveFocus();
  });

  it('keeps every dock view one click away when the dock is closed', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await user.click(screen.getByRole('button', { name: 'Hide bottom dock' }));
    expect(screen.queryByRole('tablist', { name: 'Bottom dock' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Diagnostics (2)' }));
    expect(screen.getByRole('tab', { name: 'Diagnostics (2)' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Diagnostics (2)' })).toHaveFocus();
  });

  it('offers the same from the View menu, and keeps selection through it', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Inspector' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Inspector' })).toBeInTheDocument();
    expect(option(/^Ego vehicle/)).toHaveAttribute('aria-selected', 'true');
  });

  it('closes a panel with Enter on its splitter', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    screen.getByRole('separator', { name: 'Resize Outliner' }).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Outliner' })).toHaveFocus();
  });
});

describe('panel sizes without dragging', () => {
  it('offers steppers from the View menu', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(screen.getByRole('menuitem', { name: 'Panel sizes…' }));
    expect(screen.getByRole('dialog', { name: 'Panel sizes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Make Outliner larger' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Make Inspector smaller' })).toBeInTheDocument();
  });

  it('closes everything with Viewport only, and Default layout brings it back', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(screen.getByRole('menuitem', { name: 'Viewport only' }));
    expect(screen.queryByRole('listbox', { name: 'Outliner' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tablist', { name: 'Bottom dock' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(screen.getByRole('menuitem', { name: 'Default layout' }));
    expect(screen.getByRole('listbox', { name: 'Outliner' })).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'Bottom dock' })).toBeInTheDocument();
  });
});

describe('deleting from the inspector', () => {
  async function askToDelete(user: ReturnType<typeof userEvent.setup>) {
    await user.click(option(/^Target 2/));
    await user.click(screen.getByRole('button', { name: 'Object actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete…' }));
  }

  it('asks first, starting on Cancel, and Cancel changes nothing', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await askToDelete(user);
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Target 2?' });
    expect(dialog).toHaveAccessibleDescription(/removed from the scene/);
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(option(/^Target 2/)).toBeInTheDocument();
  });

  it('removes the object everywhere, and Undo brings it back', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await askToDelete(user);
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.queryByRole('option', { name: /^Target 2/ })).not.toBeInTheDocument();
    expect(screen.getByText('Nothing selected')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(option(/^Target 2/)).toBeInTheDocument();
  });

  it('keeps a reason readable when only Delete is out of reach', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await user.click(option(/^Target 1/));
    await user.click(screen.getByRole('radio', { name: 'Scenario' }));
    const field = screen.getByRole('spinbutton', { name: 's along road' });
    await user.clear(field);
    await user.type(field, '1250');
    await user.click(screen.getByRole('button', { name: 'Object actions' }));
    expect(screen.getByRole('menuitem', { name: /Delete…/ })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('Cannot be deleted here')).toBeInTheDocument();
  });

  it('does not open a menu of nothing: the button is unavailable instead', () => {
    render(<SimulationStudioScreen />);
    expect(screen.getByRole('button', { name: 'Object actions' })).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('announcements', () => {
  it('reports Undo and a changed warning count in a region mounted from the start', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    const count = document.querySelector('[data-announce="count"]')!;
    const notice = document.querySelector('[data-announce="notice"]')!;
    expect(count).toHaveTextContent('1 warning');

    await user.click(screen.getByRole('radio', { name: 'Road' }));
    await user.click(option(/^Lane −1/));
    const field = screen.getByRole('spinbutton', { name: 'Lane width' });
    await user.clear(field);
    await user.type(field, '2.20{Enter}');
    expect(count).toHaveTextContent('2 warnings');

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(notice).toHaveTextContent('Undone.');
    expect(count).toHaveTextContent('1 warning');
  });
});

describe('mode', () => {
  it('shows an object from another mode read-only, with a way to switch', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await user.click(option(/^Lane −1/));

    expect(screen.queryByRole('spinbutton', { name: 'Lane width' })).not.toBeInTheDocument();
    expect(screen.getByText('Read-only in Scenario mode.', { selector: '.datum-meta' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Switch to Road' }));

    expect(screen.getByRole('radio', { name: 'Road' })).toBeChecked();
    expect(screen.getByRole('spinbutton', { name: 'Lane width' })).toBeInTheDocument();
    expect(option(/^Lane −1/)).toHaveAttribute('aria-selected', 'true');
  });
});

describe('editing', () => {
  async function openLane() {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    await user.click(screen.getByRole('radio', { name: 'Road' }));
    await user.click(option(/^Lane −1/));
    return { user, field: screen.getByRole('spinbutton', { name: 'Lane width' }) };
  }

  it('has nothing to apply or revert in the reference state', () => {
    render(<SimulationStudioScreen />);
    expect(applyButton()).toHaveAttribute('aria-disabled', 'true');
    expect(revertButton()).toHaveAttribute('aria-disabled', 'true');
    expect(commitNote()).toHaveTextContent('No changes');
  });

  it('validates the value as it changes, and says what to enter', async () => {
    const { user, field } = await openLane();
    await user.clear(field);
    await user.type(field, '1.20');

    // Apply follows at once; the message waits, because this could be on the way to 12.
    expect(applyButton()).toHaveAttribute('aria-disabled', 'true');
    expect(field).not.toHaveAttribute('aria-invalid');

    await user.tab();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription(/Error: Enter 2\.00 m or more\./);
    expect(revertButton()).not.toHaveAttribute('aria-disabled');
    expect(commitNote()).toHaveTextContent('Finish or correct 1 field to apply');

    await user.clear(field);
    await user.type(field, '3.20');

    expect(field).not.toHaveAttribute('aria-invalid');
    expect(applyButton()).not.toHaveAttribute('aria-disabled');
    expect(commitNote()).toHaveTextContent('1 change to apply');
  });

  it('marks the object as edited until the change is applied, and focus stays on Apply', async () => {
    const { user, field } = await openLane();
    await user.clear(field);
    await user.type(field, '3.20');
    expect(option(/^Lane −1.*edited/)).toBeInTheDocument();

    await user.click(applyButton());

    expect(option(/^Lane −1/)).not.toHaveTextContent('edited');
    expect(field).toHaveValue('3.20');
    expect(applyButton()).toHaveFocus();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });

  it('applies with Enter from a field', async () => {
    const { user, field } = await openLane();
    await user.clear(field);
    await user.type(field, '3.20{Enter}');
    expect(commitNote()).toHaveTextContent('Applied');
  });

  it('reverts to the committed value', async () => {
    const { user, field } = await openLane();
    await user.clear(field);
    await user.type(field, '4.00');
    await user.click(revertButton());
    expect(field).toHaveValue('3.50');
    expect(applyButton()).toHaveAttribute('aria-disabled', 'true');
  });

  it('turns a committed narrow lane into a diagnostic, and counts it in the status bar', async () => {
    const { user, field } = await openLane();
    await user.clear(field);
    await user.type(field, '2.20');
    const statusBar = document.querySelector('.scr-studio-status')!;
    expect(statusBar).toHaveTextContent('1 warning');

    await user.click(applyButton());

    expect(statusBar).toHaveTextContent('2 warnings');
    await user.click(screen.getByRole('tab', { name: /^Diagnostics/ }));
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText(/Lane width 2\.20 m is below/)).toBeInTheDocument();
  });

  it('undoes an applied change from the project bar', async () => {
    const { user, field } = await openLane();
    await user.clear(field);
    await user.type(field, '3.20');
    await user.click(applyButton());
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(field).toHaveValue('3.50');
  });
});

describe('view preferences', () => {
  it('lists a hidden entity only when asked, and drops the selection if it goes', async () => {
    const user = userEvent.setup();
    render(<SimulationStudioScreen />);
    expect(screen.queryByRole('option', { name: /^Parked car/ })).not.toBeInTheDocument();

    const toggle = screen.getByRole('checkbox', { name: 'Show hidden entities' });
    await user.click(toggle);
    await user.click(option(/^Parked car/));
    await user.click(toggle);

    expect(screen.queryByRole('option', { name: /^Parked car/ })).not.toBeInTheDocument();
    expect(screen.getByText('Nothing selected')).toBeInTheDocument();
  });
});

describe('fixtures', () => {
  it('keeps the invalid field out of the reference state and in the validation fixture', () => {
    const { unmount } = render(<SimulationStudioScreen />);
    expect(document.querySelector('[aria-invalid="true"]')).toBeNull();
    unmount();

    render(<SimulationStudioScreen fixture="validation" />);
    expect(screen.getByRole('spinbutton', { name: 'Lane width' })).toHaveAttribute('aria-invalid', 'true');
  });
});
