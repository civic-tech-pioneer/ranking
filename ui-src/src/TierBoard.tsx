/** Tier board and stated-prior editor for the prior choice, owned by design/TECHNICAL.md section 6. */
import { createSignal, For } from 'solid-js';
import type { Standing } from './standings';
import { ownTier, TIERS } from './standings';

type Props = { standings: Standing[]; busy: boolean; noticeFor?: (subject: string) => string; canRetract: (subject: string) => boolean; onRetract: (subject: string) => void; onTier: (subject: string, tier: string) => void };

export function TierBoard(props: Props) {
  const [dragged, setDragged] = createSignal('');
  const inTier = (tier: string) => props.standings.filter(row => ownTier(row) === tier);
  const unplaced = () => props.standings.filter(row => ownTier(row) === '');
  const chip = (row: Standing) => <li draggable="true" class="tier-chip" data-subject={row.subject} onDragStart={() => setDragged(row.subject)}>
    <span>{row.title}</span>
    <span class="tier-buttons"><For each={TIERS}>{tier => <button class="quiet" disabled={props.busy} aria-label={`Place ${row.title} in tier ${tier}`} onClick={() => props.onTier(row.subject, tier)}>{tier}</button>}</For></span>{props.canRetract(row.subject) && <button class="quiet retract-action" disabled={props.busy} aria-label={`Retract your tier for ${row.title}`} onClick={() => props.onRetract(row.subject)}>Retract</button>}{props.noticeFor?.(row.subject) && <span role="status" class="notice">{props.noticeFor?.(row.subject)} {props.noticeFor?.(row.subject) === 'Counted.' && <button class="quiet" onClick={() => props.onRetract(row.subject)}>Retract</button>}</span>}
  </li>;
  return <div class="tier-board" aria-label="Tier board">
    <For each={[...TIERS, '']}>{tier => <div class="tier-column" data-tier={tier || 'unplaced'} onDragOver={event => event.preventDefault()}
      onDrop={event => { event.preventDefault(); const subject = dragged(); setDragged(''); if (subject && tier) props.onTier(subject, tier); }}>
      <h4>{tier || 'Unplaced'}</h4>
      <ul><For each={tier ? inTier(tier) : unplaced()}>{chip}</For></ul>
    </div>}</For>
  </div>;
}

type PriorProps = { row: Standing; busy: boolean; notice?: string; canRetract: boolean; onRetract: (subject: string) => void; onSave: (subject: string, perMille: number, label: string) => void };

export function PriorRow(props: PriorProps) {
  const [perMille, setPerMille] = createSignal(String(props.row['prior-milli'] ?? ''));
  const [label, setLabel] = createSignal(props.row['prior-label']);
  return <li class="prior-row">
    <strong>{props.row.title}</strong>
    <label>Per mille <input type="number" min="0" max="1000" value={perMille()} onInput={event => setPerMille(event.currentTarget.value)} /></label>
    <label>Label <input value={label()} onInput={event => setLabel(event.currentTarget.value)} /></label>
    <button disabled={props.busy || perMille() === ''} onClick={() => props.onSave(props.row.subject, Number(perMille()), label())}>Save prior</button>
    {props.canRetract && <button class="quiet retract-action" disabled={props.busy} aria-label={`Retract your prior for ${props.row.title}`} onClick={() => props.onRetract(props.row.subject)}>Retract</button>}
    {props.notice && <span role="status" class="notice">{props.notice} {props.notice === 'Counted.' && <button class="quiet" onClick={() => props.onRetract(props.row.subject)}>Retract</button>}</span>}
    <small class="hint">{props.row['prior-milli'] === null ? 'no prior counted' : `counted ${props.row['prior-milli']}`}{props.row['prior-label'] ? ` · ${props.row['prior-label']}` : ''}{props.row['prior-source'] ? ` · ${props.row['prior-source']}` : ''}</small>
  </li>;
}
