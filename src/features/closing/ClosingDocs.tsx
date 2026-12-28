import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { EditableListKey, Prospect, Settings } from '../../types'
import { fmtMoney } from '../../lib/dates'
import { BORDER, CARD, DANGER, FG, MUTED, MUTED_BG, NO_PASSWORD_MANAGER, PRIMARY, SANS, SUCCESS, WARN } from '../../ui/theme'
import { ActionBtn, BOX_INPUT, BoxMoney, BoxSelect, BoxText, Chip, FieldRow, FieldShell, MultiSelectBox, TypeaheadSelect } from '../../ui/primitives'
import type { ClosingDoc, ClosingLists, ClosingSensitive } from './closingTypes'
import {
  ADVISOR,
  CALL_NEEDED_OPTIONS,
  DELIVERY_METHODS,
  DISTRIBUTION_BASIS_OPTIONS,
  EXPECT_TO_RECEIVE,
  FUND_TYPES,
  INCOME_SOURCES,
  FLOW_OF_FUNDS,
  ITEM_OWNERS,
  LOCAL_BANKS,
  PREPARED_BY,
  SIGNER_ROLES,
  SUBMITTED_TO,
  TIMEFRAMES,
  abaStatus,
  blankIncomeSource,
  blankOtherItem,
  blankSigner,
  blankStep,
  displayName,
  outstandingCount,
  payeesFor,
  totalInitials,
  totalScheduledIncome,
  totalSignatures,
} from './closingTypes'

/** The Word document's own navy and slate, kept for the printed page's letterhead and headings. */
const NAVY = '#18334F'
const SLATE = '#536475'

const opts = (values: string[]) => [...new Set(values.filter(Boolean))].map((v) => ({ value: v, label: v }))

