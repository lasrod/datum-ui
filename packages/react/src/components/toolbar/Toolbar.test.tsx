import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Button, Toolbar, Tooltip } from '../../index';

describe('Toolbar', () => {
  it('keeps a single tab stop for its buttons', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar label="Playback">
        <Button>Play</Button>
        <Button>Stop</Button>
        <Button>Restart</Button>
      </Toolbar>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('is one tab stop from the start, before any arrow key', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Toolbar label="Playback">
          <Button>Play</Button>
          <Button>Stop</Button>
        </Toolbar>
        <Button>After</Button>
      </>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('starts on the first available button', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar label="Edit">
        <Button unavailable>Undo</Button>
        <Button>Save</Button>
      </Toolbar>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('is not fooled by a tooltip wrapper giving a later button tabindex="0"', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar label="Playback">
        <Button>Play</Button>
        <Tooltip text="Restart"><Button>Restart</Button></Tooltip>
      </Toolbar>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus();
  });

  it('returns to the last focused button, including one reached by pointer', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Toolbar label="Playback">
          <Button>Play</Button>
          <Button>Stop</Button>
        </Toolbar>
        <Button>After</Button>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Stop' }));
    await user.click(screen.getByRole('button', { name: 'After' }));
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveFocus();
  });

  it('keeps one tab stop when a button is enabled after mount', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [ready, setReady] = useState(false);
      return (
        <>
          <Toolbar label="Edit">
            <Button onClick={() => setReady(true)}>Enable</Button>
            <Button disabled={!ready}>Undo</Button>
          </Toolbar>
          <Button>After</Button>
        </>
      );
    }
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Enable' }));
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });
});
