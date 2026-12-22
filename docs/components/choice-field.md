# Choice field

A single-line text whose value carries one of a few options, such as a name and its language: one value, committed
whole. For a text alone, use a field; for one of a few options alone, a segmented control.

## Anatomy

- `.datum-field`: the field, with its label or label row (`field.css`) and its message, as a field has.
- `.datum-choice-field`: the text and the choice, one draft; the choice wraps above the text when the field is narrow.
- `.datum-segmented-group`: the choice, a `role="radiogroup"` `<fieldset>` named by a visually hidden legend, first,
  at the field's height (`segmented-control.css`). Each option shows a code and is named by what it stands for.
- `.datum-choice-field-value`: in place of the group when read-only, the chosen code as text.
- `.datum-input-group` round an `<input class="datum-input">`, whose `lang` follows the chosen option.
- A visually hidden "Not applied" while there is a draft, the reason of an unavailable field (see
  [Unavailable, with a reason](unavailable-with-a-reason.md)), and a polite `role="status"` region after the field.

## States

Rest, hover, focus and disabled are the contract's [States](../component-contract.md#states); what it holds is
under [Fields](../component-contract.md#fields), and drafts, refusals and commits under
[Editing](../component-contract.md#editing). Its own:

- **Pending** (`data-state="pending"`): a draft of the text, the choice or both; both boundaries dashed.
- **Invalid** (`aria-invalid="true"`): the owner refused the draft. Only the part the reason is about takes the
  error boundary, the text, the choice or both; a part not refused keeps its dash (#255). The message under the
  field has the error's prefix.
- **Read-only** (`readonly` on the input): the chosen code as text, in the secondary text colour.
- **Unavailable** (`aria-disabled="true"` on the input, `data-unavailable` on each segment): the text and the
  choice keep their Tab stops and say why.
- **One option:** no choice is drawn, and the text keeps that option's `lang`.

The Choice field block on the Components page shows each state, with a field 11rem wide where the choice wraps; the
Case languages screen uses it for a name and its language.

## Keyboard

The choice is a radio group, then the text: native keys, with the field's own Enter and Escape.

| Key | Does |
| --- | --- |
| Tab | Reaches the choice (one stop), then the text |
| ← → ↑ ↓ on the choice | Move the choice; the text is unchanged |
| Enter, in the text or on the choice | Commits the text and the choice once, together; with nothing to commit, goes on |
| Escape | Puts back the stored text and choice; with nothing to put back it goes on, to a dialog or a panel |

Focus leaving the whole field commits, once; moving between the choice and the text does not. Nothing commits on
the Enter that confirms an input method's conversion. Escape on the choice takes the focus to the choice it puts
back, the group's one Tab stop (#183).

## Assistive technology

- **Role and name:** a radio group named by `choiceLegend`, each radio by its code and its spoken name ("EN
  English"), then a textbox named by the label, with `lang`.
- **Description:** on the text, in order, the status, the read-only code, "Not applied", an unavailable field's
  reason, then the hint or the error with its prefix; the group has "Not applied" and the message.
- **State:** `aria-invalid` on the part refused, `aria-disabled` on an unavailable text.
- **Live region:** a refusal is said once in the field's polite region, as a new element; pressing Enter again or
  leaving the field with the same draft does not say it again (#255).
- **Checked so far:** in jsdom, names, Tab order, drafts, Escape, commits, refusals by part, the input method's
  Enter, read-only and unavailable (`ChoiceField.test.tsx`). In Chromium, `choice-field.checks.mjs` finds it by role
  and name, measures the choice's place and wrap, follows Tab, Escape, commits and refusals, and the Case languages
  screen's commit and undo; axe runs on the Components page. No real screen reader has heard it
  ([screen-reader-passes.md](../screen-reader-passes.md)); NVDA and VoiceOver, Firefox, Safari and a Japanese input
  method on macOS and Windows are open in `docs/backlog.md`, as is a draft held by a product's `CommitBar`.

## Plain HTML

```html
<div class="datum-field">
  <label class="datum-field-label" for="name">Name</label>
  <div class="datum-choice-field">
    <fieldset class="datum-segmented-group" role="radiogroup">
      <legend class="datum-visually-hidden">Name language</legend>
      <div class="datum-segmented">
        <label><input type="radio" name="name-lang" value="en" checked><span><span
            aria-hidden="true">EN</span><span class="datum-visually-hidden">EN English</span></span></label>
        <label><input type="radio" name="name-lang" value="ja"><span><span
            aria-hidden="true">JA</span><span class="datum-visually-hidden">JA Japanese</span></span></label>
      </div>
    </fieldset>
    <div class="datum-input-group"><input id="name" class="datum-input" lang="en" value="Braking is safe"></div>
  </div>
</div>
```

Escape, Enter, the commit when focus leaves and the `lang` that follows the choice are the page's. The states'
markup is the header of `packages/css/src/components/choice-field/choice-field.css`;
`packages/css/examples/vanilla.html` has one.

## React

`ChoiceField`, from `@assurance-forge/datum-react`:

| Prop | What it changes |
| --- | --- |
| `label`, `hideLabel` | The label, which names the text; without it, `id` for a `FieldLabel` in a grid |
| `choiceLegend` | The choice's name, read and not seen |
| `options` | Two to four, each a code with its `accessibleName` and the text's `lang` |
| `value`, `onCommit` | The stored text and choice; the commit, which may return a reason or `{ reason, part }` |
| `draft`, `onDraftChange` | A draft the owner holds, so it outlives the field |
| `question` | What a refusal depends on; a change withdraws the refusal (#278) |
| `hint`, `error`, `errorPart`, `errorLabel` | The message, the owner's refusal, the part it marks, the prefix (copy) |
| `pendingLabel` | The words for a draft, "Not applied" by default (copy) |
| `readOnly`, `disabled`, `unavailable`, `reason` | Shown only; out of reach; in reach, with why it cannot change |
| `toggletip`, `status`, `action` | The mark, the status and the menu trigger in the label row, as on `Field` |

```tsx
<ChoiceField label="Name" choiceLegend="Name language" value={name} onCommit={rename}
  options={[{ value: 'en', label: 'EN', accessibleName: 'English', lang: 'en' },
    { value: 'ja', label: 'JA', accessibleName: 'Japanese', lang: 'ja' }]} />
```

## Records

- `decisions/0051`: a field in a language, a status in the label row, and a choice that shares a field's draft
  (#163, #164, #165).
- #278 a refusal withdrawn when the owner's question changes; #255 a refusal that marks only its part; #199 a draft
  sent when the field stops being editable; #187 Escape as a step of the browser's undo; #183 Escape on the choice.
