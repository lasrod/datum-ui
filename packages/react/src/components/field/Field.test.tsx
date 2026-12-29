import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog, Button, ChoiceField, DatumRoot, Field, FieldAction, FieldCommand, FieldLabel, FieldMenu, MenuItem, MenuSection, MenuSeparator, ReadOnlyField, Status, Toggletip, langOf } from '../../index';

describe('Field, multiline', () => {
  it('is a named text area with its hint as its description', () => {
    render(<Field multiline label="Description" hint="Plain text. Shown under the name in the report." defaultValue="Stops within the stated distance." />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    expect(area.tagName).toBe('TEXTAREA');
    expect(area).toHaveAccessibleDescription('Plain text. Shown under the name in the report.');
    expect(area).not.toHaveAttribute('aria-invalid');
    // It keeps its box: no input group, whose open form is for a single line.
    expect(area.closest('.datum-input-group')).toBeNull();
    expect(area.parentElement).toHaveClass('datum-field');
  });

  it('shows 3 lines and grows to 10 by default, with nothing in its style', () => {
    render(<Field multiline label="Description" />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    expect(area).toHaveAttribute('rows', '3');
    expect(area).not.toHaveAttribute('data-max-rows');
    expect(area.getAttribute('style')).toBeNull();
  });

  it('gives other limits to the CSS in lines, and none at all with maxRows null', () => {
    const { rerender } = render(<Field multiline label="Description" rows={5} maxRows={6} style={{ color: 'red' }} />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    expect(area).toHaveAttribute('rows', '5');
    expect(area.style.getPropertyValue('--datum-textarea-rows')).toBe('5');
    expect(area.style.getPropertyValue('--datum-textarea-max-rows')).toBe('6');
    expect(area.style.color).toBe('red');
    rerender(<Field multiline label="Description" maxRows={null} />);
    expect(area).toHaveAttribute('data-max-rows', 'none');
    expect(area.style.getPropertyValue('--datum-textarea-max-rows')).toBe('');
  });

  it('says an error with its prefix and marks the text area invalid', () => {
    render(<Field multiline label="Description" hint="Plain text." error="Enter a description." />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    expect(area).toHaveAttribute('aria-invalid', 'true');
    expect(area).toHaveAccessibleDescription('Error: Enter a description.');
  });

  it('keeps the toggletip beside the label, so the name is the label alone', () => {
    render(<Field multiline label="Description" hint="Plain text." toggletip={<Toggletip label="More information: Description">What the statement leaves out.</Toggletip>} />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    expect(area).toHaveAccessibleDescription('Plain text.');
    const mark = screen.getByRole('button', { name: 'More information: Description' });
    expect(mark.parentElement).toHaveClass('datum-field-label-row');
    expect(screen.getByText('Description').closest('label')).not.toContainElement(mark);
  });

  it('takes new lines from Enter, as a text area does', async () => {
    const user = userEvent.setup();
    render(<Field multiline label="Description" />);
    const area = screen.getByRole('textbox', { name: 'Description' });
    await user.click(area);
    await user.keyboard('First{Enter}Second');
    expect(area).toHaveValue('First\nSecond');
  });

  it('refuses a unit or numeric with multiline, in the types', () => {
    // @ts-expect-error A quantity is a single-line field.
    render(<Field multiline label="Width" unit="m" />);
    // @ts-expect-error Right-aligned digits are for a single line.
    render(<Field multiline label="Width" numeric />);
    // @ts-expect-error Lines are a text area's.
    render(<Field label="Name" rows={3} />);
  });
});

describe('FieldLabel', () => {
  it('names its control, and keeps a mark out of the name', () => {
    render(
      <div>
        <FieldLabel htmlFor="d" labelId="d-label" toggletip={<Toggletip label="More information: Description">Background.</Toggletip>}>Description</FieldLabel>
        <textarea id="d" className="datum-input" />
      </div>,
    );
    const area = screen.getByRole('textbox', { name: 'Description' });
    const label = document.getElementById('d-label');
    expect(label?.tagName).toBe('LABEL');
    const mark = screen.getByRole('button', { name: 'More information: Description' });
    expect(label).not.toContainElement(mark);
    expect(mark.parentElement).toHaveClass('datum-field-label-row');
    expect(area).toBeInTheDocument();
  });

  it('is what Field draws for a label with a mark', () => {
    render(<Field label="Name" toggletip={<Toggletip>Background.</Toggletip>} />);
    const row = screen.getByText('Name').parentElement;
    expect(row).toHaveClass('datum-field-label-row');
    expect(row?.parentElement).toHaveClass('datum-field');
  });
});

describe('Field, in a language (decisions/0051)', () => {
  it('starts the name with what is seen, says the language in the interface’s language, and puts lang on the control', () => {
    render(<Field multiline label="Description" language="en" defaultValue="Stops within the stated distance." />);
    const area = screen.getByRole('textbox', { name: 'Description EN, English' });
    expect(area).toHaveAttribute('lang', 'en');
    expect(screen.getByText('EN')).toHaveAttribute('aria-hidden', 'true');
    // The primary subtag alone needs no description.
    expect(area).not.toHaveAttribute('aria-describedby');
  });

  it('says the language’s name in the interface’s language, from the nearest root, with the format as copy', () => {
    render(
      <DatumRoot lang="ja">
        <Field multiline label="説明" language="en" languageLabel={(name) => `（${name}）`} />
      </DatumRoot>,
    );
    expect(screen.getByRole('textbox', { name: '説明 EN（英語）' })).toHaveAttribute('lang', 'en');
  });

  it('keeps the full tag for the description, and the code to its primary subtag', () => {
    render(<Field label="Description" language="en-GB" hint="Plain text." />);
    const input = screen.getByRole('textbox', { name: 'Description EN, English' });
    expect(input).toHaveAttribute('lang', 'en-GB');
    expect(input).toHaveAccessibleDescription('en-GB Plain text.');
    expect(screen.getByText('EN')).toBeInTheDocument();
  });

  it('writes a tag given with an underscore as BCP 47 has it, on the control and in the description', () => {
    render(<Field label="Description" language="en_US" />);
    const input = screen.getByRole('textbox', { name: 'Description EN, English' });
    expect(input).toHaveAttribute('lang', 'en-US');
    expect(input).toHaveAccessibleDescription('en-US');
  });

  it('says a value has no language, and marks it unknown, not guessed', () => {
    render(<Field multiline label="Description" language={null} />);
    const area = screen.getByRole('textbox', { name: 'Description no language' });
    expect(area).toHaveAttribute('lang', '');
  });

  it('gives a FieldLabel the same label, for a grid’s label cell', () => {
    render(<><FieldLabel htmlFor="d" language="ja" locale="en">Description</FieldLabel><textarea id="d" lang="ja" /></>);
    expect(screen.getByRole('textbox', { name: 'Description JA, Japanese' })).toBeInTheDocument();
  });
});

describe('Field, with a status in the label row (decisions/0051)', () => {
  it('keeps the status out of the name and reads it as the description, first', () => {
    render(<Field multiline label="Description" language="en" hint="Plain text." status={<Status>Shown</Status>} />);
    const area = screen.getByRole('textbox', { name: 'Description EN, English' });
    expect(area).toHaveAccessibleDescription('Shown Plain text.');
    const status = screen.getByText('Shown');
    expect(status.closest('label')).toBeNull();
    expect(status.closest('.datum-field-label-status')?.parentElement).toHaveClass('datum-field-label-row');
  });

  it('is no Tab stop: Tab goes from the mark to the control', async () => {
    const user = userEvent.setup();
    render(<Field multiline label="Description" status={<Status>Shown</Status>}
      toggletip={<Toggletip label="More information: Description">What the statement leaves out.</Toggletip>} />);
    await user.tab();
    expect(screen.getByRole('button', { name: 'More information: Description' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveFocus();
  });

  it('in a grid, reads a FieldLabel’s status given in aria-describedby with its own description, not instead of it', () => {
    render(
      <>
        <FieldLabel htmlFor="g" status={<Status>Shown</Status>} statusId="g-status">Length</FieldLabel>
        <Field id="g" label="Length" hideLabel language="en-GB" unit="m" error="Too long." aria-describedby="g-status" />
        <FieldLabel htmlFor="h" status={<Status>Shown</Status>} statusId="h-status">Note</FieldLabel>
        <Field id="h" label="Note" hideLabel multiline language="en-GB" hint="Plain text." aria-describedby="h-status" />
      </>,
    );
    expect(document.getElementById('g')).toHaveAccessibleDescription('Shown en-GB m Error: Too long.');
    expect(document.getElementById('h')).toHaveAccessibleDescription('Shown en-GB Plain text.');
  });

  it('on a FieldLabel, carries the id the control’s description names', () => {
    render(<><FieldLabel htmlFor="d" status={<Status>Shown</Status>} statusId="d-status">Description</FieldLabel><textarea id="d" aria-describedby="d-status" /></>);
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveAccessibleDescription('Shown');
  });
});

describe('ReadOnlyField (decisions/0051)', () => {
  it('is a group named by its label, its text in its language, and no Tab stop', async () => {
    const user = userEvent.setup();
    render(<ReadOnlyField label="Description" language="de" status={<Status>Shown</Status>}>Hält an.</ReadOnlyField>);
    const group = screen.getByRole('group', { name: 'Description DE, German' });
    expect(group).toHaveAccessibleDescription('Shown');
    expect(screen.getByText('Hält an.')).toHaveAttribute('lang', 'de');
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('reads a description it is given with its own', () => {
    render(<><ReadOnlyField label="Description" language="en-GB" status={<Status>Shown</Status>} aria-describedby="r-note">Stops.</ReadOnlyField><span id="r-note">From the review</span></>);
    expect(screen.getByRole('group', { name: 'Description EN, English' })).toHaveAccessibleDescription('Shown From the review en-GB');
  });
});

it('sets an identifier or a code in mono, and not its label (#214)', () => {
  render(<><Field mono label="Tag" defaultValue="en-GB" /><Field mono multiline label="Tags" /><ReadOnlyField mono label="Path">a/b</ReadOnlyField></>);
  for (const el of [...screen.getAllByRole('textbox'), screen.getByText('a/b')]) expect(el).toHaveClass('datum-mono');
  expect(document.querySelectorAll('.datum-mono')).toHaveLength(3);
});

it('gives a product the lang the fields set, for text in a language of its own (#196)', () => {
  expect([langOf('en_US'), langOf('ja'), langOf(null), langOf(undefined)]).toEqual(['en-US', 'ja', '', undefined]);
});

describe('Field, an error that comes while it has focus (#251)', () => {
  const view = (error?: string, multiline = false) => (
    <>
      {multiline
        ? <Field multiline label="Language tag" error={error} errorLabel="Error" defaultValue="" />
        : <Field label="Language tag" error={error ? <>{error}</> : undefined} errorLabel="Error" defaultValue="" />}
      <button type="button">Elsewhere</button>
    </>
  );
  const region = () => screen.getByRole('status');

  it.each([false, true])('says it once in a polite region, again only for a new error (multiline %s)', async (multiline) => {
    const user = userEvent.setup();
    const { rerender } = render(view(undefined, multiline));
    const field = screen.getByRole('textbox', { name: 'Language tag' });
    expect(region()).toBeEmptyDOMElement();
    await user.click(field);
    await user.type(field, 'e n');
    rerender(view('Enter a language tag, such as en, de or ja-JP.', multiline));
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(region()).toHaveTextContent('Error: Enter a language tag, such as en, de or ja-JP.');
    const first = region().firstElementChild;
    // The same error, given as new elements: not said again.
    rerender(view('Enter a language tag, such as en, de or ja-JP.', multiline));
    expect(region().firstElementChild).toBe(first);
    // A new error is.
    rerender(view('A tag has no spaces.', multiline));
    expect(region()).toHaveTextContent('Error: A tag has no spaces.');
    expect(region().firstElementChild).not.toBe(first);
    // Gone, the region is empty.
    rerender(view(undefined, multiline));
    expect(region()).toBeEmptyDOMElement();
  });

  it('empties the region when the focus leaves, and says nothing for an error it starts with, autofocused (#251)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(view());
    const field = screen.getByRole('textbox', { name: 'Language tag' });
    await user.click(field);
    rerender(view('A tag has no spaces.'));
    expect(region()).toHaveTextContent('Error: A tag has no spaces.');
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(region()).toBeEmptyDOMElement();
    // Changed while the focus is elsewhere: still nothing in the region.
    rerender(view('Enter a language tag.'));
    expect(region()).toBeEmptyDOMElement();
  });

  it('says nothing for an error a field starts with, though it takes the focus as it is drawn', () => {
    render(<Field label="Language tag" error="Enter a language tag." autoFocus defaultValue="" />);
    expect(screen.getByRole('textbox', { name: 'Language tag' })).toHaveFocus();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('says nothing for an error that comes while the focus is elsewhere: the description is read when it arrives', async () => {
    const user = userEvent.setup();
    const { rerender } = render(view());
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    rerender(view('Enter a language tag, such as en, de or ja-JP.'));
    expect(region()).toBeEmptyDOMElement();
    expect(screen.getByRole('textbox', { name: 'Language tag' })).toHaveAccessibleDescription('Error: Enter a language tag, such as en, de or ja-JP.');
  });
});

describe('Field, an action at the label row\'s end (decisions/0066)', () => {
  const items = (
    <>
      <MenuItem id="move">Move to Japanese</MenuItem>
      <MenuItem id="remove">Remove the English text</MenuItem>
      <MenuSeparator />
      <MenuSection title="Description, all languages"><MenuItem id="all">Remove the description…</MenuItem></MenuSection>
    </>
  );

  it('is named from the label as it is read, the language included, and its menu has the same name', async () => {
    const user = userEvent.setup();
    render(<Field multiline label="Description" language="en" action={<FieldMenu>{items}</FieldMenu>} />);
    const trigger = screen.getByRole('button', { name: 'Actions for Description EN, English' });
    expect(trigger).toHaveClass('datum-field-label-action');
    expect(trigger).toHaveAttribute('aria-haspopup', 'true');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    // The control's name is the label alone: the action is outside the <label>.
    expect(screen.getByRole('textbox', { name: 'Description EN, English' })).toBeInTheDocument();
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu', { name: 'Actions for Description EN, English' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Description, all languages' })).toBeInTheDocument();
  });

  it('is not described by its tooltip, which repeats its name, so the name is read once (#289)', async () => {
    const user = userEvent.setup();
    render(<Field multiline label="Description" language="en" action={<FieldMenu>{items}</FieldMenu>} />);
    const trigger = screen.getByRole('button', { name: 'Actions for Description EN, English' });
    for (let step = 0; step < 3 && document.activeElement !== trigger; step++) await user.tab();
    expect(trigger).toHaveFocus();
    const tip = await screen.findByRole('tooltip');
    expect(tip).toHaveTextContent('Actions for Description EN, English');
    expect((trigger.getAttribute('aria-describedby') ?? '').split(' ')).not.toContain(tip.id);
  });

  it('takes its words as copy, and a whole name in place of the one it makes', () => {
    render(
      <DatumRoot lang="ja">
        <Field multiline label="説明" language="en" languageLabel={(name) => `（${name}）`}
          action={<FieldMenu actionLabel={(name) => `${name}の操作`}>{items}</FieldMenu>} />
        <Field multiline label={<em>Description 2</em>} action={<FieldMenu label="Actions for Description 2, all its languages">{items}</FieldMenu>} />
      </DatumRoot>,
    );
    expect(screen.getByRole('button', { name: '説明 EN（英語）の操作' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actions for Description 2, all its languages' })).toBeInTheDocument();
  });

  it('comes after the mark and the status, last in the row, so Tab goes mark, action, control', async () => {
    const user = userEvent.setup();
    render(
      <Field multiline label="Description" language="ja" status={<Status>Shown</Status>}
        toggletip={<Toggletip label="More information">Help.</Toggletip>} action={<FieldMenu>{items}</FieldMenu>} />,
    );
    const row = document.querySelector('.datum-field-label-row')!;
    expect([...row.children].map((child) => child.className)).toEqual([
      'datum-field-label', 'datum-toggletip', 'datum-field-label-status', 'datum-field-label-action',
    ]);
    await user.tab();
    expect(screen.getByRole('button', { name: 'More information' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Actions for Description JA, Japanese' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Description JA, Japanese' })).toHaveFocus();
  });

  it('is on a ReadOnlyField\'s row, a FieldLabel\'s and a ChoiceField\'s, named as each label is read', () => {
    render(
      <>
        <ReadOnlyField label="Description" language="de" action={<FieldMenu>{items}</FieldMenu>}>Hält an.</ReadOnlyField>
        <FieldLabel htmlFor="owner" action={<FieldMenu>{items}</FieldMenu>}>Owner</FieldLabel>
        <input id="owner" />
        <ChoiceField label="Name" choiceLegend="Language" options={[{ value: 'en', label: 'EN' }, { value: 'ja', label: 'JA' }]}
          value={{ text: 'Brakes', choice: 'en' }} onCommit={() => undefined} action={<FieldMenu>{items}</FieldMenu>} />
      </>,
    );
    const group = screen.getByRole('group', { name: 'Description DE, German' });
    expect(group.querySelector('.datum-field-label-row > .datum-field-label-action')).toHaveAccessibleName('Actions for Description DE, German');
    expect(screen.getByRole('button', { name: 'Actions for Owner' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actions for Name' })).toBeInTheDocument();
  });

  it('is not drawn with hideLabel, which has no row', () => {
    render(<Field label="Name" hideLabel action={<FieldMenu>{items}</FieldMenu>} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('warns in development when the label it is beside is not text and it has no `label`', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const Translated = () => <>Description</>;
    const { unmount } = render(<Field multiline label={<Translated />} action={<FieldMenu>{items}</FieldMenu>} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('give it `label`'));
    unmount();
    warn.mockClear();
    render(<Field multiline label={<Translated />} action={<FieldMenu label="Actions for Description">{items}</FieldMenu>} />);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('FieldCommand, one command at the label row\'s end (#309)', () => {
  const unlink = <svg viewBox="0 0 24 24" aria-hidden="true" data-testid="icon"><path d="M4 4l16 16" /></svg>;

  it('is the row\'s action, drawn as a menu\'s trigger, named by its command and described by the field\'s label', async () => {
    const user = userEvent.setup();
    const stop = vi.fn();
    render(<ReadOnlyField label="Evidence" language="en" action={<FieldCommand label="Stop citing" icon={unlink} onClick={stop} />}>Brake test report</ReadOnlyField>);
    const command = screen.getByRole('button', { name: 'Stop citing' });
    expect(command).toHaveClass('datum-field-label-action');
    expect(command).toHaveAttribute('type', 'button');
    // A command, not a menu: nothing says it opens anything.
    expect(command).not.toHaveAttribute('aria-haspopup');
    expect(command).not.toHaveAttribute('aria-expanded');
    expect(command).toHaveAccessibleDescription('Evidence EN, English');
    // Its icon is in the button, where the ellipsis would be, and is not part of its name.
    expect(screen.getByTestId('icon').parentElement).toBe(command);
    expect(command.parentElement).toHaveClass('datum-field-label-row');
    await user.click(command);
    expect(stop).toHaveBeenCalledOnce();
  });

  it('comes after the mark and the status, last in the row, so Tab goes mark, command, control', async () => {
    const user = userEvent.setup();
    render(
      <Field multiline label="Description" language="ja" status={<Status>Shown</Status>}
        toggletip={<Toggletip label="More information">Help.</Toggletip>} action={<FieldCommand label="Remove the Japanese text" icon={unlink} />} />,
    );
    const row = document.querySelector('.datum-field-label-row')!;
    expect([...row.children].map((child) => child.className)).toEqual([
      'datum-field-label', 'datum-toggletip', 'datum-field-label-status', 'datum-field-label-action',
    ]);
    await user.tab();
    await user.tab();
    const command = screen.getByRole('button', { name: 'Remove the Japanese text' });
    expect(command).toHaveFocus();
    expect(command).toHaveAccessibleDescription('Description JA, Japanese');
    await user.keyboard('{Enter}');
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Description JA, Japanese' })).toHaveFocus();
  });

  it('shows its name as a tooltip on focus, which does not describe it, so the name is read once', async () => {
    const user = userEvent.setup();
    render(<Field label="Name" action={<FieldCommand label="Copy the name" icon={unlink} />} />);
    const command = screen.getByRole('button', { name: 'Copy the name' });
    await user.tab();
    expect(command).toHaveFocus();
    const tip = await screen.findByRole('tooltip');
    expect(tip).toHaveTextContent('Copy the name');
    expect((command.getAttribute('aria-describedby') ?? '').split(' ')).not.toContain(tip.id);
  });

  it('runs on Enter and Space, as a button does', async () => {
    const user = userEvent.setup();
    const run = vi.fn();
    render(<Field label="Name" action={<FieldCommand label="Copy the name" icon={unlink} onClick={run} />} />);
    await user.tab();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('is described by the label of a FieldLabel with no labelId, and of a ChoiceField', () => {
    render(
      <>
        <FieldLabel htmlFor="owner" action={<FieldCommand label="Clear the owner" icon={unlink} />}>Owner</FieldLabel>
        <input id="owner" />
        <ChoiceField label="Name" choiceLegend="Language" options={[{ value: 'en', label: 'EN' }, { value: 'ja', label: 'JA' }]}
          value={{ text: 'Brakes', choice: 'en' }} onCommit={() => undefined} action={<FieldCommand label="Copy the name" icon={unlink} />} />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Clear the owner' })).toHaveAccessibleDescription('Owner');
    expect(screen.getByRole('button', { name: 'Copy the name' })).toHaveAccessibleDescription('Name');
    // The label still names its control: the id it was given for the command changes nothing there.
    expect(screen.getByRole('textbox', { name: 'Owner' })).toBeInTheDocument();
  });

  it('where it cannot run, is unavailable with its reason: a Tab stop, a press says why and runs nothing', async () => {
    const user = userEvent.setup();
    const stop = vi.fn();
    render(
      <ReadOnlyField label="Evidence" action={<FieldCommand label="Stop citing" icon={unlink} unavailable reason="A reviewed case keeps its citations" onClick={stop} />}>
        Brake test report
      </ReadOnlyField>,
    );
    const command = screen.getByRole('button', { name: 'Stop citing' });
    expect(command).toHaveAttribute('aria-disabled', 'true');
    expect(command).not.toBeDisabled();
    expect(command).toHaveAccessibleDescription('Evidence A reviewed case keeps its citations');
    await user.tab();
    expect(command).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.click(command);
    expect(stop).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('A reviewed case keeps its citations'));
    // The reason takes the name tooltip's place: the two never show together.
    expect(screen.queryByRole('tooltip', { name: 'Stop citing' })).toBeNull();
  });

  it('requires a name and an icon, and takes no children, in the types', () => {
    // @ts-expect-error -- a command with no name has nothing to say or show
    void <FieldCommand icon={unlink} />;
    // @ts-expect-error -- icon-only: with no icon there is nothing to see
    void <FieldCommand label="Stop citing" />;
    // @ts-expect-error -- icon-only: its words are its name, not its content
    void <FieldCommand label="Stop citing" icon={unlink}>Stop citing</FieldCommand>;
    expect(true).toBe(true);
  });
});

describe('FieldAction, a text action under a field (decisions/0066)', () => {
  it('is a button described by the field\'s label, its own description kept', async () => {
    const user = userEvent.setup();
    const add = vi.fn();
    render(
      <>
        <Field multiline label="Description" language="en" after={<FieldAction onClick={add}>Add a language…</FieldAction>} />
        <ReadOnlyField label="Description" language="de" after={<FieldAction aria-describedby="why">Add a language…</FieldAction>}>Hält an.</ReadOnlyField>
        <p id="why">Opens a dialog.</p>
      </>,
    );
    const [first, second] = screen.getAllByRole('button', { name: 'Add a language…' });
    expect(first).toHaveAttribute('type', 'button');
    expect(first).toHaveClass('datum-field-action');
    expect(first).toHaveAccessibleDescription('Description EN, English');
    expect(second).toHaveAccessibleDescription('Opens a dialog. Description DE, German');
    await user.click(first!);
    expect(add).toHaveBeenCalledOnce();
  });

  it('at a list\'s end, is a plain button described by the list\'s name, with nothing to say it opens anything (#288)', () => {
    render(
      <>
        <h3 id="ds">Descriptions</h3>
        <FieldAction aria-describedby="ds">Add a description</FieldAction>
      </>,
    );
    const add = screen.getByRole('button', { name: 'Add a description' });
    expect(add).toHaveAccessibleDescription('Descriptions');
    expect(add).not.toHaveAttribute('aria-haspopup');
    expect(add).not.toHaveAttribute('aria-expanded');
    expect(add).not.toHaveAttribute('aria-disabled');
  });

  it('where the list cannot grow, is unavailable with its reason: a Tab stop, a press says why and adds nothing (#288)', async () => {
    const user = userEvent.setup();
    const add = vi.fn();
    render(
      <>
        <h3 id="ds">Descriptions</h3>
        <FieldAction aria-describedby="ds" unavailable reason="A case holds up to 2 descriptions" onClick={add}>Add a description</FieldAction>
      </>,
    );
    const action = screen.getByRole('button', { name: 'Add a description' });
    expect(action).toHaveAttribute('aria-disabled', 'true');
    expect(action).not.toBeDisabled();
    expect(action).toHaveAccessibleDescription('Descriptions A case holds up to 2 descriptions');
    await user.tab();
    expect(action).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.click(action);
    expect(add).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('A case holds up to 2 descriptions'));
  });
});

describe('Field', () => {
  it('announces unit and error, and marks the input invalid', () => {
    render(<Field label="Lane width" unit="m" error="Must be at least 2.50 m" defaultValue="1" numeric />);
    const input = screen.getByLabelText('Lane width');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('m Error: Must be at least 2.50 m');
  });
});

describe('Field with suggestions (decisions/0081)', () => {
  const VALUES = ['Draft', 'In review', 'Approved', 'Released'];
  function Approval({ start = '', heard, commit, keys }: { start?: string; heard?: (text: string) => void; commit?: (text: string) => void; keys?: (key: string) => void }) {
    const [value, setValue] = useState(start);
    return (
      <Field label="Approval status" suggestions={VALUES} value={value} onChange={(event) => { setValue(event.target.value); heard?.(event.target.value); }}
        onBlur={(event) => commit?.(event.target.value)} onKeyDown={(event) => keys?.(event.key)} />
    );
  }
  const box = () => screen.getByRole('combobox', { name: 'Approval status' });
  const active = () => document.getElementById(box().getAttribute('aria-activedescendant') ?? '')?.textContent ?? null;
  const options = () => screen.queryAllByRole('option').map((option) => option.textContent);

  it('is a combobox that takes any text, and opens nothing by itself', async () => {
    const user = userEvent.setup();
    const heard = vi.fn();
    render(<Approval heard={heard} />);
    await user.tab();
    expect(box()).toHaveFocus();
    await user.keyboard('Signed off');
    expect(box()).toHaveValue('Signed off');
    expect(heard).toHaveBeenLastCalledWith('Signed off');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(options()).toEqual([]);
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('↓ opens on the value it has, else the first, and ↑ on the last; both wrap', async () => {
    const user = userEvent.setup();
    render(<Approval start="Approved" />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(options()).toEqual(VALUES);
    expect(screen.getByRole('listbox', { name: 'Approval status' })).toHaveAttribute('id', box().getAttribute('aria-controls'));
    expect(active()).toBe('Approved');
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Approved');
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(active()).toBe('Draft');
    await user.keyboard('{ArrowUp}');
    expect(active()).toBe('Released');
    await user.keyboard('{Escape}');
    await user.clear(box());
    await user.keyboard('{ArrowDown}');
    expect(active()).toBe('Draft');
    await user.keyboard('{Escape}{ArrowUp}');
    expect(active()).toBe('Released');
  });

  it('Enter chooses as if typed, keeps the focus, and then goes on to the product', async () => {
    const user = userEvent.setup();
    const [heard, commit, keys] = [vi.fn(), vi.fn(), vi.fn()];
    render(<Approval start="Dra" heard={heard} commit={commit} keys={keys} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(box()).toHaveValue('In review');
    expect(heard).toHaveBeenLastCalledWith('In review');
    expect(box()).toHaveFocus();
    expect(options()).toEqual([]);
    expect(commit).not.toHaveBeenCalled();
    expect(keys).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(keys).toHaveBeenCalledExactlyOnceWith('Enter');
    await user.tab();
    expect(commit).toHaveBeenCalledExactlyOnceWith('In review');
  });

  it('offers every value while a text is typed, with none about to be chosen', async () => {
    const user = userEvent.setup();
    const keys = vi.fn();
    render(<Approval keys={keys} />);
    await user.tab();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(active()).toBeNull();
    await user.keyboard('{ArrowDown}x');
    expect(options()).toEqual(VALUES);
    expect(active()).toBeNull();
    keys.mockClear();
    await user.keyboard('{Enter}');
    expect(box()).toHaveValue('x');
    expect(options()).toEqual([]);
    expect(keys).toHaveBeenCalledExactlyOnceWith('Enter');
  });

  it('a press on the chevron or a value never leaves the field', async () => {
    const user = userEvent.setup();
    const commit = vi.fn();
    const { container } = render(<Approval start="half ty" commit={commit} />);
    await user.click(box());
    const chevron = container.querySelector('.datum-input-suggest')!;
    expect(chevron).toHaveAttribute('tabindex', '-1');
    await user.click(chevron);
    expect(options()).toEqual(VALUES);
    await user.click(screen.getByRole('option', { name: 'Released' }));
    expect(box()).toHaveValue('Released');
    expect(box()).toHaveFocus();
    expect(commit).not.toHaveBeenCalled();
  });

  it('Escape closes the list alone, then belongs to the dialog around it; Tab chooses nothing', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<Dialog title="Properties" open onOpenChange={onOpenChange} initialFocus="status" actions={() => <Button>Close</Button>}><Field id="status" label="Approval status" suggestions={VALUES} /></Dialog>);
    expect(box()).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getAllByRole('option')).toHaveLength(4);
    await user.keyboard('{Escape}');
    expect(options()).toEqual([]);
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.keyboard('{ArrowDown}');
    await user.tab();
    expect(options()).toEqual([]);
    expect(box()).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('leaves the keys of an input method\'s composition alone', async () => {
    const user = userEvent.setup();
    render(<Approval />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    fireEvent.keyDown(box(), { key: 'Enter', keyCode: 229 });
    fireEvent.keyDown(box(), { key: 'ArrowDown', isComposing: true });
    expect(active()).toBe('Draft');
    expect(box()).toHaveValue('');
  });

  it('is in the value\'s language, and offers nothing while it cannot be edited or has no values', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Field label="Status" language="ja" suggestions={['下書き']} />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox')).toHaveAttribute('lang', 'ja');
    rerender(<Field key="2" label="Status" readOnly suggestions={VALUES} />);
    await user.click(screen.getByRole('combobox'));
    await user.keyboard('{ArrowDown}');
    expect(options()).toEqual([]);
    rerender(<Field key="3" label="Status" suggestions={[]} />);
    expect(screen.getByRole('textbox', { name: 'Status' })).toBeInTheDocument();
  });
});