function fmtDate(iso: string): string {
  if (!iso) return 'No date'
  const d = new Date(`${iso}T00:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const COL_HEAD: CSSProperties = { fontSize: 10, fontWeight: 700, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.05em' }

function Section({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="closing-section" style={{ marginTop: 22 }}>
      <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: NAVY, borderBottom: `2px solid ${NAVY}`, paddingBottom: 5 }}>
        {n}. {title}
      </h2>
      {hint && <p style={{ margin: '6px 0 10px', fontSize: 12, color: SLATE }}>{hint}</p>}
      {!hint && <div style={{ height: 10 }} />}
      {children}
    </section>
  )
}

function Note({ children }: { children: ReactNode }) {
  return <p style={{ margin: '8px 0 0', fontSize: 11.5, color: SLATE, fontStyle: 'italic' }}>{children}</p>
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, color: FG, cursor: 'pointer', minHeight: 30 }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ width: 16, height: 16, accentColor: PRIMARY, margin: 0, cursor: 'pointer' }} />
      {label}
    </label>
  )
}

/** A whole-number box for a table cell — signature and initial counts. */
function CountCell({ label, value, onCommit }: { label: string; value: number | null; onCommit: (value: number | null) => void }) {
  return (
    <FieldShell label={label} bare>
      <input
        aria-label={label}
        inputMode="numeric"
        value={value === null ? '' : String(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 3)
          onCommit(digits ? Number(digits) : null)
        }}
        className="box-input"
        style={{ ...BOX_INPUT, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}
        {...NO_PASSWORD_MANAGER}
      />
    </FieldShell>
  )
}

const GROWS_BY_ITSELF = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content')

/**
 * A table-cell text box that wraps and grows instead of cutting long wording
 * off — signing instructions and step descriptions have to print in full.
 * Browsers with `field-sizing` size it themselves (and re-size it for the
 * printed page's width); elsewhere the height is measured after each edit.
 */
function AreaCell({ label, value, placeholder, onCommit }: { label: string; value: string; placeholder?: string; onCommit: (value: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || GROWS_BY_ITSELF) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [value])
  return (
    <textarea
      ref={ref}
      aria-label={label}
      rows={1}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onCommit(e.target.value.replace(/\n/g, ' '))}
      className="box-input area-cell"
      style={{ ...BOX_INPUT, height: undefined, minHeight: 30, padding: '5px 8px', lineHeight: '18px', resize: 'none', overflow: 'hidden', display: 'block' }}
      {...NO_PASSWORD_MANAGER}
    />
  )
}

function RemoveBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="b-del no-print" tabIndex={-1} aria-label={label} title={label} onClick={onClick}>
      ×
    </button>
  )
}

function AddRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="b-add no-print" style={{ padding: '7px 4px', width: 'auto' }} onClick={onClick}>
      + {label}
    </button>
  )
}

function Letterhead({ title, doc }: { title: string; doc: ClosingDoc }) {
  return (
    <>
      <div className="closing-band" style={{ background: NAVY, color: '#fff', padding: '9px 16px', borderRadius: 4, fontSize: 12, fontWeight: 700, letterSpacing: '0.14em' }}>
        RUSSELL WEALTH GROUP
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, margin: '14px 0 12px' }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', color: NAVY }}>{title}</h1>
        {doc.flowOfFunds && <span style={{ fontSize: 12, fontWeight: 600, color: SLATE }}>{doc.flowOfFunds}</span>}
      </div>
    </>
  )
}

function PageFooter({ page }: { page: number }) {
  return (
    <div style={{ marginTop: 26, paddingTop: 8, borderTop: `1px solid ${BORDER}`, fontSize: 10.5, color: SLATE, textAlign: 'center' }}>
      Confidential client information &mdash; RWG closing checklist &mdash; {page}
    </div>
  )
}

const PAPER: CSSProperties = {
  background: CARD,
  border: `1px solid ${BORDER}`,
  borderRadius: 10,
  boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
  padding: '28px 32px 20px',
  maxWidth: 880,
  margin: '0 auto 20px',
}

/** The sidebar's list of closing documents: search, newest-edited first. */
export function ClosingDocList({ docs, selectedId, onSelect }: { docs: ClosingDoc[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const sorted = [...docs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const q = query.trim().toLowerCase()
  const shown = q ? sorted.filter((d) => [d.client, d.advisor, d.currentCustodian, d.finalCustodian].some((s) => s.toLowerCase().includes(q))) : sorted

  return (
    <div style={{ marginTop: 12 }}>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search closing docs…"
        aria-label="Search closing docs"
        className="box-input"
        style={{ ...BOX_INPUT, marginBottom: 8 }}
        {...NO_PASSWORD_MANAGER}
      />
      {shown.length === 0 && (
        <p style={{ fontSize: 13, color: MUTED, padding: '4px 4px', margin: 0 }}>{docs.length === 0 ? 'No closing docs yet.' : 'Nothing matches that search.'}</p>
      )}
      {shown.map((d) => {
        const out = outstandingCount(d)
        const active = d.id === selectedId
        return (
          <button
            key={d.id}
            onClick={() => onSelect(d.id)}
            aria-current={active}
            style={{
              display: 'block',
              width: '100%',
              textAlign: 'left',
              fontFamily: SANS,
              cursor: 'pointer',
              background: CARD,
              border: `1px solid ${active ? PRIMARY : BORDER}`,
              boxShadow: active ? `0 0 0 1px ${PRIMARY}` : undefined,
              borderRadius: 8,
              padding: '9px 11px',
              marginBottom: 6,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 600, color: d.client ? FG : MUTED, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {d.client || 'Untitled closing doc'}
            </div>
            <div style={{ fontSize: 11.5, color: MUTED, margin: '2px 0 5px' }}>
              {fmtDate(d.date)}
              {d.flowOfFunds ? ` · ${d.flowOfFunds}` : ''}
            </div>
            {out > 0 ? <Chip label={`${out} outstanding`} color={WARN} bg="#fffbeb" /> : <Chip label="Nothing outstanding" color={SUCCESS} bg="#f0fdf4" />}
          </button>
        )
      })}
    </div>
  )
}

export function ClosingDocs({
  docs,
  selectedId,
  settings,
  prospects,
  onCreate,
  onPatch,
  onDuplicate,
  onDelete,
  onAddListValue,
  lists,
  onRememberPayee,
  onRememberIncomeSource,
}: {
  onRememberIncomeSource: (source: string) => void
  lists: ClosingLists
  onRememberPayee: (fundType: string, payee: string) => void
  docs: ClosingDoc[]
  selectedId: string | null
  settings: Settings
  prospects: Prospect[]
  onCreate: () => void
  onPatch: (id: string, patch: Partial<ClosingDoc>) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
  onAddListValue: (key: EditableListKey, text: string) => void
}) {
  // Bank account / routing numbers: this visit only, never saved (see ClosingSensitive).
  const [sensitive, setSensitive] = useState<Record<string, ClosingSensitive>>({})
  const doc = docs.find((d) => d.id === selectedId) ?? null

  return (
    <div className="closing-root" style={{ flex: 1, minWidth: 0, padding: '28px 28px 48px' }}>
      {!doc ? (
        <div className="no-print" style={{ maxWidth: 520, margin: '80px auto', textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 700, color: FG }}>{docs.length === 0 ? 'Start your first closing document' : 'Choose a closing document'}</h2>
          <p style={{ margin: '0 0 16px', fontSize: 13, color: MUTED }}>
            Signatures, outstanding items, check instructions and what the client should expect next &mdash; filled in on screen, then printed for the meeting.
          </p>
          <div style={{ maxWidth: 220, margin: '0 auto' }}>
            <button className="btn-primary" onClick={onCreate}>
              + New Closing Doc
            </button>
          </div>
        </div>
      ) : (
        <Editor
          key={doc.id}
          doc={doc}
          settings={settings}
          prospects={prospects}
          sensitive={sensitive[doc.id] ?? { accountNumber: '', abaRouting: '' }}
          onSensitive={(patch) =>
            setSensitive((prev) => ({ ...prev, [doc.id]: { ...(prev[doc.id] ?? { accountNumber: '', abaRouting: '' }), ...patch } }))
          }
          onPatch={(patch) => onPatch(doc.id, patch)}
          onDuplicate={() => onDuplicate(doc.id)}
          onDelete={() => onDelete(doc.id)}
          onAddListValue={onAddListValue}
          lists={lists}
          onRememberPayee={onRememberPayee}
          onRememberIncomeSource={onRememberIncomeSource}
        />
      )}
    </div>
  )
}

function Editor({
  doc,
  settings,
  prospects,
  sensitive,
  onSensitive,
  onPatch,
  onDuplicate,
  onDelete,
  onAddListValue,
  lists,
  onRememberPayee,
  onRememberIncomeSource,
}: {
  onRememberIncomeSource: (source: string) => void
  lists: ClosingLists
  onRememberPayee: (fundType: string, payee: string) => void
  doc: ClosingDoc
  settings: Settings
  prospects: Prospect[]
  sensitive: ClosingSensitive
  onSensitive: (patch: Partial<ClosingSensitive>) => void
  onPatch: (patch: Partial<ClosingDoc>) => void
  onDuplicate: () => void
  onDelete: () => void
  onAddListValue: (key: EditableListKey, text: string) => void
}) {
  const team = opts(settings.teamMembers)
  const clients = opts(prospects.filter((p) => !p.archived && p.name.trim()).map((p) => displayName(p.name)))
  const out = outstandingCount(doc)
  const sigs = totalSignatures(doc)
  const inits = totalInitials(doc)
  const aba = abaStatus(sensitive.abaRouting)

  // A team member typed for the first time joins the Settings list, as in Pipeline.
  const teamCommit = (key: 'responsible') => (v: string) => {
    onPatch({ [key]: v })
    onAddListValue('teamMembers', v)
  }

  const patchSigner = (id: string, patch: Partial<ClosingDoc['signers'][number]>) =>
    onPatch({ signers: doc.signers.map((s) => (s.id === id ? { ...s, ...patch } : s)) })
  const patchItem = (id: string, patch: Partial<ClosingDoc['otherItems'][number]>) =>
    onPatch({ otherItems: doc.otherItems.map((i) => (i.id === id ? { ...i, ...patch } : i)) })
  const patchIncome = (id: string, patch: Partial<ClosingDoc['incomeSources'][number]>) =>
    onPatch({ incomeSources: doc.incomeSources.map((x) => (x.id === id ? { ...x, ...patch } : x)) })
  const incomeSources = opts([...INCOME_SOURCES.filter((x) => x !== 'Other'), ...lists.incomeSources, 'Other'])
  const scheduled = totalScheduledIncome(doc)
  const incomeGap = doc.monthlyIncomeNeeded === null ? null : scheduled - doc.monthlyIncomeNeeded
  const incomeGrid: CSSProperties = { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 190px 24px', gap: 6, alignItems: 'center' }
  const patchStep = (id: string, patch: Partial<ClosingDoc['steps'][number]>) =>
    onPatch({ steps: doc.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) })

  const owners = opts([...ITEM_OWNERS, ...settings.teamMembers])
  // Payees already used for this kind of fund come first, then every other
  // remembered payee, then wording built from the receiving custodian.
  const payeeSuggestions = opts([
    ...payeesFor(lists, doc.fundType),
    ...(doc.finalCustodian ? [doc.client ? `${doc.finalCustodian} FBO ${doc.client}` : '', doc.finalCustodian] : []),
  ])
  const fundTypes = opts([...FUND_TYPES.filter((f) => f !== 'Other'), ...lists.fundTypes].sort((a, b) => a.localeCompare(b)).concat('Other'))
  const letterFrom = opts([doc.currentCustodian, doc.finalCustodian, doc.submittedTo, ...settings.custodiansMovingTo])

  const signerGrid: CSSProperties = { display: 'grid', gridTemplateColumns: 'minmax(0,1.3fr) 140px 78px 78px minmax(0,1.7fr) 24px', gap: 6, alignItems: 'center' }
  const itemGrid: CSSProperties = { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 200px 140px 24px', gap: 6, alignItems: 'center' }
  const stepGrid: CSSProperties = { display: 'grid', gridTemplateColumns: '26px minmax(0,1fr) 132px 150px 36px 24px', gap: 6, alignItems: 'center' }

  return (
    <>
      <div className="no-print" style={{ maxWidth: 880, margin: '0 auto 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <Chip label={`${sigs} signature${sigs === 1 ? '' : 's'} · ${inits} initial${inits === 1 ? '' : 's'}`} color={FG} bg={MUTED_BG} border />
          {out > 0 ? <Chip label={`${out} outstanding`} color={WARN} bg="#fffbeb" /> : <Chip label="Nothing outstanding" color={SUCCESS} bg="#f0fdf4" />}
          {doc.payeeVerified ? <Chip label="Payee verified" color={SUCCESS} bg="#f0fdf4" /> : <Chip label="Payee not verified" color={DANGER} bg="#fef2f2" />}
          {doc.reviewedWithClient && <Chip label="Reviewed with client" color={SUCCESS} bg="#f0fdf4" />}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <ActionBtn
            label="Delete"
            color={DANGER}
            onClick={() => {
              if (confirm(`Delete the closing document for ${doc.client || 'this client'}? This cannot be undone.`)) onDelete()
            }}
          />
          <ActionBtn label="Duplicate" onClick={onDuplicate} />
          <ActionBtn label="Print" active color={PRIMARY} onClick={() => window.print()} />
        </div>
      </div>

      <div className="closing-paper closing-page" style={PAPER}>
        <Letterhead title="Closing Document" doc={doc} />
        <FieldRow>
          <TypeaheadSelect
            label="Client / household"
            grow
            value={doc.client}
            options={clients}
            placeholder="Type a name or choose from Pipeline…"
            onCommit={(v) => {
              const match = prospects.find((p) => displayName(p.name) === v)
              onPatch({ client: v, prospectId: match ? match.id : doc.prospectId })
            }}
          />
          <BoxText label="Date" type="date" width={150} value={doc.date} onCommit={(v) => onPatch({ date: v })} />
        </FieldRow>
        <FieldRow last>
          <TypeaheadSelect label="Prepared by" grow value={doc.preparedBy} options={opts(PREPARED_BY)} onCommit={(v) => onPatch({ preparedBy: v })} />
          <BoxSelect label="Advisor" grow value={doc.advisor} options={[{ value: '', label: '' }, { value: ADVISOR, label: ADVISOR }]} onCommit={(v) => onPatch({ advisor: v })} />
        </FieldRow>

        <Section n={1} title="Signatures & initials required" hint="List every person signing or initialing the application and all supporting documents.">
          <div style={{ ...signerGrid, marginBottom: 4 }}>
            <span style={COL_HEAD}>Printed name</span>
            <span style={COL_HEAD}>Role</span>
            <span style={{ ...COL_HEAD, textAlign: 'center' }}>Signatures</span>
            <span style={{ ...COL_HEAD, textAlign: 'center' }}>Initials</span>
            <span style={COL_HEAD}>Exact signing instructions / capacity</span>
            <span />
          </div>
          {doc.signers.map((s, i) => (
            <div key={s.id} style={{ ...signerGrid, marginBottom: 6 }}>
              <BoxText bare label={`Printed name, signer ${i + 1}`} value={s.name} onCommit={(v) => patchSigner(s.id, { name: v })} />
              <TypeaheadSelect bare label={`Role, signer ${i + 1}`} value={s.role} options={opts(SIGNER_ROLES)} placeholder="Choose…" onCommit={(v) => patchSigner(s.id, { role: v })} />
              <CountCell label={`Signatures, signer ${i + 1}`} value={s.signatures} onCommit={(v) => patchSigner(s.id, { signatures: v })} />
              <CountCell label={`Initials, signer ${i + 1}`} value={s.initials} onCommit={(v) => patchSigner(s.id, { initials: v })} />
              <AreaCell
                label={`Signing instructions, signer ${i + 1}`}
                value={s.instructions}
                placeholder="e.g. Jane Doe, Trustee of the Doe Family Trust"
                onCommit={(v) => patchSigner(s.id, { instructions: v })}
              />
              <RemoveBtn label={`Remove signer ${i + 1}`} onClick={() => onPatch({ signers: doc.signers.filter((x) => x.id !== s.id) })} />
            </div>
          ))}
          <div style={{ ...signerGrid, fontSize: 13, fontWeight: 700, color: NAVY, borderTop: `1px solid ${BORDER}`, paddingTop: 7 }}>
            <span style={{ gridColumn: '1 / 3', textAlign: 'right', paddingRight: 8, letterSpacing: '0.05em' }}>TOTAL</span>
            <span style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{sigs}</span>
            <span style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{inits}</span>
            <span />
            <span />
          </div>
          <AddRow label="Add a signer" onClick={() => onPatch({ signers: [...doc.signers, blankSigner()] })} />
          <Note>Type the exact required signature wording (including FBO, trustee, POA or other capacity) above; confirm against the applicable document.</Note>
        </Section>

        <Section n={2} title="Still needed / outstanding items" hint="Mark outstanding items and record who will provide them and by when.">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 24, marginBottom: 8 }}>
            <Check label="Copy of driver’s license / identification" checked={doc.needId} onChange={(v) => onPatch({ needId: v })} />
            <Check label="Voided check or bank letter" checked={doc.needVoidedCheck} onChange={(v) => onPatch({ needVoidedCheck: v })} />
            <Check label="Confirm bank account number" checked={doc.needBankAccount} onChange={(v) => onPatch({ needBankAccount: v })} />
            <Check label="Confirm ABA routing number" checked={doc.needAbaRouting} onChange={(v) => onPatch({ needAbaRouting: v })} />
          </div>
          <FieldRow>
            <TypeaheadSelect label="Bank / financial institution" width={250} value={doc.bankName} options={opts(LOCAL_BANKS)} onCommit={(v) => onPatch({ bankName: v })} />
            <BoxText label="Account number" grow value={sensitive.accountNumber} placeholder="Not saved" onCommit={(v) => onSensitive({ accountNumber: v })} />
            <BoxText
              label="ABA routing"
              width={210}
              value={sensitive.abaRouting}
              placeholder="Not saved"
              onCommit={(v) => onSensitive({ abaRouting: v.replace(/\D/g, '').slice(0, 9) })}
            />
          </FieldRow>
          <p className="no-print" style={{ margin: '-2px 0 10px', fontSize: 11.5, color: aba === 'valid' ? SUCCESS : aba === 'invalid' ? DANGER : MUTED }}>
            {aba === 'valid' && '✓ Routing number passes the ABA check-digit test. '}
            {aba === 'invalid' && '✗ That is not a valid ABA routing number — recheck the digits. '}
            {aba === 'incomplete' && 'A routing number has 9 digits. '}
            <span style={{ color: MUTED }}>Account and routing numbers print on the page but are never saved; they clear when the app is reloaded.</span>
          </p>
          <div style={{ ...itemGrid, margin: '10px 0 4px' }}>
            <span style={COL_HEAD}>Other items</span>
            <span style={COL_HEAD}>Owner</span>
            <span style={COL_HEAD}>Due date</span>
            <span />
          </div>
          {doc.otherItems.map((it, i) => (
            <div key={it.id} style={{ ...itemGrid, marginBottom: 6 }}>
              <BoxText bare label={`Other item ${i + 1}`} value={it.item} onCommit={(v) => patchItem(it.id, { item: v })} />
              <TypeaheadSelect bare label={`Owner of item ${i + 1}`} value={it.owner} options={owners} placeholder="Choose…" onCommit={(v) => patchItem(it.id, { owner: v })} />
              <BoxText bare label={`Due date of item ${i + 1}`} type="date" value={it.due} onCommit={(v) => patchItem(it.id, { due: v })} />
              <RemoveBtn label={`Remove item ${i + 1}`} onClick={() => onPatch({ otherItems: doc.otherItems.filter((x) => x.id !== it.id) })} />
            </div>
          ))}
          <AddRow label="Add an item" onClick={() => onPatch({ otherItems: [...doc.otherItems, blankOtherItem()] })} />
        </Section>

        <Section n={3} title="Income">
          <FieldRow>
            <BoxMoney label="Monthly income needs" width={190} value={doc.monthlyIncomeNeeded} onCommit={(v) => onPatch({ monthlyIncomeNeeded: v })} />
            <BoxSelect label="Gross / net" width={130} value={doc.distributionBasis} options={DISTRIBUTION_BASIS_OPTIONS} onCommit={(v) => onPatch({ distributionBasis: v })} />
            <BoxText label="First distribution date" type="date" width={170} value={doc.firstDistributionDate} onCommit={(v) => onPatch({ firstDistributionDate: v })} />
          </FieldRow>
          <div style={{ ...incomeGrid, margin: '10px 0 4px' }}>
            <span style={COL_HEAD}>Source</span>
            <span style={{ ...COL_HEAD, textAlign: 'right' }}>Expected / scheduled $</span>
            <span />
          </div>
          {doc.incomeSources.map((x, i) => (
            <div key={x.id} style={{ ...incomeGrid, marginBottom: 6 }}>
              <TypeaheadSelect
                bare
                label={`Income source ${i + 1}`}
                value={x.source}
                options={incomeSources}
                placeholder="Choose a source…"
                onCommit={(v) => {
                  patchIncome(x.id, { source: v })
                  onRememberIncomeSource(v)
                }}
              />
              <BoxMoney bare label={`Expected or scheduled amount, source ${i + 1}`} value={x.amount} onCommit={(v) => patchIncome(x.id, { amount: v })} />
              <RemoveBtn label={`Remove income source ${i + 1}`} onClick={() => onPatch({ incomeSources: doc.incomeSources.filter((y) => y.id !== x.id) })} />
            </div>
          ))}
          <div style={{ ...incomeGrid, fontSize: 13, fontWeight: 700, color: NAVY, borderTop: `1px solid ${BORDER}`, paddingTop: 7 }}>
            <span style={{ textAlign: 'right', paddingRight: 8 }}>
              {incomeGap !== null && (
                <span style={{ fontWeight: 600, color: incomeGap < 0 ? DANGER : SUCCESS, marginRight: 18 }}>
                  {incomeGap < 0 ? `Short of needs by ${fmtMoney(-incomeGap)}` : incomeGap === 0 ? 'Meets monthly needs' : `Over needs by ${fmtMoney(incomeGap)}`}
                </span>
              )}
              <span style={{ letterSpacing: '0.05em' }}>TOTAL EXPECTED / SCHEDULED</span>
            </span>
            <span style={{ textAlign: 'right', paddingRight: 9, fontVariantNumeric: 'tabular-nums' }}>{fmtMoney(scheduled)}</span>
            <span />
          </div>
          <AddRow label="Add an income source" onClick={() => onPatch({ incomeSources: [...doc.incomeSources, blankIncomeSource()] })} />
        </Section>

        <Section n={4} title="Check payable instructions — verify before submission">
          <FieldRow>
            <TypeaheadSelect
              label="Fund"
              width={220}
              value={doc.fundType}
              options={fundTypes}
              placeholder="Choose the kind of fund…"
              onCommit={(v) => {
                onPatch({ fundType: v })
                // A payee already typed gets filed under the fund once it is chosen.
                onRememberPayee(v, doc.payableTo)
              }}
            />
            <TypeaheadSelect
              label="Make check payable to (exact legal wording)"
              grow
              value={doc.payableTo}
              options={payeeSuggestions}
              placeholder="Type the exact legal wording, or choose one used before…"
              onCommit={(v) => {
                onPatch({ payableTo: v })
                onRememberPayee(doc.fundType, v)
              }}
            />
          </FieldRow>
          <FieldRow>
            <BoxText label="FBO / account reference / memo" grow value={doc.payableMemo} onCommit={(v) => onPatch({ payableMemo: v })} />
          </FieldRow>
          <FieldRow>
            <TypeaheadSelect label="Delivery method" width={250} value={doc.deliveryMethod} options={opts(DELIVERY_METHODS)} placeholder="Choose…" onCommit={(v) => onPatch({ deliveryMethod: v })} />
            <BoxText label="Delivery address (if applicable)" grow value={doc.deliveryAddress} onCommit={(v) => onPatch({ deliveryAddress: v })} />
          </FieldRow>
          <FieldRow last>
            <div style={{ flex: '1 1 260px' }}>
              <Check label="Payee and delivery instructions verified" checked={doc.payeeVerified} onChange={(v) => onPatch({ payeeVerified: v })} />
            </div>
            <TypeaheadSelect label="Verified by" width={250} value={doc.payeeVerifiedBy} options={opts(PREPARED_BY)} onCommit={(v) => onPatch({ payeeVerifiedBy: v })} />
          </FieldRow>
        </Section>
        <PageFooter page={1} />
      </div>

      <div className="closing-paper closing-page" style={PAPER}>
        <Letterhead title="Setting Up Clear Expectations" doc={doc} />
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13, color: FG, paddingBottom: 2 }}>
          <span>
            <span style={COL_HEAD}>Client / household&nbsp;&nbsp;</span>
            <strong>{doc.client || '—'}</strong>
          </span>
          <span>
            <span style={COL_HEAD}>Date&nbsp;&nbsp;</span>
            <strong>{doc.date ? fmtDate(doc.date) : '—'}</strong>
          </span>
        </div>

        <Section n={5} title="Where the documents and funds will go">
          <FieldRow>
            <TypeaheadSelect label="Documents submitted to" grow value={doc.submittedTo} options={opts(SUBMITTED_TO)} onCommit={(v) => onPatch({ submittedTo: v })} />
            <BoxSelect
              label="Next step / flow of funds"
              width={230}
              value={doc.flowOfFunds}
              options={[{ value: '', label: 'Select transaction type' }, ...opts(FLOW_OF_FUNDS)]}
              onCommit={(v) => onPatch({ flowOfFunds: v })}
            />
          </FieldRow>
          <FieldRow>
            <TypeaheadSelect
              label="Current custodian / carrier"
              grow
              value={doc.currentCustodian}
              options={opts(settings.custodiansHeldAt)}
              onCommit={(v) => {
                // The client-assisted call is with the current custodian unless someone has said otherwise.
                onPatch({ currentCustodian: v, callWith: !doc.callWith || doc.callWith === doc.currentCustodian ? v : doc.callWith })
                onAddListValue('custodiansHeldAt', v)
              }}
            />
            <TypeaheadSelect
              label="Final receiving custodian / carrier"
              grow
              value={doc.finalCustodian}
              options={opts(settings.custodiansMovingTo)}
              onCommit={(v) => {
                onPatch({ finalCustodian: v })
                onAddListValue('custodiansMovingTo', v)
              }}
            />
          </FieldRow>
          <FieldRow>
            <TypeaheadSelect label="Expected timeframe" width={230} value={doc.timeframe} options={opts(TIMEFRAMES)} onCommit={(v) => onPatch({ timeframe: v })} />
            <BoxText label="Estimated completion" type="date" width={170} value={doc.estimatedCompletion} onCommit={(v) => onPatch({ estimatedCompletion: v })} />
          </FieldRow>
          <FieldRow last>
            <BoxSelect label="Client-assisted call needed?" width={200} value={doc.callNeeded} options={CALL_NEEDED_OPTIONS} onCommit={(v) => onPatch({ callNeeded: v })} />
            <BoxText label="Call target date" type="date" width={170} value={doc.callTargetDate} onCommit={(v) => onPatch({ callTargetDate: v })} />
            <TypeaheadSelect
              label="Call with (current custodian / carrier)"
              grow
              value={doc.callWith}
              options={opts([doc.currentCustodian, ...settings.custodiansHeldAt])}
              onCommit={(v) => onPatch({ callWith: v })}
            />
          </FieldRow>
        </Section>

        <Section n={6} title="Anticipated steps before funds are received in good order" hint="Review the applicable steps with the client. Edit or mark N/A as needed.">
          <div style={{ ...stepGrid, marginBottom: 4 }}>
            <span style={COL_HEAD}>Step</span>
            <span style={COL_HEAD}>Action / expected sequence</span>
            <span style={COL_HEAD}>Target date</span>
            <span style={COL_HEAD}>Owner</span>
            <span style={{ ...COL_HEAD, textAlign: 'center' }}>N/A</span>
            <span />
          </div>
          {doc.steps.map((s, i) => (
            <div key={s.id} style={{ ...stepGrid, marginBottom: 6, opacity: s.na ? 0.45 : 1 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: NAVY, textAlign: 'center' }}>{i + 1}</span>
              <AreaCell label={`Step ${i + 1} action`} value={s.action} onCommit={(v) => patchStep(s.id, { action: v })} />
              <BoxText bare label={`Step ${i + 1} target date`} type="date" value={s.targetDate} onCommit={(v) => patchStep(s.id, { targetDate: v })} />
              <TypeaheadSelect bare label={`Step ${i + 1} owner`} value={s.owner} options={owners} placeholder="Choose…" onCommit={(v) => patchStep(s.id, { owner: v })} />
              <span style={{ display: 'flex', justifyContent: 'center' }}>
                <input
                  type="checkbox"
                  aria-label={`Step ${i + 1} not applicable`}
                  checked={s.na}
                  onChange={(e) => patchStep(s.id, { na: e.target.checked })}
                  style={{ width: 16, height: 16, accentColor: PRIMARY, margin: 0, cursor: 'pointer' }}
                />
              </span>
              <RemoveBtn label={`Remove step ${i + 1}`} onClick={() => onPatch({ steps: doc.steps.filter((x) => x.id !== s.id) })} />
            </div>
          ))}
          <AddRow label="Add a step" onClick={() => onPatch({ steps: [...doc.steps, blankStep()] })} />
        </Section>

        <Section n={7} title="What you may receive in the mail or electronically">
          <FieldRow>
            <div style={{ flex: '1 1 300px', display: 'flex' }}>
              <MultiSelectBox
                label="You can expect to receive"
                width={2000}
                values={doc.expectToReceive}
                options={[...new Set([...EXPECT_TO_RECEIVE, ...doc.expectToReceive])]}
                onChange={(v) => onPatch({ expectToReceive: v })}
                onAddOption={(text) => onPatch({ expectToReceive: [...new Set([...doc.expectToReceive, text.trim()])].filter(Boolean) })}
              />
            </div>
            <TypeaheadSelect label="You may receive a letter from" grow value={doc.letterFrom} options={letterFrom} onCommit={(v) => onPatch({ letterFrom: v })} />
          </FieldRow>
          <FieldRow last>
            <BoxText label="Communicating or clarifying" grow value={doc.communicating} onCommit={(v) => onPatch({ communicating: v })} />
          </FieldRow>
          <Note>
            Examples: transfer confirmation, replacement notice, request for information, statement or check. Contact RWG if anything requires action or appears unclear.
          </Note>
        </Section>

        <Section n={8} title="Follow-up and completion">
          <FieldRow>
            <BoxText label="Next RWG update / contact date" type="date" width={220} value={doc.nextContactDate} onCommit={(v) => onPatch({ nextContactDate: v })} />
            <TypeaheadSelect label="Responsible team member" grow value={doc.responsible} options={team} onCommit={teamCommit('responsible')} />
          </FieldRow>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 24 }}>
            <Check label="Expectations reviewed with client" checked={doc.reviewedWithClient} onChange={(v) => onPatch({ reviewedWithClient: v })} />
            <Check label="Client knows whom to contact with questions" checked={doc.knowsContact} onChange={(v) => onPatch({ knowsContact: v })} />
          </div>
          <Note>Timing is an estimate; it may change based on carrier or custodian processing and any outstanding requirements.</Note>
        </Section>
        <PageFooter page={2} />
      </div>
    </>
  )
}
