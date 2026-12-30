/** Ranking management and pair comparison page, owned by design/TECHNICAL.md section 6. */
import { createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { LensSwitch, Subject, VoiceMark } from './kit';
import type { AttitudeRow, Lens as KitLens } from './kit';
import { PriorRow, TierBoard } from './TierBoard';
import { bandText, fusedText, strengthText } from './standings';
import type { Standing } from './standings';
import demoCassette from '../public/demo-cassette.json';

type Result<T> = { ok: T } | { err: string };
type Watane = { call: (name: string, args: unknown) => Promise<Result<unknown>>; on: (handler: (event: { type: string }) => void) => void };
declare global { interface Window { watane: Watane } }
type Frame = { title: string; criterion: string; open: boolean; 'top-k': number; 'comparer-profiles': string[]; 'judge-profiles': string[]; 'judge-voices': string[]; 'muted-voices': string[]; archived: boolean };
type Ranking = { id: string; space: string; creator: string; frame: Frame; entries: number };
type Row = { subject: string; title: string; 'strength-milli': number; 'score-milli': number; comparisons: number; split: boolean; certainty: string };
type Entry = { subject: string; title: string; body: string; included: boolean };
type OwnRow = { subject: string; place: number; 'own-score-milli': number };
type Pair = { id: string; a: string; b: string; need: string; reason: string; priority: number };
type Inspection = { id: string; author: string; voice: string; subject: string; value: number[]; basis: string; state: string; source: string; seq: number };
type EntryInspections = { entry: string; rows: Inspection[] };
type Attribution = { id: string; 'stated-by': string; 'named-mod': string | null };
type ViewStamp = { mark: string; 'unreadable-kinds': string[] };
const emptyFrame = (): Frame => ({ title: '', criterion: '', open: true, 'top-k': 5, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false });
const split = (value: string) => value.split(',').map(part => part.trim()).filter(Boolean);
const text = (value: number[]) => new TextDecoder().decode(new Uint8Array(value));
const errorCode = (reason: unknown) => String(reason).replace(/^(?:(?:WataneError|Error): )+/, '');
const comparisonQuestion = (criterion: string) => {
  const phrase = criterion.trim().replace(/\s+\?$/, '?');
  return /^(?:which|what|who|when|where|why|how|is|are|does|do|should|can|will)\b/i.test(phrase) && phrase.endsWith('?')
    ? phrase : `Which is higher on ${phrase.replace(/\?+$/, '')}?`;
};
const friendlyError = (reason: unknown) => {
  const code = errorCode(reason);
  if (code === 'not_granted' || code === 'not_declared') return 'Approve ranking access on the Attitudes page, then try again.';
  if (code === 'self_state_not_granted') return "Ranking can't state as you yet. Allow it on Attitudes, then choose again.";
  if (code === 'prior_not_tiers') return 'Choose the tiers prior for this ranking first.';
  if (code === 'prior_not_stated') return 'Choose the stated priors prior for this ranking first.';
  if (code === 'invalid_prior') return 'The prior must be a whole number from 0 to 1000.';
  if (code === 'empty_label') return 'Give the prior a label.';
  if (code === 'too_many_page_calls') return 'Too many page calls. Try again shortly.';
  if (code === 'view_refresh_failed') return 'The view could not refresh.';
  if (code === 'save_storage_failed') return 'Not saved: storage was unavailable. Try again.';
  if (code === 'storage_failed' || code === 'state_unavailable') return 'The action could not finish because storage was unavailable. Try again.';
  if (code === 'invalid_subject') return 'Enter a subject ID from this space.';
  if (code === 'statement_missing') return 'That statement is no longer there.';
  if (code === 'invalid_response') return "The agent's answer was not a valid choice; nothing was saved.";
  if (code === 'refused') return 'The agent refused this comparison. Nothing was saved.';
  if (code === 'unavailable') return 'The agent is unavailable. Try this comparison later.';
  if (code === 'failed') return 'The agent failed to complete this comparison. Nothing was saved.';
  if (code === 'claim-held') return 'This pair is already being compared. Try again later.';
  if (code === 'session-limit') return 'Too many agent turns are active. Try again later.';
  if (code === 'role-not-in-frame') return 'This role is not in the ranking frame.';
  if (code === 'no-pair') return 'No pair is available for this comparison.';
  if (code === 'role_disabled') return 'Enable this role on the Attitudes page first.';
  if (code === 'not_creator') return "Only the ranking's creator can change this frame.";
  if (code === 'live_attitudes_present') return 'This space has live attitudes. On the Attitudes page, mark a demo space and replay the cassette there.';
  if (code === 'role_missing') return 'This role is unavailable. Check it on the Attitudes page.';
  return /^(?:TypeError|NetworkError|Failed to fetch|fetch failed)\b/i.test(code) || /^[a-z][a-z0-9_-]*$/.test(code) ? 'The action could not finish. Try again.' : code;
};
const accessMissing = (reason: unknown) => ['not_granted', 'not_declared', 'self_state_not_granted'].includes(errorCode(reason));
const saveRefusal = (reason: unknown) => { const message = friendlyError(reason); return message.startsWith('Not saved:') ? message : `Not saved: ${message}`; };
/** The short form of an id: the kind's last word and the number after the last colon (`pair 12`). */
export const shortSubject = (id: string) => {
  const cut = id.lastIndexOf(':');
  if (cut < 0) return id;
  const kind = id.slice(0, cut).split(/[^A-Za-z0-9]+/).filter(Boolean).at(-1);
  return kind ? `${kind} ${id.slice(cut + 1)}` : id;
};
/** A voice as a short label: `you`, the role and profile of an agent, or `ranking` for the mod itself. */
export const voiceLabel = (voice: string) => {
  if (voice === 'self') return 'you';
  if (!voice.startsWith('agent:')) return voice;
  if (voice.includes('/for:')) return `${voice.split('/for:')[1]}, agent`;
  const parts = voice.slice('agent:'.length).split('/');
  if (parts.length >= 4) return parts[2].endsWith(`-${parts[3]}`) ? parts[2] : `${parts[2]}-${parts[3]}`;
  return parts.at(-1) || voice;
};
const RoleVoice = (props: { author: string; voice: string }) =>
  <span class="kit-voice"><VoiceMark voice={props.voice} decorative /><span><strong>{props.author}</strong><small>Agent voice · {voiceLabel(props.voice)}</small></span></span>;
/** The installed owner is carried by a ranking subject id returned by this mod. */
export const rankingOwner = (id: string) => id.match(/^(.+)#subject\.ranking:/)?.[1] ?? '';
/** Bind only the ranking-owned fields in the shipped cassette template. */
export const boundDemoCassette = (pair: string) => {
  const owner = pair.match(/^(.+)#subject\.pair:/)?.[1];
  if (!owner) throw new Error('invalid_demo_pair');
  return { ...demoCassette, identity: owner, subject: { ...demoCassette.subject, kind: `${owner}#subject.pair` } };
};
/** Inspection has no kind field, so infer ranking's kind from its value (Attitudes TECHNICAL 6). */
export const attitudeKind = (row: Inspection, kindPrefix: string) => {
  if (!kindPrefix) return null;
  const value = text(row.value);
  if (value === 'in' || value === 'out') return `${kindPrefix}pin`;
  if (['a', 'b', 'equal'].includes(value)) return `${kindPrefix}prefer`;
  if (/^[SA-F]$/.test(value)) return `${kindPrefix}tier`;
  try { if (typeof JSON.parse(value).per_mille === 'number') return `${kindPrefix}prior`; } catch { /* another value */ }
  return null;
};
export const attitudesLink = (space: string, subject: string, kind: string) => {
  const url = new URL(location.href);
  url.hostname = 'attitudes.localhost';
  url.pathname = '/';
  url.search = new URLSearchParams({ space, subject, kind }).toString();
  url.hash = '';
  return url.href;
};
const attitudesApprovalLink = (space: string) => {
  const url = new URL(location.href);
  url.hostname = 'attitudes.localhost';
  url.pathname = '/';
  url.search = new URLSearchParams({ space }).toString();
  url.hash = '';
  return url.href;
};
const canRetract = (row: Inspection, kindPrefix: string) => row.author === 'self' && row.voice === 'self' && row.state === 'stated' && !!attitudeKind(row, kindPrefix);
/** The kit's attitude table, but each voice reads its short label; the kit's AuthorVoice prints the full id (#20, #13). */
function VoiceTable(props: { rows: (AttitudeRow & { voiceLabel: string; retractHref?: string; retractLabel?: string })[] }) {
  return <div class="kit-table-scroll"><table><caption>Attitudes</caption><thead><tr><th>Subject and action</th><th>Author and voice</th><th>Basis</th><th>State</th><th>Provenance</th><th>History</th></tr></thead><tbody><For each={props.rows}>{row => <tr><td class="inspection-subject">{row.subject}<Show when={row.retractHref}>{href => <a class="retract-link quiet" href={href()} aria-label={row.retractLabel}>Retract</a>}</Show></td><td><span class="kit-voice"><VoiceMark voice={row.voice} decorative /><span><strong>{row.author}</strong><small>{row.voice.startsWith('agent:') ? 'Agent voice' : 'Person'} · {row.voiceLabel}</small></span></span></td><td>{row.basis}</td><td>{row.state}</td><td>{row.provenance}</td><td>{row.history ?? '—'}</td></tr>}</For></tbody></table></div>;
}
/** The last body line when it is an http(s) link, apart from the rest of the body. */
const splitBody = (body: string) => {
  const lines = body.split('\n');
  const last = lines.at(-1)?.trim() ?? '';
  return /^https?:\/\//.test(last) ? { text: lines.slice(0, -1).join('\n'), link: last } : { text: body, link: '' };
};
async function call<T>(name: string, args: unknown): Promise<T> {
  const result = await window.watane.call(name, args);
  if ('err' in result) throw new Error(result.err);
  return result.ok as T;
}
const toLens = (value: KitLens) => ({ voices: value.voices === 'both' ? [] : [value.voices], basis: value.basis === 'opinion' ? 'opinions' : value.basis === 'assessment' ? 'assessments' : 'both', weights: [] });
const isFullLens = (value: KitLens) => value.voices === 'both' && value.basis === 'both';

export default function App() {
  const [space, setSpace] = createSignal(new URLSearchParams(location.search).get('space') ?? 'default');
  const [rankings, setRankings] = createSignal<Ranking[]>([]);
  const [selected, setSelected] = createSignal<string | null>(null);
  const rankingKind = () => { const id = selected(); const owner = id ? rankingOwner(id) : ''; return owner ? `${owner}#ranking.` : ''; };
  const kindOf = (row: Inspection) => attitudeKind(row, rankingKind());
  const retractable = (row: Inspection) => canRetract(row, rankingKind());
  const [roleVoices, setRoleVoices] = createSignal<Record<string, string>>({});
  const [cassetteHref, setCassetteHref] = createSignal('');
  const [draftFrame, setDraftFrame] = createSignal<Frame>(emptyFrame());
  const [newFrame, setNewFrame] = createSignal<Frame>(emptyFrame());
  const [lens, setLens] = createSignal<KitLens>({ voices: 'both', basis: 'both' });
  const [entries, setEntries] = createSignal<Entry[]>([]);
  const [top, setTop] = createSignal<Row[]>([]);
  const [own, setOwn] = createSignal<OwnRow[]>([]);
  const [standings, setStandings] = createSignal<Standing[]>([]);
  const [expanded, setExpanded] = createSignal<string | null>(null);
  const [movement, setMovement] = createSignal<Record<string, string>>({});
  const [leaving, setLeaving] = createSignal<{row: Standing; top: number}[]>([]);
  const [inspectionLoaded, setInspectionLoaded] = createSignal(false);
  const [inspectionError, setInspectionError] = createSignal('');
  let leaveTimer: ReturnType<typeof setTimeout> | undefined;
  let movementTimer: ReturnType<typeof setTimeout> | undefined;
  const authors = () => [...new Set(standings().flatMap(row => row.places.filter(place => place.place > 0).map(place => place.voice)))];
  const authorOrder = (voice: string) => standings().filter(row => row.places.some(place => place.voice === voice && place.place > 0)).sort((a,b) => (a.places.find(place => place.voice === voice)?.place ?? 0) - (b.places.find(place => place.voice === voice)?.place ?? 0));
  const previousOrder = (index: number) => index === 0 ? standings() : authorOrder(authors()[index - 1]);
  /** The tier board and stated-prior rows edit the participant's own input, so they read every voice, whatever the lens. */
  const [board, setBoard] = createSignal<Standing[]>([]);
  const [prior, setPrior] = createSignal('none');
  const [pair, setPair] = createSignal<Pair | null>(null);
  const [reviews, setReviews] = createSignal<Pair[]>([]);
  const [reviewAttitudes, setReviewAttitudes] = createSignal<Record<string, Inspection[]>>({});
  const [inspection, setInspection] = createSignal<Inspection[]>([]);
  const [pending, setPending] = createSignal<Inspection[]>([]);
  const [itemAttitudes, setItemAttitudes] = createSignal<Record<string, Inspection[]>>({});
  const [inspectTarget, setInspectTarget] = createSignal('');
  const [pairTarget, setPairTarget] = createSignal('');
  const [title, setTitle] = createSignal('');
  const [body, setBody] = createSignal('');
  const [link, setLink] = createSignal('');
  const [existing, setExisting] = createSignal('');
  const [error, setError] = createSignal('');
  const [notice, setNotice] = createSignal('');
  const [noticeAt, setNoticeAt] = createSignal<{ kind: string; subject: string } | null>(null);
  type ActionRefusal = { kind: string; subject: string; message: string; access?: boolean; readWasMissing?: boolean; readKind?: string };
  const [actionError, setActionErrorValue] = createSignal<ActionRefusal | null>(null);
  let observedUnreadableKinds: string[] = [];
  const setActionError = (value: Omit<ActionRefusal, 'readWasMissing'> | null) => setActionErrorValue(value
    ? { ...value, readWasMissing: !!value.access && observedUnreadableKinds.includes(`${rankingKind()}${value.readKind ?? value.kind}`) }
    : null);
  const [retractReady, setRetractReady] = createSignal(true);
  const [heldPairHeight, setHeldPairHeight] = createSignal(0);
  let pairArea!: HTMLDivElement;
  let retractTimer: ReturnType<typeof setTimeout> | undefined;
  let pinNoticeTimer: ReturnType<typeof setTimeout> | undefined;
  let settledPinNotice: string | null = null;
  let hoveredPinNotice: string | null = null;
  onCleanup(() => { clearTimeout(retractTimer); clearTimeout(pinNoticeTimer); });
  const [lastStatement, setLastStatement] = createSignal<{ ranking: string; a: string; b: string | null; kind: string; choice?: 'a' | 'b' | 'equal' } | null>(null);
  const [attributions, setAttributions] = createSignal<Record<string, Attribution>>({});
  const [agentVoices, setAgentVoices] = createSignal<string[]>([]);
  const [savedPins, setSavedPins] = createSignal<Record<string, boolean>>({});
  const offeredAgentVoices = () => [...new Set([
    ...agentVoices(),
    ...(current()?.frame['judge-voices'] ?? []),
    ...(current()?.frame['muted-voices'] ?? []),
  ])].filter(voice => voice.startsWith(`agent:${rankingOwner(selected() ?? '')}/for:`)).sort();
  const dirtyFrame = new Set<keyof Frame>();
  const requestedAttributions = new Set<string>();
  const pendingAttributions = new Set<string>();
  const [busy, setBusy] = createSignal(false);
  const [savingChoice, setSavingChoice] = createSignal<'a' | 'b' | 'equal' | null>(null);
  const [saving, setSaving] = createSignal(false);
  const [pinPending, setPinPending] = createSignal<string | null>(null);
  const [priorGrantLost, setPriorGrantLost] = createSignal(false);
  /** Pairs the page has received, and the subject each draft id the page made stands for. */
  const [knownPairs, setKnownPairs] = createSignal<Record<string, Pair>>({});
  const [answeredPairIds, setAnsweredPairIds] = createSignal<string[]>([]);
  const [pairInspectNote, setPairInspectNote] = createSignal('');
  const remember = (pairs: Pair[]) => { if (pairs.length) setKnownPairs({ ...knownPairs(), ...Object.fromEntries(pairs.map(item => [item.id, item])) }); };
  const entryTitle = (id: string) => entries().find(row => row.subject === id)?.title ?? shortSubject(id);
  const subjectLabel = (row: Inspection, inspectedEntry?: string) => {
    if (['pin', 'tier', 'prior'].includes(kindOf(row)?.split('.').at(-1) ?? '')) {
      const entry = inspectedEntry && entries().some(item => item.subject === inspectedEntry)
        ? inspectedEntry
        : Object.entries(itemAttitudes()).find(([, rows]) => Array.isArray(rows) && rows.some(item => item.id === row.id && item.subject === row.subject))?.[0];
      if (entry) return entryTitle(entry);
    }
    for (const id of [row.subject, row.id]) {
      const subject = id;
      const item = knownPairs()[subject];
      if (item) return `${entryTitle(item.a)} vs ${entryTitle(item.b)}`;
      const found = entries().find(entry => entry.subject === subject);
      if (found) return found.title;
    }
    return shortSubject(row.subject);
  };
  const valueLabel = (row: Inspection) => {
    const raw = text(row.value);
    if (raw === 'in') return 'pin';
    if (raw === 'out') return 'unpin';
    const item = knownPairs()[row.subject] ?? knownPairs()[row.id];
    if (raw === 'equal') return 'equal';
    if (raw === 'a' || raw === 'b') return item ? entryTitle(raw === 'a' ? item.a : item.b) : raw.toUpperCase();
    if (/^[SA-F]$/.test(raw)) return `tier ${raw}`;
    try {
      const prior = JSON.parse(raw) as { per_mille?: number; label?: string };
      if (typeof prior.per_mille === 'number') return `prior ${(prior.per_mille / 1000).toFixed(3)}${prior.label ? ` · ${prior.label}` : ''}`;
    } catch { /* not a prior */ }
    return raw;
  };
  /** Keep every queued blind pair private until this person has answered it. */
  const cardPairIsPrivate = (subject: string) =>
    !(knownPairs()[subject]?.need === 'review' && knownPairs()[subject]?.reason === 'relation') &&
    !!knownPairs()[subject] &&
    !answeredPairIds().includes(subject) &&
    !pending().some(row => row.author === 'self' && row.voice === 'self' && row.subject === subject && ['a','b','equal'].includes(text(row.value)));
  const retractForItem = (item: string, kind: string) => {
    const attitude = itemAttitudes()[item]?.find(row => retractable(row) && kindOf(row) === `${rankingKind()}${kind}`);
    return attitude ? attitudesLink(current()?.space ?? space(), attitude.subject, `${rankingKind()}${kind}`) : undefined;
  };
  const personPin = (row: Inspection) => row.voice === 'self' && !row.author.startsWith('agent:') && row.state === 'stated' && kindOf(row) === `${rankingKind()}pin` && text(row.value) === 'in';
  const ownPinned = (item: string) => savedPins()[item] ?? (itemAttitudes()[item]?.some(row => row.author === 'self' && personPin(row)) ?? false);
  const otherPinned = (item: string) => itemAttitudes()[item]?.some(row => row.author !== 'self' && personPin(row)) ?? false;
  const pinMarked = (item: string) => ownPinned(item) || otherPinned(item);
  const ownPrior = (item: string) => {
    const row = itemAttitudes()[item]?.find(row => retractable(row) && kindOf(row) === `${rankingKind()}prior`);
    if (!row) return { perMille: '', label: '' };
    try {
      const value = JSON.parse(text(row.value)) as { per_mille?: number; label?: string };
      return { perMille: typeof value.per_mille === 'number' ? String(value.per_mille) : '', label: value.label ?? '' };
    } catch { return { perMille: '', label: '' }; }
  };
  const reviewStatement = (question: Pair) => reviewAttitudes()[question.id]?.find(row => row.author === 'self' && row.voice === 'self' && row.state === 'stated' && ['a', 'b'].includes(text(row.value)));
  const reviewTitle = (question: Pair) => question.reason === 'pin'
    ? ownPinned(question.a) || ownPinned(question.b)
      ? `Your pin on ${entryTitle(ownPinned(question.a) ? question.a : question.b)} against ${entryTitle(ownPinned(question.a) ? question.b : question.a)} disagrees with the agents' order.`
      : `Your pin between ${entryTitle(question.a)} and ${entryTitle(question.b)} disagrees with the agents' order.`
    : reviewStatement(question)
      ? `Your preference for ${entryTitle(text(reviewStatement(question)!.value) === 'b' ? question.b : question.a)} over ${entryTitle(text(reviewStatement(question)!.value) === 'b' ? question.a : question.b)} disagrees with the agents' order.`
      : `Your preference between ${entryTitle(question.a)} and ${entryTitle(question.b)} disagrees with the agents' order.`;
  const reviewHref = (question: Pair) => question.reason === 'pin'
    ? retractForItem(ownPinned(question.a) ? question.a : question.b, 'pin')
    : reviewStatement(question) ? attitudesLink(current()?.space ?? space(), question.id, `${rankingKind()}prefer`) : undefined;
  const tableRows = (rows: Inspection[], inspectedEntry?: string) => rows.filter(row => !cardPairIsPrivate(row.subject))
    .map(row => { const attribution = attributions()[row.id]; const who = attribution?.['named-mod']; const by = attribution?.['stated-by'];
      const source = [row.source, who ? row.voice === 'self' ? `You, through ${who}` : `${who}, agent` : '', by ? `stated by ${by}` : ''].filter(Boolean).join(' · ');
      return { subject: subjectLabel(row, inspectedEntry), author: voiceLabel(row.author), voice: row.voice, voiceLabel: voiceLabel(row.voice), basis: row.basis, state: row.state, provenance: `${source} · ${valueLabel(row)}`, retractHref: retractable(row) ? attitudesLink(current()?.space ?? space(), row.subject, kindOf(row)!) : undefined, retractLabel: retractable(row) ? `Retract your ${kindOf(row)?.endsWith('.prefer') ? 'preference' : kindOf(row)?.split('.').at(-1)} for ${subjectLabel(row, inspectedEntry)} on Attitudes` : undefined }; });
  /** Counts answers, so a refresh that began before one cannot bring the answered pair back. */
  let answerGen = 0;
  let refreshTask: Promise<void> | null = null;
  let refreshQueued = false;
  let answering = false;
  let choiceInFlight = false;
  let choiceRefreshPending = false;
  let eventBeforeChoiceReply = false;
  let deferredChoiceEvent = false;
  let observedVersion: string | null = null;
  const boardMark = (mark: string) => mark.split(':').at(-1);
  let eventCheckTask: Promise<void> | null = null;
  let checkQueued = false;
  let refreshReadChanged = false;
  const scheduleEventRefresh = () => {
    if (choiceInFlight) { eventBeforeChoiceReply = true; return; }
    if (choiceRefreshPending) { deferredChoiceEvent = true; return; }
    if (refreshTask || observedVersion === null || !selected()) { void refresh().then(() => { if (inspectTarget()) void inspect(inspectTarget(), true); }).catch(reason => setError(friendlyError(reason))); return; }
    if (eventCheckTask) { checkQueued = true; return; }
    eventCheckTask = (async () => {
      await Promise.resolve();
      checkQueued = false;
      do {
        checkQueued = false;
        try {
          const id = selected();
          const version = await call<ViewStamp>('api.view-version', { ranking: id });
          if (id !== selected() || version.mark !== observedVersion) {
            if (id === selected() && observedVersion !== null && boardMark(version.mark) === boardMark(observedVersion)) {
              const list = await call<Ranking[]>('api.list', { space: space() });
              if (id === selected()) { setRankings(list); observedVersion = version.mark; }
            } else {
              await refresh();
              if (inspectTarget()) await inspect(inspectTarget(), true);
            }
          }
        } catch (reason) { await refresh().then(() => { if (inspectTarget()) void inspect(inspectTarget(), true); }).catch(() => setError(friendlyError(reason))); }
      } while (checkQueued);
    })().finally(() => { eventCheckTask = null; });
  };
  const flushChoiceEvent = () => {
    if (deferredChoiceEvent) { deferredChoiceEvent = false; if (refreshReadChanged) { void refresh().then(() => { if (inspectTarget()) void inspect(inspectTarget(), true); }).catch(reason => setError(friendlyError(reason))); } else scheduleEventRefresh(); }
  };
  const waiting = () => pending().filter(row => ['a', 'b', 'equal'].includes(text(row.value))).length;
  const loadAttributions = async (ranking: string, rows: Inspection[]) => {
    const ids = [...new Set(rows.filter(row => row?.id && !attributions()[row.id] && !requestedAttributions.has(row.id) && !pendingAttributions.has(row.id)).map(row => row.id))];
    const batches = Array.from({ length: Math.ceil(ids.length / 1024) }, (_, index) => ids.slice(index * 1024, (index + 1) * 1024));
    if (!batches.length) return;
    ids.forEach(id => pendingAttributions.add(id));
    const results = await Promise.allSettled(batches.map(batch => call<Attribution[]>('api.attributions', { ranking, ids: batch })));
    ids.forEach(id => pendingAttributions.delete(id));
    if (selected() !== ranking) return;
    results.forEach((result, index) => { if (result.status === 'fulfilled') batches[index].forEach(id => requestedAttributions.add(id)); });
    const found = results.flatMap(result => result.status === 'fulfilled' && Array.isArray(result.value) ? result.value.filter(row => row?.id) : []);
    setAttributions(current => ({ ...current, ...Object.fromEntries(found.map(row => [row.id, row])) }));
  };
  /** Place numbers count only the placed rows; an unplaced row shows an en dash. */
  const placeOf = (index: number) => standings()[index]['fused-milli'] === null ? '–' : String(standings().slice(0, index + 1).filter(row => row['fused-milli'] !== null).length);
  const current = () => rankings().find(row => row.id === selected());
  const run = async (action: () => Promise<void>) => { clearTimeout(pinNoticeTimer); settledPinNotice = null; hoveredPinNotice = null; setBusy(true); setError(''); setActionError(null); setNotice(''); setNoticeAt(null); setHeldPairHeight(0); try { await action(); } catch (reason) { setError(friendlyError(reason)); } finally { setBusy(false); } };
  const read = async (action: () => Promise<void>) => { setBusy(true); try { await action(); } catch (reason) { setError(friendlyError(reason)); } finally { setBusy(false); } };
  const restoreActionFocus = (used: Element | null, replacement: () => HTMLElement | null) => {
    if (used instanceof HTMLButtonElement) (used.isConnected ? used : replacement())?.focus({ preventScroll: true });
  };
  const entryControl = (rows: string, subject: string, button: string) =>
    Array.from(document.querySelectorAll<HTMLElement>(rows)).find(row => row.dataset.subject === subject || row.dataset.ladderSubject === subject)?.querySelector<HTMLButtonElement>(button) ?? null;
  const watchUserMove = () => {
    let moved = false;
    const mark = () => { moved = true; };
    const types = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    for (const type of types) window.addEventListener(type, mark, true);
    return () => { for (const type of types) window.removeEventListener(type, mark, true); return moved; };
  };
  const revealActionNotice = (kind: string, subject: string, pressed: DOMRect | null = null) => {
    let stopped = false;
    let revealedOnce = false;
    let ownScrollY: number | null = null;
    let timer: ReturnType<typeof setTimeout>;
    const cleanup = () => {
      for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown', 'scroll']) window.removeEventListener(type, cancel, true);
    };
    const cancel = (event: Event) => {
      if (event.type === 'scroll' && !revealedOnce) return;
      if (event.type === 'scroll' && ownScrollY !== null && Math.abs(window.scrollY - ownScrollY) < 1) { ownScrollY = null; return; }
      stopped = true; clearTimeout(timer); cleanup();
    };
    for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown', 'scroll']) window.addEventListener(type, cancel, true);
    const reveal = () => {
      if (!stopped && noticeAt()?.kind === kind && noticeAt()?.subject === subject) {
        const note = document.querySelector<HTMLElement>('.notice[role="status"]');
        if (note) {
          const box = note.getBoundingClientRect();
          if (!box.width && !box.height) return;
          const delta = box.top < 4 ? box.top - 4 : box.bottom > innerHeight - 4 ? box.bottom - innerHeight + 4 : 0;
          const retract = note.querySelector('button')?.getBoundingClientRect();
          if (pressed && retract && delta && retract.left < pressed.right && retract.right > pressed.left && retract.top - delta < pressed.bottom && retract.bottom - delta > pressed.top) return;
          if (delta) {
            window.scrollBy(0, delta);
            ownScrollY = window.scrollY;
          }
        }
      }
    };
    requestAnimationFrame(() => { reveal(); revealedOnce = true; });
    timer = setTimeout(() => { reveal(); cleanup(); }, 470);
  };
  const revealComparisonLine = (subject: string, pressed: DOMRect | null, saved = false) => {
    requestAnimationFrame(() => {
      if (saved ? noticeAt()?.kind !== 'prefer' || noticeAt()?.subject !== subject || notice() !== 'Saved; the view could not refresh.' : actionError()?.kind !== 'prefer' || actionError()?.subject !== subject) return;
      const note = document.querySelector<HTMLElement>(saved ? '.comparison-feedback > .notice[role="status"]' : '.comparison-feedback > .error[role="alert"]');
      if (!note) return;
      const box = note.getBoundingClientRect();
      let delta = box.bottom > innerHeight - 8 ? box.bottom - innerHeight + 8 : box.top < 8 ? box.top - 8 : 0;
      if (!delta) return;
      if (pressed && box.top - delta < pressed.bottom && box.bottom - delta > pressed.top) {
        delta = box.bottom - pressed.top + 8;
      }
      if (box.top - delta < 8) return;
      window.scrollBy(0, delta);
    });
  };
  const pinSuccessNotice = (subject: string) => noticeAt()?.kind === 'pin' && noticeAt()?.subject === subject
    && ['Counted.', 'Unpinned.', 'Retracted.'].includes(notice());
  const finishPinNotice = (subject: string) => {
    if (settledPinNotice !== subject || !pinSuccessNotice(subject)) return;
    const row = Array.from(document.querySelectorAll<HTMLElement>('[data-ladder-subject]')).find(node => node.dataset.ladderSubject === subject);
    const note = row?.querySelector<HTMLElement>('.standing-metrics > .notice');
    if (hoveredPinNotice === subject || (note && note.contains(document.activeElement))) {
      clearTimeout(pinNoticeTimer);
      pinNoticeTimer = setTimeout(() => finishPinNotice(subject), 150);
      return;
    }
    settledPinNotice = null; setNotice(''); setNoticeAt(null);
  };
  const startPinNoticeExpiry = (subject: string) => {
    if (!pinSuccessNotice(subject)) return;
    clearTimeout(pinNoticeTimer); settledPinNotice = subject;
    pinNoticeTimer = setTimeout(() => finishPinNotice(subject), 4000);
  };
  const standingFigures = (row: Standing) => JSON.stringify([
    row['fused-milli'], row['strength-milli'], row['tier-label'], row['prior-milli'],
    row.comparisons, row['low-milli'], row['high-milli'], row.certainty, row.split,
  ]);
  const stateChoice = async (name: string, args: unknown, a: string, b: string | null, kind: string, choice?: 'a' | 'b' | 'equal') => {
    choiceInFlight = true;
    try { await call<string>(name, args); }
    catch (reason) { choiceInFlight = false; deferredChoiceEvent ||= eventBeforeChoiceReply; eventBeforeChoiceReply = false; flushChoiceEvent(); throw ['storage_failed', 'state_unavailable'].includes(errorCode(reason)) ? new Error('save_storage_failed') : reason; }
    choiceInFlight = false;
    choiceRefreshPending = true;
    clearTimeout(retractTimer);
    setRetractReady(false);
    if (selected()) setLastStatement({ ranking: selected()!, a, b, kind, choice });
    setNoticeAt({ kind, subject: a }); setNotice('Counted.');
  };
  const retract = (statement: { ranking: string; a: string; b: string | null; kind: string }) => { const used = document.activeElement; if (busy() || (notice() === 'Counted.' && !retractReady() && lastStatement()?.kind === statement.kind && lastStatement()?.a === statement.a)) return Promise.resolve(); const moved = watchUserMove(); return run(async () => { try {
    try { await call('api.retract-as', { ranking: statement.ranking, a: statement.a, b: statement.b, kind: statement.kind, voice: 'self' }); }
    catch (reason) {
      if (errorCode(reason) !== 'statement_missing') throw reason;
      setLastStatement(null); setNoticeAt({ kind: statement.kind, subject: statement.a }); setNotice(friendlyError(reason)); await refresh(); return;
    }
    setLastStatement(null); setNoticeAt({ kind: statement.kind, subject: statement.a }); setNotice('Retracted.'); await refresh();
    if (statement.kind === 'pin') { startPinNoticeExpiry(statement.a); restoreActionFocus(used, () => entryControl('[data-ladder-subject]', statement.a, '.pin-action')); }
    if (statement.kind !== 'prefer' && !moved()) revealActionNotice(statement.kind, statement.a);
  } finally { moved(); } }); };
  const comparisonNoticeText = () => {
    const statement = lastStatement();
    if (!statement) return notice();
    return statement.choice === 'equal'
      ? `Counted: ${entryTitle(statement.a)} and ${entryTitle(statement.b ?? '')} are equal.`
      : `Counted: ${entryTitle(statement.choice === 'b' ? statement.b ?? '' : statement.a)} over ${entryTitle(statement.choice === 'b' ? statement.a : statement.b ?? '')}.`;
  };
  const localNotice = (kind: string, subject?: string) => <Show when={notice() && noticeAt()?.kind === kind && (subject === undefined || noticeAt()?.subject === subject)}><p role="status" class="notice" onPointerEnter={event => { if (kind === 'pin' && event.pointerType === 'mouse') hoveredPinNotice = subject ?? null; }} onPointerLeave={event => { if (kind === 'pin' && event.pointerType === 'mouse' && hoveredPinNotice === subject) hoveredPinNotice = null; }}>{kind === 'prefer' && notice() === 'Counted.' && lastStatement() ? <span class="comparison-result">{comparisonNoticeText()}</span> : notice()} <Show when={kind === 'prefer' && notice() !== 'Counted.' ? lastStatement() : null}>{statement => <span> {entryTitle(statement().a)} vs {entryTitle(statement().b ?? '')}.</span>}</Show> <Show when={notice() === 'Counted.' ? lastStatement() : null}>{statement => <button class="quiet" aria-label={statement().kind === 'prefer' ? `Retract your comparison of ${entryTitle(statement().a)} and ${entryTitle(statement().b ?? '')}` : `Retract your ${statement().kind} for ${entryTitle(statement().a)}`} aria-disabled={busy() || !retractReady()} onClick={() => void retract(statement())}>Retract</button>}</Show></p></Show>;
  const retractItem = (subject: string, kind: string) => {
    if (selected()) void retract({ ranking: selected()!, a: subject, b: null, kind });
  };
  const refreshOnce = async () => {
    const requestId = selected();
    const requestSpace = space();
    const requestLens = lens();
    const gen = answerGen;
    const [versionBefore, list] = await Promise.all([
      requestId ? call<ViewStamp>('api.view-version', { ranking: requestId }).catch(() => null) : Promise.resolve(null),
      call<Ranking[]>('api.list', { space: requestSpace }),
    ]);
    if (requestId !== selected() || requestSpace !== space()) return;
    setRankings(list);
    const id = selected();
    if (!id || !list.some(row => row.id === id)) { setSelected(null); setTop([]); setStandings([]); setBoard([]); setPair(null); return; }
    const selectedRow = list.find(row => row.id === id)!;
    const enabledRoles = [
      ...selectedRow.frame['comparer-profiles'].map(profile => [`comparer-${profile}`, profile] as const),
      ...selectedRow.frame['judge-profiles'].map(profile => [`judge-${profile}`, profile] as const),
    ];
    setDraftFrame(current => ({ ...selectedRow.frame, ...Object.fromEntries([...dirtyFrame].map(key => [key, current[key]])) }));
    const params = { ranking: id, lens: toLens(requestLens) };
    const [entryRows, topRows, ownRows, initialPairs, drafts, standingRows, chosen, mine, voices, grouped, roleEntries] = await Promise.all([
      call<Entry[]>('api.entries', { ranking: id }),
      call<Row[]>('api.top', { ...params, k: selectedRow.frame['top-k'] }),
      call<OwnRow[]>('api.own', { ...params, author: 'self' }),
      call<Pair[]>('api.next-pairs', { ...params, taker: 'self', count: 5 }),
      call<Inspection[]>('api.pending-drafts', { ranking: id }),
      call<Standing[]>('api.standings', { ...params, k: selectedRow.frame['top-k'] }),
      call<string>('api.chosen-prior', { ranking: id }),
      call<Inspection[]>('api.inspect', { ranking: id, target: 'self', lens: toLens({ voices: 'both', basis: 'both' }) }).catch(() => []),
      call<string[]>('api.agent-voices', { ranking: id }).catch(() => []),
      call<EntryInspections[]>('api.entry-inspections', { ranking: id, lens: toLens({ voices: 'both', basis: 'both' }) }).catch(() => { throw new Error('view_refresh_failed'); }),
      Promise.all(enabledRoles.map(([role, profile]) =>
        call<string>('api.role-voice', { ranking: id, role, profile })
          .then(voice => [role, voice] as const, () => null))),
    ]);
    let pairs = initialPairs;
    let pairCount = 5;
    while (pairs.length === pairCount && pairs.every(item => item.need === 'review') && pairCount < 80) {
      pairCount = Math.min(pairCount * 2, 80);
      pairs = await call<Pair[]>('api.next-pairs', { ...params, taker: 'self', count: pairCount });
    }
    const boardRows = isFullLens(requestLens) || !chosen || chosen === 'none' ? standingRows
      : await call<Standing[]>('api.standings', { ranking: id, lens: toLens({ voices: 'both', basis: 'both' }), k: selectedRow.frame['top-k'] });
    const version = await call<ViewStamp>('api.view-version', { ranking: id }).catch(() => null);
    if (!Array.isArray(grouped)) throw new Error('view_refresh_failed');
    const groups = new Map(grouped.map(group => [group.entry, group.rows]));
    const byItem: Array<readonly [string, Inspection[]]> = entryRows.map(entry => [entry.subject, groups.get(entry.subject) ?? itemAttitudes()[entry.subject] ?? []] as const);
    const byReview = await Promise.all(pairs.filter(item => item.need === 'review' && item.reason === 'relation').map(async item => [item.id, await call<Inspection[]>('api.inspect', { ranking: id, target: item.id, lens: params.lens }).catch(() => [])] as const));
    if (id !== selected() || requestSpace !== space() || requestLens !== lens()) return;
    setRoleVoices(Object.fromEntries(roleEntries.flatMap(entry => entry && typeof entry[1] === 'string' ? [entry] : [])));
    setAgentVoices(Array.isArray(voices) ? voices : []);
    setItemAttitudes(Object.fromEntries(byItem));
    setSavedPins({});
    if (version && Array.isArray(version['unreadable-kinds'])) {
      const refusal = actionError();
      const unreadable = !!refusal?.access && version['unreadable-kinds'].includes(`${rankingKind()}${refusal.readKind ?? refusal.kind}`);
      if (refusal?.access && refusal.readWasMissing && !unreadable) setActionError(null);
      else if (refusal && unreadable && !refusal.readWasMissing) setActionErrorValue({ ...refusal, readWasMissing: true });
      observedUnreadableKinds = version['unreadable-kinds'];
    }
    const recovered = notice() === 'Saved; the view could not refresh.' && lastStatement() && noticeAt()?.kind === lastStatement()!.kind && byItem.some(([subject, rows]) => subject === lastStatement()!.a && rows.some(row => row.author === 'self' && row.voice === 'self' && row.state === 'stated' && kindOf(row)?.endsWith(`.${lastStatement()!.kind}`)));
    if (recovered) setNotice('Counted.');
    setReviewAttitudes(Object.fromEntries(byReview));
    const previous = standings();
    const oldPlaces = new Map(previous.map((row, i) => [row.subject, i]));
    const ladder = document.querySelector<HTMLElement>('.ladder-wrap');
    const ladderTop = ladder?.getBoundingClientRect().top ?? 0;
    const oldRects = new Map(Array.from(document.querySelectorAll<HTMLElement>('[data-ladder-subject]')).map(node => [node.dataset.ladderSubject, node.getBoundingClientRect()]));
    const next = standingRows ?? [];
    const removed = previous.filter(row => !next.some(item => item.subject === row.subject));
    if (removed.length) {
      setLeaving(removed.map(row => ({row, top:(oldRects.get(row.subject)?.top ?? 0)-ladderTop})));
      clearTimeout(leaveTimer); leaveTimer = setTimeout(() => setLeaving([]), 250);
    }
    setEntries(entryRows); setTop(topRows); setOwn(ownRows); setPending(drafts);
    void loadAttributions(id, [...(mine ?? []), ...(drafts ?? []), ...byItem.flatMap(([, rows]) => rows), ...byReview.flatMap(([, rows]) => rows), ...inspection()]);
    setAnsweredPairIds(ids => [...new Set([...ids, ...(mine ?? []).filter(row => row.author === 'self' && row.voice === 'self' && ['a', 'b', 'equal'].includes(text(row.value))).map(row => row.subject)])]);
    const changed = JSON.stringify(previous) !== JSON.stringify(next);
    if (changed) setStandings(next);
    if (recovered && noticeAt()?.kind === 'pin') startPinNoticeExpiry(noticeAt()!.subject);
    if (settledPinNotice && pinSuccessNotice(settledPinNotice)) {
      const before = previous.find(row => row.subject === settledPinNotice);
      const after = next.find(row => row.subject === settledPinNotice);
      if (!before || !after || standingFigures(before) !== standingFigures(after)) finishPinNotice(settledPinNotice);
    }
    const shifts: Record<string,string> = {};
    next.forEach((row, i) => { const before = oldPlaces.get(row.subject); if (before !== undefined && before !== i) shifts[row.subject] = `${i < before ? 'Up' : 'Down'} ${Math.abs(i-before)}`; });
    if (Object.keys(shifts).length) {
      setMovement({...movement(), ...shifts}); clearTimeout(movementTimer);
      movementTimer = setTimeout(() => setMovement({}), 1500);
    }
    if (changed) requestAnimationFrame(() => { if (typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; document.querySelectorAll<HTMLElement>('[data-ladder-subject]').forEach(node => { const old = oldRects.get(node.dataset.ladderSubject); if (!old) { node.animate?.([{opacity:0},{opacity:1}], {duration:250}); return; } const delta = old.top - node.getBoundingClientRect().top; if (delta) node.animate?.([{transform:`translateY(${delta}px)`},{transform:'translateY(0)'}], {duration:450,easing:'ease-out'}); }); }); setBoard(boardRows ?? []); const kinds = version?.['unreadable-kinds']; const lost = !!chosen && chosen !== 'none' && (Array.isArray(kinds) ? kinds.includes(`${rankingKind()}${chosen === 'tiers' ? 'tier' : 'prior'}`) : priorGrantLost()); setPrior(lost ? 'none' : chosen || 'none'); setPriorGrantLost(lost);
    observedVersion = typeof versionBefore?.mark === 'string' && typeof version?.mark === 'string' && versionBefore.mark === version.mark ? version.mark : null;
    refreshReadChanged = typeof versionBefore?.mark === 'string' && typeof version?.mark === 'string' && versionBefore.mark !== version.mark;
    remember(pairs);
    setReviews(pairs.filter(item => item.need === 'review'));
    if (!answering && gen === answerGen) setPair(pairs.find(item => item.need !== 'review') ?? null);
  };
  const refresh = (): Promise<void> => {
    if (refreshTask) { refreshQueued = true; return refreshTask; }
    refreshTask = (async () => {
      let retried = false;
      do {
        refreshQueued = false;
        const attemptedLens = lens();
        try { await refreshOnce(); if (refreshReadChanged && !retried) { retried = true; refreshQueued = true; } }
        catch (reason) {
          if (attemptedLens !== lens()) { refreshQueued = true; continue; }
          const indexConflict = reason instanceof Error && 'code' in reason && reason.code === 'conflict';
          if (retried || (!refreshQueued && !indexConflict)) throw ['storage_failed', 'state_unavailable'].includes(errorCode(reason)) ? new Error('view_refresh_failed') : reason;
          retried = true;
          refreshQueued = true;
        }
      } while (refreshQueued);
    })().finally(() => { refreshTask = null; });
    return refreshTask;
  };
  const refreshAfterChoice = async () => {
    let refreshed = false;
    try { await refresh(); refreshed = true; }
    finally {
      choiceRefreshPending = false;
      if (!refreshed) deferredChoiceEvent ||= eventBeforeChoiceReply;
      eventBeforeChoiceReply = false;
      flushChoiceEvent();
      clearTimeout(retractTimer); retractTimer = setTimeout(() => setRetractReady(true), 1000);
    }
  };
  const open = (id: string) => { observedUnreadableKinds = []; dirtyFrame.clear(); requestedAttributions.clear(); pendingAttributions.clear(); setLastStatement(null); setAnsweredPairIds([]); setPairInspectNote(''); setPairTarget(''); setAttributions({}); setRoleVoices({}); setSelected(id); setExpanded(null); setStandings([]); setMovement({}); setLeaving([]); clearTimeout(movementTimer); clearTimeout(leaveTimer); void run(refresh); };
  const create = () => run(async () => { const id = await call<string>('api.open-ranking', { space: space(), frame: newFrame() }); dirtyFrame.clear(); requestedAttributions.clear(); pendingAttributions.clear(); setAttributions({}); setNewFrame(emptyFrame()); setAnsweredPairIds([]); setPairInspectNote(''); setPairTarget(''); setRoleVoices({}); setSelected(id); await refresh(); });
  const saveFrame = () => { if (busy()) return; const used = document.activeElement; void run(async () => { if (!selected()) return; const submitted = draftFrame(); await call('api.set-frame', { ranking: selected(), frame: submitted }); for (const key of dirtyFrame) if (JSON.stringify(draftFrame()[key]) === JSON.stringify(submitted[key])) dirtyFrame.delete(key); await refresh(); restoreActionFocus(used, () => document.querySelector<HTMLElement>('.card .actions button')); }); };
  const toggledVoice = (voices: string[], voice: string, enabled: boolean) => enabled ? [...new Set([...voices, voice])] : voices.filter(item => item !== voice);
  const setVoiceState = (voice: string, field: 'judge-voices' | 'muted-voices', enabled: boolean) => { if (busy() || current()?.creator !== 'self') return; const used = document.activeElement; void run(async () => {
    const row = current(); if (!row) return;
    const nextVoice = offeredAgentVoices()[offeredAgentVoices().indexOf(voice) + 1];
    const frame = { ...row.frame, [field]: toggledVoice(row.frame[field], voice, enabled) };
    await call('api.set-frame', { ranking: row.id, frame });
    if (dirtyFrame.has(field)) setDraftFrame(current => ({ ...current, [field]: toggledVoice(current[field], voice, enabled) }));
    await refresh();
    restoreActionFocus(used, () => nextVoice ? Array.from(document.querySelectorAll<HTMLButtonElement>('.mod-agent-voices button')).find(button => button.getAttribute('aria-label') === `${field === 'judge-voices' ? 'Judge' : 'Mute'} ${voiceLabel(nextVoice)}`) ?? document.querySelector<HTMLElement>('.mod-agent-voices h3') : document.querySelector<HTMLElement>('.mod-agent-voices h3'));
  }); };
  const createEntry = () => run(async () => { if (!selected()) return; await call('api.create-entry', { ranking: selected(), title: title(), body: body(), link: link() }); setTitle(''); setBody(''); setLink(''); await refresh(); });
  const addExisting = () => run(async () => { if (!selected()) return; await call('api.add', { ranking: selected(), subjects: split(existing()) }); setExisting(''); await refresh(); });
  const remove = (subject: string) => run(async () => { await call('api.remove', { ranking: selected(), subjects: [subject] }); await refresh(); });
  const compare = (choice: 'a' | 'b' | 'equal') => {
    const item = pair(); if (answering || busy() || !item || !selected()) return Promise.resolve();
    const used = document.activeElement;
    const pressed = used?.getBoundingClientRect() ?? null;
    const moved = watchUserMove();
    const pairHeight = pairArea.getBoundingClientRect().height;
    answering = true; answerGen++; setSaving(true); setSavingChoice(choice);
    return run(async () => {
      try {
        await stateChoice('api.prefer-as', { ranking: selected(), a: item.a, b: item.b, choice, basis: 'opinion', voice: 'self' }, item.a, item.b, 'prefer', choice);
        setAnsweredPairIds(ids => ids.includes(item.id) ? ids : [...ids, item.id]);
        setHeldPairHeight(pairHeight);
        setPair(null);
      } catch (reason) { setPair(item); setActionError({ kind: 'prefer', subject: item.a, message: saveRefusal(reason), access: accessMissing(reason) }); if (!moved()) revealComparisonLine(item.a, pressed); moved(); return; }
      finally { answering = false; setSaving(false); setSavingChoice(null); }
      try { await refreshAfterChoice(); } catch { setNotice('Saved; the view could not refresh.'); if (!moved()) revealComparisonLine(item.a, pressed, true); }
      restoreActionFocus(used, () => (choice === 'equal' ? document.querySelector<HTMLElement>('.compare .equal') : document.querySelector<HTMLElement>(`.compare .pair button:nth-child(${choice === 'a' ? 1 : 2})`)) ?? document.querySelector<HTMLElement>('.compare .notice button'));
      moved();
    });
  };
  const choosePrior = (value: string) => { return run(async () => { if (!selected()) return; let saved = false; try { await call('api.choose-prior', { ranking: selected(), prior: value }); saved = true; setPrior(value); await refresh(); } catch (reason) { const control = document.querySelector<HTMLSelectElement>('select[aria-label="Prior"]'); if (control) control.value = saved ? value : prior(); if (saved) { setPrior(value); setNoticeAt({ kind: 'choice', subject: selected()! }); setNotice('Saved; the view could not refresh.'); } else setActionError({ kind: 'choice', subject: selected()!, message: saveRefusal(reason), access: accessMissing(reason), readKind: value === 'tiers' ? 'tier' : value === 'stated' ? 'prior' : 'choice' }); } }); };
  const placeTier = (subject: string, tier: string) => { if (busy()) return; const used = document.activeElement; const pressed = used?.getBoundingClientRect() ?? null; const moved = watchUserMove(); void run(async () => { try { await stateChoice('api.tier-as', { ranking: selected(), subject, tier, voice: 'self' }, subject, null, 'tier'); } catch (reason) { setNotice(''); setActionError({ kind: 'tier', subject, message: saveRefusal(reason), access: accessMissing(reason) }); moved(); return; } try { await refreshAfterChoice(); } catch { setNotice('Saved; the view could not refresh.'); } restoreActionFocus(used, () => entryControl('.tier-chip', subject, `button[aria-label="Place ${entryTitle(subject)} in tier ${tier}"]`)); if (!moved()) revealActionNotice('tier', subject, pressed); moved(); }); };
  const savePrior = (subject: string, perMille: number, label: string) => { if (busy()) return; const used = document.activeElement; const pressed = used?.getBoundingClientRect() ?? null; const moved = watchUserMove(); void run(async () => { try { await stateChoice('api.prior-as', { ranking: selected(), subject, 'per-mille': perMille, label, source: '', voice: 'self' }, subject, null, 'prior'); } catch (reason) { setNotice(''); setActionError({ kind: 'prior', subject, message: saveRefusal(reason), access: accessMissing(reason) }); moved(); return; } try { await refreshAfterChoice(); } catch { setNotice('Saved; the view could not refresh.'); } restoreActionFocus(used, () => entryControl('.prior-row', subject, 'button')); if (!moved()) revealActionNotice('prior', subject, pressed); moved(); }); };
  const setPin = (subject: string) => { if (busy()) return; const used = document.activeElement; const pressed = entryControl('[data-ladder-subject]', subject, '.pin-action')?.getBoundingClientRect() ?? null; const moved = watchUserMove(); setPinPending(subject); void run(async () => { try { const pinned = !ownPinned(subject); try { await stateChoice('api.pin-as', { ranking: selected(), subject, pinned, voice: 'self' }, subject, null, 'pin'); } catch (reason) { setActionError({ kind: 'pin', subject, message: ['not_granted', 'not_declared'].includes(errorCode(reason)) ? 'Not saved: Approve ranking access.' : saveRefusal(reason), access: accessMissing(reason) }); restoreActionFocus(used, () => entryControl('[data-ladder-subject]', subject, '.pin-action')); return; } setPinPending(null); setSavedPins({ ...savedPins(), [subject]: pinned }); if (!pinned) { setNotice('Unpinned.'); setLastStatement(null); } try { await refreshAfterChoice(); } catch { setNotice('Saved; the view could not refresh.'); } startPinNoticeExpiry(subject); restoreActionFocus(used, () => entryControl('[data-ladder-subject]', subject, '.pin-action')); const pinAfter = entryControl('[data-ladder-subject]', subject, '.pin-action')?.getBoundingClientRect(); if (!moved() && pressed && pinAfter && Math.abs(pinAfter.top - pressed.top) > .5) revealActionNotice('pin', subject, pressed); } finally { setPinPending(null); moved(); } }); };
  const inspect = (target: string, fromEvent = false) => { const action = async () => { if (!selected()) return; setInspectTarget(target); setInspection([]); setInspectionLoaded(false); setInspectionError(''); try { const ranking = selected()!; const rows = await call<Inspection[]>('api.inspect', { ranking, target, lens: toLens(lens()) }); if (inspectTarget() === target) { setInspection(rows); setInspectionLoaded(true); void loadAttributions(ranking, rows); } } catch (reason) { if (inspectTarget() === target) setInspectionError(friendlyError(reason)); throw reason; } }; return fromEvent ? action() : read(action); };
  const inspectPair = async (target: string) => {
    if (!selected() || !target) return;
    setBusy(true);
    try {
    if (cardPairIsPrivate(target)) { setPairInspectNote('Answer this pair before inspecting it.'); return; }
    let answered = answeredPairIds().includes(target) || pending().some(row => row.author === 'self' && row.subject === target && ['a','b','equal'].includes(text(row.value)));
    if (!answered) {
      try {
        const mine = await call<Inspection[]>('api.inspect', { ranking: selected(), target: 'self', lens: toLens({ voices: 'both', basis: 'both' }) });
        answered = mine.some(row => row.author === 'self' && row.subject === target && ['a','b','equal'].includes(text(row.value)));
      } catch (reason) { setPairInspectNote(`Could not check your answers: ${friendlyError(reason)}`); return; }
    }
    if (!answered) { setPairInspectNote('Only pairs you have answered can be inspected here.'); return; }
    setPairInspectNote(''); await inspect(target);
    } finally { setBusy(false); }
  };
  const openAttitudes = () => run(async () => { await call('api.open-attitudes', {}); setNotice('Use Attitudes to confirm drafts, enable roles, read history, or replay a demo cassette.'); });
  const role = (name: string, profile: string) => run(async () => { if (!selected()) return;
    if (refreshTask) { await refreshTask.catch(() => undefined); setError(''); }
    const attitude = await call<string>('api.role-turn', { ranking: selected(), role: name, profile, lens: toLens(lens()), pair: null });
    setNotice(`${name} compared a pair (${shortSubject(attitude)}).`);
    await refresh();
    setError('');
  });
  const demo = () => run(async () => {
    setCassetteHref('');
    const demoSpace = 'ranking-films-demo';
    setSpace(demoSpace);
    let seeded = false;
    try {
      const id = await call<string>('api.run-demo', { space: demoSpace });
      seeded = true;
      setAnsweredPairIds([]); setPairInspectNote(''); setPairTarget(''); setRoleVoices({}); setSelected(id);
      await refresh();
      await call<string>('api.role-turn', { ranking: id, role: 'comparer-careful', profile: 'careful', lens: toLens(lens()), pair: null });
      await refresh();
      setNotice('A comparer agent added a preference to the film ranking.');
    } catch (reason) {
      if (!seeded) setSelected(null);
      await refresh().catch(() => undefined);
      const code = errorCode(reason);
      const pair = code === 'live_attitudes_present' ? await call<string | null>('api.demo-pair', { space: demoSpace }).catch(() => null) : null;
      if (pair) {
        try { setCassetteHref(`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(boundDemoCassette(pair)))}`); }
        catch { /* An incomplete seed has no usable cassette yet. */ }
      }
      const guidance = code === 'role_disabled' ? 'Enable the comparer-careful role on the Attitudes page first.'
        : code === 'refused' ? 'The comparer refused this comparison. Check that comparer-careful is enabled on the Attitudes page, then retry.'
        : code === 'not_granted' ? 'Approve ranking access on the Attitudes page first.'
        : code === 'role_missing' ? 'Check the demo role on the Attitudes page.'
        : code === 'live_attitudes_present' ? `This space has live attitudes. Open an existing film ranking here, or on the Attitudes page mark ${demoSpace} as a demo space, download the bound demo cassette here${pair ? `, then replay pair ${pair}` : ''}. Then retry here.`
        : friendlyError(reason);
      throw new Error(`Demo in ${demoSpace}: ${guidance}`);
    }
  });
  const patch = <K extends keyof Frame>(key: K, value: Frame[K]) => { dirtyFrame.add(key); setDraftFrame({ ...draftFrame(), [key]: value }); };
  const patchNew = <K extends keyof Frame>(key: K, value: Frame[K]) => setNewFrame({ ...newFrame(), [key]: value });
  onMount(() => { void run(refresh); window.watane.on(event => { if (event.type === 'changed' || event.type === 'event') scheduleEventRefresh(); });
    const key = (event: KeyboardEvent) => { if (answering || busy() || !pair() || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return; if (event.key === 'ArrowLeft') void compare('a'); if (event.key === 'ArrowRight') void compare('b'); if (event.key === '=') void compare('equal'); }; window.addEventListener('keydown', key); onCleanup(() => window.removeEventListener('keydown', key)); });
  return <main>
    <header class="masthead"><p class="eyebrow">Collective capabilities / ranking</p><h1>What comes first?</h1><p>Compare a pair. Watch the order become clearer.</p></header>
    <section class="toolbar"><label>Space <input value={space()} onInput={event => setSpace(event.currentTarget.value)} /></label><button onClick={() => void run(refresh)}>Show rankings</button><button class="quiet" onClick={() => void demo()} disabled={busy()}>Rank fifteen films · demo</button><button class="quiet" onClick={() => void openAttitudes()}>Open Attitudes</button></section>
    <Show when={error()}><p role="alert" class="error">{error()} <Show when={error().includes('live attitudes') && cassetteHref()}><a href={cassetteHref()} download="demo-cassette.json">Download demo cassette</a></Show> <Show when={error().includes("Ranking can't state as you yet")}><a href={attitudesApprovalLink(current()?.space ?? space())}>Open Attitudes</a></Show> <Show when={error().includes('Attitudes page')}><button class="quiet" onClick={() => void openAttitudes()}>Open Attitudes</button></Show></p></Show><Show when={notice() && !noticeAt()}><p role="status" class="notice">{notice()}</p></Show>
    <div class="layout"><aside class="sidebar"><h2>Rankings</h2><ul><For each={rankings()}>{ranking => <li><button class={ranking.id === selected() ? 'selected' : 'rank-link'} onClick={() => open(ranking.id)}>{ranking.frame.title}<small>{ranking.entries} entries · {ranking.frame.criterion}</small></button></li>}</For></ul><h3>New ranking</h3><label>Title <input value={newFrame().title} onInput={event => patchNew('title', event.currentTarget.value)} /></label><label>Criterion <textarea value={newFrame().criterion} onInput={event => patchNew('criterion', event.currentTarget.value)} /></label><button onClick={() => void create()} disabled={busy()}>Open ranking</button></aside>
    <Show when={current()}>{ranking => <div class="content">
      <LensSwitch {...lens()} onChange={value => { setLens(value); setTop([]); setStandings([]); setOwn([]); setReviews([]); setPair(null); void run(async () => { try { await refresh(); } catch (reason) { if (value !== lens()) return; if (value.voices === 'people-first' && errorCode(reason) === 'not_granted') throw new Error('People first needs re-approval on the Attitudes page before its ladder can be shown.'); throw reason; } }); }} />
      <Show when={reviews().length > 0}><section class="card review-worklist"><h2>Questions for you</h2><p>The agents' order strongly disagrees with a statement you made. Your statement still counts.</p><For each={reviews()}>{question => <div class="review-question"><strong>{reviewTitle(question)}</strong><Show when={reviewHref(question)}>{href => <a class="retract-link" href={href()} aria-label={`Retract on Attitudes: ${reviewTitle(question)}`}>Retract on Attitudes</a>}</Show></div>}</For></section></Show>
      <section class="card compare" aria-label="This or that"><p class="eyebrow">This or that</p><h2 class="compare-criterion">{comparisonQuestion(ranking().frame.criterion)}</h2><div class="pair-area" ref={pairArea} style={{ 'min-height': heldPairHeight() ? `${heldPairHeight()}px` : undefined }}><Show when={pair()} fallback={<p>{saving() ? 'Saving answer…' : entries().length < 2 ? 'Add two entries to begin comparing.' : lens().voices === 'people-first' && error().includes('re-approval') ? 'Approve People first access to read available pairs.' : busy() ? 'Reading available pairs…' : waiting() ? `${waiting()} of your answers await confirmation on Attitudes` : 'Every available pair has an answer.'}</p>}>{item => <><div class="pair"><button class={savingChoice() === 'a' ? 'saving-choice' : ''} aria-disabled={busy()} onClick={() => void compare('a')}><span>A</span><strong>{entries().find(row => row.subject === item().a)?.title ?? item().a}</strong><span class="pair-body"><For each={(entries().find(row => row.subject === item().a)?.body ?? '').split(/(?<=[/?&=-])/)}>{part => <>{part}<wbr /></>}</For></span><small>← Left arrow</small></button><button class={savingChoice() === 'b' ? 'saving-choice' : ''} aria-disabled={busy()} onClick={() => void compare('b')}><span>B</span><strong>{entries().find(row => row.subject === item().b)?.title ?? item().b}</strong><span class="pair-body"><For each={(entries().find(row => row.subject === item().b)?.body ?? '').split(/(?<=[/?&=-])/)}>{part => <>{part}<wbr /></>}</For></span><small>Right arrow →</small></button></div><button class={`equal ${savingChoice() === 'equal' ? 'saving-choice' : ''}`} aria-disabled={busy()} onClick={() => void compare('equal')}>Equal <kbd>=</kbd></button><Show when={saving()}><p class="saving-answer" role="status">Saving answer…</p></Show></>}</Show></div><div class="comparison-feedback">{localNotice('prefer')}<Show when={actionError()?.kind === 'prefer'}><p role="alert" class="error">{actionError()!.message} <Show when={actionError()!.access}><a href={attitudesApprovalLink(current()?.space ?? space())}>Open Attitudes</a></Show></p></Show></div></section>
      <section class="card"><h2>Top {ranking().frame['top-k']}</h2><p>{top().filter(row => row.certainty === 'sure').length} sure · {top().filter(row => row.certainty !== 'sure').length} likely</p><div class="ladder-wrap"><ol class="ladder standings"><For each={standings().map(row => row.subject)}>{(subject, index) => { const row = createMemo(() => standings().find(item => item.subject === subject)!); return <li data-ladder-subject={row().subject} tabindex="0" aria-label={`Open ${row().title}`} onClick={event => { if (!(event.target as HTMLElement).closest('.ladder-detail, .ladder-toggle, .pin-action, .notice, .error')) { const opening = expanded() !== row().subject; setExpanded(opening ? row().subject : null); if (opening) void inspect(row().subject); } }} onKeyDown={event => { if (event.target === event.currentTarget && event.key === 'Enter') { const opening = expanded() !== row().subject; setExpanded(opening ? row().subject : null); if (opening) void inspect(row().subject); } }} class={index() === ranking().frame['top-k'] ? 'top-line' : ''}><span class="place">{placeOf(index())}</span><div class="standing"><button class="ladder-toggle quiet" title={row().title} aria-expanded={expanded() === row().subject} onClick={() => { const opening = expanded() !== row().subject; setExpanded(opening ? row().subject : null); if (opening) void inspect(row().subject); }}>{row().title} <span aria-hidden="true">{expanded() === row().subject ? '−' : '+'}</span></button><small class={`pin-mark ${pinMarked(row().subject) ? "" : "pin-mark-hidden"}`} aria-hidden={!pinMarked(row().subject)}>◆ Pinned</small><button class="pin-action quiet" aria-label={`${pinPending() === row().subject ? 'Saving pin for' : ownPinned(row().subject) ? 'Unpin' : 'Pin'} ${row().title}${!ownPinned(row().subject) && otherPinned(row().subject) ? '; pinned by someone else' : ''}`} aria-busy={pinPending() === row().subject} aria-disabled={busy() || pinPending() === row().subject} onClick={() => void setPin(row().subject)}>{pinPending() === row().subject ? 'Saving…' : ownPinned(row().subject) ? 'Unpin' : 'Pin'}</button><div class="standing-metrics" classList={{ 'has-feedback': (noticeAt()?.kind === 'pin' && noticeAt()?.subject === row().subject && !!notice()) || (actionError()?.kind === 'pin' && actionError()?.subject === row().subject) }}><Show when={movement()[row().subject]}>{change => <small class="movement" role="status"><span>{change()}</span><span class="movement-word"> {change().endsWith(' 1') ? 'place' : 'places'}</span></small>}</Show><span class="figures"><span class="score-figure">{fusedText(row())}</span><Show when={prior() === 'tiers'}><span class="tier-figure">{row()['tier-label'] || 'no tier'}</span></Show><span class="strength-figure">strength {strengthText(row()['strength-milli'])}</span><Show when={prior() !== 'none' || row()['prior-milli'] !== null}><span class="prior-figure">prior {row()['prior-milli'] === null ? '–' : (row()['prior-milli']! / 1000).toFixed(3)}</span></Show><span class="comparisons-figure">{row().comparisons} {row().comparisons === 1 ? 'comparison' : 'comparisons'}</span><span class="band"><span class="band-track" aria-hidden="true"><span class="band-fill" style={{ left: `${row()['low-milli'] / 10}%`, width: `${Math.max(1, (row()['high-milli'] - row()['low-milli']) / 10)}%` }} /></span><span class="band-range">{bandText(row())}</span></span><span class={`certainty-figure ${row().certainty === 'sure' ? 'sure' : 'likely'}`}>{row().certainty}</span><Show when={row().split}><span class="split">Split</span></Show></span>{localNotice('pin', row().subject)}<Show when={actionError()?.kind === 'pin' && actionError()?.subject === row().subject}><p role="alert" class="error">{actionError()!.message} <Show when={actionError()!.access}><a href={attitudesApprovalLink(current()?.space ?? space())}>Open Attitudes</a></Show></p></Show></div><Show when={expanded() === row().subject}><div class="ladder-detail"><p>{splitBody(entries().find(entry => entry.subject === row().subject)?.body ?? '').text || 'No description yet.'}</p><Show when={splitBody(entries().find(entry => entry.subject === row().subject)?.body ?? '').link}>{href => <a href={href()} target="_blank" rel="noopener noreferrer">{href()}</a>}</Show><h4>Preferences behind this place</h4><Show when={inspectTarget() === row().subject && inspectionLoaded()} fallback={<p>{inspectTarget() !== row().subject ? <button class="quiet" onClick={() => void inspect(row().subject)}>Inspect this entry again</button> : inspectionError() || 'Loading preferences…'}</p>}><Show when={tableRows(inspection(), row().subject).length} fallback={<p>No preferences yet.</p>}><VoiceTable rows={tableRows(inspection(), row().subject)} /></Show></Show></div></Show></div><span class="places"><For each={row().places}>{place => <small>{voiceLabel(place.voice)}:{place.place ? ` #${place.place}` : place.tier ? '' : ' unplaced'}{place.tier ? ` ${place.tier}` : ''}</small>}</For></span></li>; }}</For></ol><ol class="ladder-leaving" aria-hidden="true"><For each={leaving()}>{item => <li data-leaving-subject={item.row.subject} style={{ top: `${item.top}px` }}>{item.row.title}</li>}</For></ol></div><Show when={authors().length > 0}><p class={`author-scroll-hint ${authors().length >= 3 ? 'many-authors' : ''}`}>Scroll sideways to compare authors</p></Show><div class="author-columns" role="region" tabindex="0" aria-label="Per-author orders"><div class="group-column"><h3>The group order</h3><div class="group-rail"><For each={standings()}>{(row,i) => <div class="author-entry" data-subject={row.subject} title={row.title}>{row['fused-milli'] === null ? '' : `${i()+1}. `}{row.title}</div>}</For></div></div><For each={authors()}>{(voice, column) => <div class="author-column"><h3 title={voice === 'self' ? 'Your order' : `${voiceLabel(voice)}’s order`}>{voice === 'self' ? 'Your order' : `${voiceLabel(voice)}’s order`}</h3><div class="author-order-pair"><svg class="author-lines" aria-hidden="true" viewBox={`0 0 32 ${Math.max(1,standings().length)*40}`} width="32" height={Math.max(1,standings().length)*40}><For each={authorOrder(voice)}>{(row, i) => <Show when={previousOrder(column()).findIndex(previous => previous.subject === row.subject) + 1} keyed>{previousPlace => <line x1="0" y1={(previousPlace-1)*40+20} x2="32" y2={i()*40+20} stroke="var(--kit-accent)" stroke-width="1.5" />}</Show>}</For></svg><div class="author-list"><For each={authorOrder(voice)}>{row => <div class="author-entry" data-subject={row.subject} title={row.title}>{row.places.find(place => place.voice === voice)?.place}. {row.title}</div>}</For></div></div></div>}</For></div><Show when={authors().length === 0}><p class="author-empty-note">Authors without preferences under this lens have no column.</p></Show><h3>Your order</h3><ol><For each={own()}>{row => <li>{entries().find(item => item.subject === row.subject)?.title ?? row.subject} · {(row['own-score-milli'] / 1000).toFixed(1)} / 9</li>}</For></ol></section>
      <section class="card"><p class="eyebrow">Frame</p><h2>{ranking().frame.title}</h2><p>{ranking().frame.criterion}</p><div class="form-grid frame-grid"><label>Title <input value={draftFrame().title} onInput={event => patch('title', event.currentTarget.value)} /></label><label>Criterion <input value={draftFrame().criterion} onInput={event => patch('criterion', event.currentTarget.value)} /></label><label>Top <input type="number" min="1" value={draftFrame()['top-k']} onInput={event => patch('top-k', Number(event.currentTarget.value))} /></label><label>Prior <select aria-label="Prior" value={prior()} onChange={event => void choosePrior(event.currentTarget.value)}><option value="none">none</option><option value="tiers">tiers</option><option value="stated">stated priors</option></select><Show when={noticeAt()?.kind === 'choice'}><span role="status" class="notice">{notice()}</span></Show><Show when={priorGrantLost()}><span role="status" class="notice">The chosen prior lost ranking access. Using no prior; <a href={attitudesApprovalLink(current()?.space ?? space())}>Open Attitudes</a> to approve access.</span></Show><Show when={actionError()?.kind === 'choice'}><span role="alert" class="error">{actionError()!.message} <Show when={actionError()!.access}><a href={attitudesApprovalLink(current()?.space ?? space())}>Open Attitudes</a></Show></span></Show></label><label class="check"><input type="checkbox" checked={draftFrame().open} onChange={event => patch('open', event.currentTarget.checked)} /> Anyone may add</label><label>Comparer profiles <input value={draftFrame()['comparer-profiles'].join(', ')} onInput={event => patch('comparer-profiles', split(event.currentTarget.value))} /></label><label>Judge profiles <input value={draftFrame()['judge-profiles'].join(', ')} onInput={event => patch('judge-profiles', split(event.currentTarget.value))} /></label><label>Muted voices <input value={draftFrame()['muted-voices'].join(', ')} onInput={event => patch('muted-voices', split(event.currentTarget.value))} /></label></div><div class="mod-agent-voices"><h3 tabindex="-1">Mod agent voices</h3><For each={offeredAgentVoices()}>{voice => <div class="agent"><span>{voiceLabel(voice)}</span><button class="quiet" aria-label={`Judge ${voiceLabel(voice)}`} disabled={ranking().creator !== 'self'} aria-disabled={busy() || ranking().creator !== 'self'} aria-pressed={ranking().frame['judge-voices'].includes(voice)} onClick={() => void setVoiceState(voice, 'judge-voices', !ranking().frame['judge-voices'].includes(voice))}>Judge</button><button class="quiet" aria-label={`Mute ${voiceLabel(voice)}`} disabled={ranking().creator !== 'self'} aria-disabled={busy() || ranking().creator !== 'self'} aria-pressed={ranking().frame['muted-voices'].includes(voice)} onClick={() => void setVoiceState(voice, 'muted-voices', !ranking().frame['muted-voices'].includes(voice))}>Mute</button></div>}</For></div><div class="actions"><button aria-disabled={busy()} onClick={() => void saveFrame()}>Save frame</button><button class="quiet" onClick={() => void run(async () => { await call('api.archive', { ranking: selected() }); await refresh(); })}>Archive</button></div></section>
      <section class="card"><h2>Entries</h2><div class="form-grid"><label>Title <input value={title()} onInput={event => setTitle(event.currentTarget.value)} /></label><label>Body <input value={body()} onInput={event => setBody(event.currentTarget.value)} /></label><label>Link <input value={link()} onInput={event => setLink(event.currentTarget.value)} /></label><button onClick={() => void createEntry()}>Create entry</button><label>Existing subject ids <input value={existing()} onInput={event => setExisting(event.currentTarget.value)} placeholder="id, id" /></label><button onClick={() => void addExisting()}>Add subjects</button></div><ul class="entries"><For each={entries()}>{row => <li><Subject id={row.subject} title={row.title} /><Show when={row.body}><span class="entry-body"><span>{splitBody(row.body).text}</span><Show when={splitBody(row.body).link}>{href => <a href={href()} rel="noopener noreferrer" target="_blank">{href()}</a>}</Show></span></Show><button class="quiet" onClick={() => void inspect(row.subject)}>Inspect</button><button class="quiet" onClick={() => void remove(row.subject)}>Remove</button></li>}</For></ul></section>
      <Show when={prior() === 'tiers'}><section class="card"><h2>Tier board</h2><p>Drag an entry to a tier, or use its tier buttons. Each placement counts at once.</p><TierBoard standings={board()} accessLinkFor={subject => actionError()?.kind === 'tier' && actionError()?.subject === subject && actionError()?.access ? attitudesApprovalLink(current()?.space ?? space()) : undefined} retractLocked={!retractReady()} errorFor={subject => actionError()?.kind === 'tier' && actionError()?.subject === subject ? actionError()!.message : ''} noticeFor={subject => noticeAt()?.kind === 'tier' && noticeAt()?.subject === subject ? notice() : ''} staleSubject={noticeAt()?.kind === 'tier' && notice() === 'Saved; the view could not refresh.' ? noticeAt()?.subject : undefined} canRetract={subject => !!retractForItem(subject, 'tier')} onRetract={subject => retractItem(subject, 'tier')} busy={busy()} onTier={(subject, tier) => void placeTier(subject, tier)} /></section></Show>
      <Show when={prior() === 'stated'}><section class="card"><h2>Stated priors</h2><ul class="entries"><For each={board().map(row => row.subject)}>{subject => <PriorRow row={board().find(row => row.subject === subject)!} accessLink={actionError()?.kind === 'prior' && actionError()?.subject === subject && actionError()?.access ? attitudesApprovalLink(current()?.space ?? space()) : undefined} ownPrior={ownPrior(subject)} retractLocked={!retractReady()} error={actionError()?.kind === 'prior' && actionError()?.subject === subject ? actionError()!.message : ''} notice={noticeAt()?.kind === 'prior' && noticeAt()?.subject === subject ? notice() : ''} stale={noticeAt()?.kind === 'prior' && noticeAt()?.subject === subject && notice() === 'Saved; the view could not refresh.'} canRetract={!!retractForItem(subject, 'prior')} onRetract={item => retractItem(item, 'prior')} busy={busy()} onSave={(item, value, label) => void savePrior(item, value, label)} />}</For></ul></section></Show>
      <section class="card"><h2>Agents</h2><p>Enable each role on Attitudes, then ask it to compare a blind pair.</p><For each={ranking().frame['comparer-profiles']}>{profile => <Show when={roleVoices()[`comparer-${profile}`]}>{voice => <div class="agent"><RoleVoice author="Comparer" voice={voice()} /><button disabled={busy()} onClick={() => void role(`comparer-${profile}`, profile)}>Compare</button></div>}</Show>}</For><For each={ranking().frame['judge-profiles']}>{profile => <Show when={roleVoices()[`judge-${profile}`]}>{voice => <div class="agent"><RoleVoice author="Judge" voice={voice()} /><button disabled={busy()} onClick={() => void role(`judge-${profile}`, profile)}>Compare</button></div>}</Show>}</For></section>
      <section class="card pair-inspection"><h2>Inspect a pair</h2><p>Inspect pairs you have already answered.</p><label>Pair subject ID <input value={pairTarget()} onInput={event => { setPairTarget(event.currentTarget.value); setPairInspectNote(''); }} /></label><button onClick={() => void inspectPair(pairTarget().trim())} disabled={!pairTarget().trim() || busy()}>Inspect pair ID</button><Show when={pairInspectNote()}><p role="status">{pairInspectNote()}</p></Show><For each={answeredPairIds().filter(id => !cardPairIsPrivate(id))}>{id => <button class="quiet answered-pair" onClick={() => void inspectPair(id)}>{knownPairs()[id] ? `${entryTitle(knownPairs()[id].a)} vs ${entryTitle(knownPairs()[id].b)}` : shortSubject(id)}</button>}</For></section>
      <Show when={pending().length > 0}><section class="card"><h2>Pending drafts</h2><p>{tableRows(pending()).length} awaiting confirmation</p><VoiceTable rows={tableRows(pending())} /><button onClick={() => void openAttitudes()}>Open Attitudes to confirm</button></section></Show>
      <section class="card"><h2>Inspect a voice</h2><button onClick={() => void inspect('self')}>Your preferences</button><For each={[...ranking().frame['comparer-profiles'].map(p => roleVoices()[`comparer-${p}`]), ...ranking().frame['judge-profiles'].map(p => roleVoices()[`judge-${p}`])].filter((voice): voice is string => !!voice)}>{voice => <button class="quiet" onClick={() => void inspect(voice)}>{voiceLabel(voice)}</button>}</For></section>
      <Show when={inspectTarget() && !cardPairIsPrivate(inspectTarget())}><section class="card"><h2>Inspection</h2><p>{inspectTarget() === 'self' ? 'you' : voiceLabel(inspectTarget())}</p><Show when={tableRows(inspection(), inspectTarget()).length} fallback={<p>No preferences yet.</p>}><VoiceTable rows={tableRows(inspection(), inspectTarget())} /></Show><p>This inspection shows current attitudes only. Read history on Attitudes{inspectTarget() === 'self' && tableRows(inspection()).some(row => row.retractHref) ? '; retract with the Retract link under your attitude.' : '.'}</p><button onClick={() => void openAttitudes()}>Read history on Attitudes</button></section></Show>
    </div>}</Show></div>
  </main>;
}
