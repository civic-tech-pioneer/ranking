/** Tier board and stated-prior editor for the prior choice, owned by design/TECHNICAL.md section 6. */
import { createEffect, createSignal, For, Show } from 'solid-js';
import type { Standing } from './standings';
import { ownTier, TIERS } from './standings';

type Props = { standings: Standing[]; busy: boolean; staleSubject?: string; retractLocked?: boolean; noticeFor?: (subject: string) => string; errorFor?: (subject: string) => string; accessLinkFor?: (subject: string) => string | undefined; canRetract: (subject: string) => boolean; onRetract: (subject: string) => void; onTier: (subject: string, tier: string) => void };

export function TierBoard(props: Props) {
  const [dragged, setDragged] = createSignal('');
  const inTier = (tier: string) => props.standings.filter(row => ownTier(row) === tier);
  const unplaced = () => props.standings.filter(row => ownTier(row) === '');
  const chip = (row: Standing) => <li draggable="true" class="tier-chip" classList={{ 'stale-status': props.staleSubject === row.subject }} data-subject={row.subject} onDragStart={() => setDragged(row.subject)}>
    <span>{row.title}{props.staleSubject === row.subject && <small> · previous placement</small>}</span>
    <span class="tier-buttons"><For each={TIERS}>{tier => <button class="quiet" aria-disabled={props.busy} aria-label={`Place ${row.title} in tier ${tier}`} onClick={() => { if (!props.busy) props.onTier(row.subject, tier); }}>{tier}</button>}</For></span>{props.canRetract(row.subject) && props.noticeFor?.(row.subject) !== 'Counted.' && <button class="quiet retract-action" aria-disabled={props.busy} aria-label={`Retract your tier for ${row.title}`} onClick={() => { if (!props.busy) props.onRetract(row.subject); }}>Retract</button>}{props.noticeFor?.(row.subject) && <span role="status" class="notice">{props.noticeFor?.(row.subject)} {props.noticeFor?.(row.subject) === 'Counted.' && <button class="quiet" aria-disabled={props.busy || props.retractLocked} aria-label={`Retract your tier for ${row.title}`} onClick={() => { if (!props.busy && !props.retractLocked) props.onRetract(row.subject); }}>Retract</button>}</span>}{props.errorFor?.(row.subject) && <span role="alert" class="error">{props.errorFor?.(row.subject)} <Show when={props.accessLinkFor?.(row.subject)}>{href => <a href={href()}>Open Attitudes</a>}</Show></span>}
  </li>;
  return <div class="tier-board" aria-label="Tier board">
    <For each={[...TIERS, '']}>{tier => <div class="tier-column" data-tier={tier || 'unplaced'} onDragOver={event => event.preventDefault()}
      onDrop={event => { event.preventDefault(); const subject = dragged(); setDragged(''); if (subject && tier) props.onTier(subject, tier); }}>
      <h4>{tier || 'Unplaced'}</h4>
      <ul><For each={tier ? inTier(tier) : unplaced()}>{chip}</For></ul>
    </div>}</For>
  </div>;
}

type PriorProps = { row: Standing; ownPrior: { perMille: string; label: string }; busy: boolean; stale?: boolean; retractLocked?: boolean; notice?: string; error?: string; accessLink?: string; canRetract: boolean; onRetract: (subject: string) => void; onSave: (subject: string, perMille: number, label: string) => void };

export function PriorRow(props: PriorProps) {
  const [perMille, setPerMille] = createSignal(props.ownPrior.perMille);
  const [label, setLabel] = createSignal(props.ownPrior.label);
  let perMilleTouched = false;
  let labelTouched = false;
  let perMilleTyped = false;
  let labelTyped = false;
  createEffect(() => {
    const own = props.ownPrior;
    if (!perMilleTouched) setPerMille(own.perMille);
    if (!labelTouched) setLabel(own.label);
  });
  return <li class="prior-row" data-subject={props.row.subject}>
    <strong>{props.row.title}</strong>
    <label>Per mille <input type="number" min="0" max="1000" value={perMille()} onFocus={() => { perMilleTouched = true; }} onBlur={() => { perMilleTouched = perMilleTyped; if (!perMilleTyped) setPerMille(props.ownPrior.perMille); }} onInput={event => { perMilleTouched = true; perMilleTyped = event.currentTarget.value !== ''; setPerMille(event.currentTarget.value); }} /></label>
    <label>Label <input value={label()} onFocus={() => { labelTouched = true; }} onBlur={() => { labelTouched = labelTyped; if (!labelTyped) setLabel(props.ownPrior.label); }} onInput={event => { labelTouched = true; labelTyped = event.currentTarget.value !== ''; setLabel(event.currentTarget.value); }} /></label>
    <button aria-disabled={props.busy || perMille() === ''} onClick={() => { if (!props.busy && perMille() !== '') props.onSave(props.row.subject, Number(perMille()), label()); }}>Save prior</button>
    {props.canRetract && props.notice !== 'Counted.' && <button class="quiet retract-action" aria-disabled={props.busy} aria-label={`Retract your prior for ${props.row.title}`} onClick={() => { if (!props.busy) props.onRetract(props.row.subject); }}>Retract</button>}
    {props.notice && <span role="status" class="notice">{props.notice} {props.notice === 'Counted.' && <button class="quiet" aria-disabled={props.busy || props.retractLocked} aria-label={`Retract your prior for ${props.row.title}`} onClick={() => { if (!props.busy && !props.retractLocked) props.onRetract(props.row.subject); }}>Retract</button>}</span>}
    {props.error && <span role="alert" class="error">{props.error} <Show when={props.accessLink}>{href => <a href={href()}>Open Attitudes</a>}</Show></span>}
    <Show when={!props.stale}><small class="hint">{props.row['prior-milli'] === null ? 'no prior counted' : `counted ${props.row['prior-milli']}`}{props.row['prior-label'] ? ` · ${props.row['prior-label']}` : ''}{props.row['prior-source'] ? ` · ${props.row['prior-source']}` : ''}</small></Show>
  </li>;
}
