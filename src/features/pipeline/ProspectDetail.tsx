import { Fragment } from 'react'
import type { Asset, EditableListKey, Prospect, Settings, Stage } from '../../types'
import {
  ASSET_BLOTTER_TARGETS,
  ASSET_BLOTTER_TARGET_LABELS,
  ASSET_NEXT_ACTIONS,
  ASSET_NEXT_ACTION_LABELS,
  ASSET_STATUSES,
  ASSET_STATUS_LABELS,
  KIND_LABELS,
  NEXT_STEP_STATUSES,
  NEXT_STEP_STATUS_LABELS,
  displayTotal,
  findStage,
} from '../../types'
import { BORDER, DANGER, FG, MUTED, SUCCESS } from '../../ui/theme'
import { ActionBtn, BoxMoney, BoxPhone, BoxSelect, BoxText, FieldRow, Modal, MultiSelectBox, ReadOnlyBox, TypeaheadSelect } from '../../ui/primitives'
import { fmtMoney } from '../../lib/dates'
import { formatElapsed, useElapsedMs } from '../../lib/useElapsed'
import { ASSET_STATUS_COLOR } from './stageColors'

const ACCOUNT_TYPE_WIDTH = 120
const INVESTMENT_TYPE_WIDTH = 130

const opts = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
  values.map((v) => ({ value: v, label: labels[v] }))

const listOpts = (values: string[]) => values.map((v) => ({ value: v, label: v }))

// "Other" is a fallback, not a real name — pin it last instead of letting it
// sort wherever it happens to land alphabetically. Leading symbols ("$MKT")
// are ignored when comparing, so it files under M rather than ahead of A.
const sortKey = (v: string) => v.replace(/^[^a-z0-9]+/i, '')
const alphabetical = (values: string[]) =>
  [...values].sort((a, b) =>
    a === 'Other' ? 1 : b === 'Other' ? -1 : sortKey(a).localeCompare(sortKey(b), undefined, { sensitivity: 'base' }),
  )

// `Prospect.name` stays one "Last, First" string everywhere else in the app
// (board cards, search, duplicate) — only the Intake row shows it as two
// boxes, split/joined here rather than changing the stored shape.
function splitName(name: string): { last: string; first: string } {
  const i = name.indexOf(',')
  return i === -1 ? { last: name, first: '' } : { last: name.slice(0, i).trim(), first: name.slice(i + 1).trim() }
}

function joinName(last: string, first: string): string {
  const l = last.trim()
  const f = first.trim()
  if (!l) return f
  return f ? `${l}, ${f}` : l
}

/** The two account headings with a thin arrow running from the end of
 *  "Current Account" to the start of "Transition Account". Pure layout, no
 *  measuring: each heading keeps its text centered between two equal flex
 *  spacers, and the spacers on the facing sides carry the line, so it always
 *  meets the words however wide they render (and survives print zoom). */
function AccountHeadings() {
  const heading = { display: 'flex', alignItems: 'center', fontSize: 15, fontWeight: 700, color: FG, lineHeight: '20px' } as const
  const spacer = { flex: 1, position: 'relative', alignSelf: 'stretch' } as const
  // Pure black, 2.5px — the arrow is a landmark, so it's darker than body text.
  const ARROW = '#000'
  const line = { position: 'absolute', top: '50%', height: 2.5, marginTop: -1.25, background: ARROW, borderRadius: 1 } as const
  return (
    <div style={{ display: 'flex', gap: 8, margin: '24px 0 6px' }}>
      <div style={{ width: 499, ...heading }}>
        <span style={spacer} />
        <span>Current Account</span>
        <span style={spacer}>
          {/* Runs on across the 8px gap to the second heading's edge. */}
          <span style={{ ...line, left: 14, right: -8 }} />
        </span>
      </div>
      <div style={{ width: 539, ...heading }}>
        <span style={spacer}>
          <span style={{ ...line, left: 0, right: 9 }} />
          <span
            style={{
              position: 'absolute',
              right: 13,
              top: '50%',
              width: 10,
              height: 10,
              boxSizing: 'border-box',
              marginTop: -5,
              borderTop: `2.5px solid ${ARROW}`,
              borderRight: `2.5px solid ${ARROW}`,
              transform: 'translateX(3px) rotate(45deg)',
              borderTopRightRadius: 1,
            }}
          />
        </span>
        <span>Transition Account</span>
        <span style={spacer} />
      </div>
    </div>
  )
}

type Props = {
  prospect: Prospect
  settings: Settings
  onChange: (patch: Partial<Prospect>) => void
  onChangeStage: (stage: Stage) => void
  onAssetChange: (assetId: string, patch: Partial<Asset>) => void
  onAddAsset: () => void
  onDeleteAsset: (assetId: string) => void
  onAddNextStepSuggestion: (stage: string, text: string) => void
  /** Quietly saves a typed value that isn't already an option in that Settings list. */
  onAddListValue: (key: EditableListKey, text: string) => void
  onDelete: () => void
  onClose: () => void
  /** Cycles to the next opportunity in the same stage — only offered when there is one. */
  onNext?: () => void
  /** Opens a new record for the same person/contact info, with a blank deal. */
  onDuplicate: () => void
  /** Archives this record (or, if it's already archived, restores it). */
  onArchive: () => void
  /** Opens this opportunity's closing document, starting one if there isn't one yet. */
  onClosingDoc: () => void
}

export function ProspectDetail({
  prospect,
  settings,
  onChange,
  onChangeStage,
  onAssetChange,
  onAddAsset,
  onDeleteAsset,
  onAddNextStepSuggestion,
  onAddListValue,
  onDelete,
  onClose,
  onNext,
  onDuplicate,
  onArchive,
  onClosingDoc,
}: Props) {
  const total = displayTotal(prospect)
  const stageDef = findStage(settings.stages, prospect.stage)
  const offTrack = stageDef.offTrack
  const { last: lastName, first: firstName } = splitName(prospect.name)

  // The clock runs from the moment the opportunity was opened until every
  // account has landed — not the Stage (which can say "Funded" before the
  // last account actually settles), the per-asset Status.
  const isFunded = prospect.assets.length > 0 && prospect.assets.every((a) => a.status === 'funded')
  const elapsedMs = useElapsedMs(prospect.createdAt, isFunded)

  return (
    <Modal onClose={onClose} width={1600} printZoom={0.82}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
          padding: '14px 20px 8px',
          borderBottom: `1px solid ${BORDER}`,
          borderLeft: `4px solid ${stageDef.color}`,
          borderTopLeftRadius: 10,
        }}
      >
        <div>
          <div style={{ fontSize: 20, fontWeight: 700, color: FG }}>{prospect.name || 'Untitled opportunity'}</div>
          <div style={{ fontSize: 12, color: MUTED, marginTop: 3 }}>
            {stageDef.label}
            {offTrack && <span style={{ color: DANGER, fontWeight: 600 }}> · off track</span>}
          </div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: FG, fontVariantNumeric: 'tabular-nums' }}>{fmtMoney(total)}</div>
          <button
            className="no-print"
            onClick={onClose}
            aria-label="Close"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: MUTED, fontSize: 20, padding: '2px 6px', marginTop: 0, lineHeight: 1 }}
          >
            ×
          </button>
        </div>
      </div>

      <div className="modal-scroll" style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '8px 20px 16px' }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>
          Intake
        </div>
          <FieldRow>
            <BoxText label="Last Name" width={110} value={lastName} onCommit={(v) => onChange({ name: joinName(v, firstName) })} />
            <BoxText label="First Name" width={110} value={firstName} onCommit={(v) => onChange({ name: joinName(lastName, v) })} />
            <BoxText label="MI" width={50} value={prospect.middleInitial} onCommit={(v) => onChange({ middleInitial: v })} />
            <BoxSelect
              label="Type"
              width={100}
              value={prospect.kind}
              options={opts(['new-prospect', 'existing-client'] as const, KIND_LABELS)}
              onCommit={(v) => onChange({ kind: v })}
            />
            <TypeaheadSelect
              label="From"
              width={130}
              value={prospect.source}
              options={listOpts(settings.sources)}
              onCommit={(v) => {
                onChange({ source: v })
                onAddListValue('sources', v)
              }}
              placeholder="Type a source…"
            />
            <BoxText label="Referred By" width={150} value={prospect.referredBy} onCommit={(v) => onChange({ referredBy: v })} />
            <TypeaheadSelect
              label="Relationship"
              width={130}
              value={prospect.relationship}
              options={listOpts(settings.relationships)}
              onCommit={(v) => {
                onChange({ relationship: v })
                onAddListValue('relationships', v)
              }}
              placeholder="Type or choose…"
            />
            <ReadOnlyBox label="Start" width={140} value={formatElapsed(elapsedMs)} done={isFunded} />
          </FieldRow>
          <FieldRow>
            <BoxMoney label="Total" width={110} value={prospect.manualTotal} onCommit={(v) => onChange({ manualTotal: v })} />
            <BoxPhone label="Phone" width={140} value={prospect.phone} onCommit={(v) => onChange({ phone: v })} />
            <BoxText label="Email" width={240} type="email" value={prospect.email} onCommit={(v) => onChange({ email: v })} />
          </FieldRow>

          <AccountHeadings />
          {prospect.assets.map((asset, i) => (
          <Fragment key={asset.id}>
            <FieldRow marginBottom={2}>
              <TypeaheadSelect
                label="Account Type"
                width={ACCOUNT_TYPE_WIDTH}
                hideLabel={i > 0} centerLabel
                value={asset.kind}
                options={listOpts(settings.accountTypes)}
                onCommit={(v) => {
                  onAssetChange(asset.id, { kind: v })
                  onAddListValue('accountTypes', v)
                }}
                placeholder="Type a kind…"
              />
              <BoxMoney label="Amount" width={95} hideLabel={i > 0} centerLabel value={asset.amount} onCommit={(v) => onAssetChange(asset.id, { amount: v })} />
              <TypeaheadSelect
                label="Held At"
                width={130}
                hideLabel={i > 0} centerLabel
                value={asset.heldAt}
                options={listOpts(alphabetical(settings.custodiansHeldAt))}
                onCommit={(v) => {
                  onAssetChange(asset.id, { heldAt: v })
                  onAddListValue('custodiansHeldAt', v)
                }}
                placeholder="Type a firm…"
              />
              <MultiSelectBox
                label="Investment Type"
                width={INVESTMENT_TYPE_WIDTH}
                hideLabel={i > 0}
                centerLabel
                values={asset.currentInvestmentType}
                options={alphabetical(settings.investmentTypes)}
                onChange={(v) => onAssetChange(asset.id, { currentInvestmentType: v })}
                onAddOption={(t) => onAddListValue('investmentTypes', t)}
              />
              <TypeaheadSelect
                label="New Account Type"
                width={115}
                hideLabel={i > 0} centerLabel
                value={asset.newAccountType}
                options={listOpts(settings.accountTypes)}
                onCommit={(v) => {
                  onAssetChange(asset.id, { newAccountType: v })
                  onAddListValue('accountTypes', v)
                }}
                placeholder="Type a kind…"
              />
              <TypeaheadSelect
                label="New Custodian"
                width={140}
                hideLabel={i > 0} centerLabel
                value={asset.movingTo}
                options={listOpts(alphabetical(settings.custodiansMovingTo))}
                onCommit={(v) => {
                  onAssetChange(asset.id, { movingTo: v })
                  onAddListValue('custodiansMovingTo', v)
                }}
                placeholder="Type a firm…"
              />
              <MultiSelectBox
                label="Investment Type"
                width={INVESTMENT_TYPE_WIDTH}
                hideLabel={i > 0}
                centerLabel
                values={asset.investmentType}
                options={alphabetical(settings.investmentTypes)}
                onChange={(v) => onAssetChange(asset.id, { investmentType: v })}
                onAddOption={(t) => onAddListValue('investmentTypes', t)}
              />
              <TypeaheadSelect
                label="Product Name"
                width={130}
                hideLabel={i > 0} centerLabel
                value={asset.productName}
                options={listOpts(alphabetical(settings.productNames))}
                onCommit={(v) => {
                  onAssetChange(asset.id, { productName: v })
                  onAddListValue('productNames', v)
                }}
                placeholder="Type a product…"
              />
              {prospect.assets.length > 1 && (
                <button
                  className="b-del no-print"
                  title="Delete this account"
                  onClick={() => {
                    if (confirm('Delete this account?')) onDeleteAsset(asset.id)
                  }}
                  tabIndex={-1}
                  style={{ alignSelf: 'center' }}
                >
                  ×
                </button>
              )}
            </FieldRow>
            {/* Second line: Status, Next Action, and Move to Trade Blotter, indented
                one column (Account Type's width plus the row gap) so they start
                under Amount. */}
            <FieldRow indent={ACCOUNT_TYPE_WIDTH + 8}>
              <BoxSelect
                label="Status"
                width={110}
                hideLabel={i > 0} centerLabel
                value={asset.status}
                options={opts(ASSET_STATUSES, ASSET_STATUS_LABELS)}
                onCommit={(v) => onAssetChange(asset.id, { status: v })}
                color={ASSET_STATUS_COLOR[asset.status]}
              />
              <BoxSelect
                label="Next Action"
                width={180}
                hideLabel={i > 0} centerLabel
                value={asset.nextAction}
                options={opts(ASSET_NEXT_ACTIONS, ASSET_NEXT_ACTION_LABELS)}
                onCommit={(v) => onAssetChange(asset.id, { nextAction: v })}
              />
              <BoxSelect
                label={'Move to\nTrade Blotter'}
                width={140}
                hideLabel={i > 0}
                centerLabel
                value={asset.moveToBlotter}
                options={opts(ASSET_BLOTTER_TARGETS, ASSET_BLOTTER_TARGET_LABELS)}
                onCommit={(v) => onAssetChange(asset.id, { moveToBlotter: v })}
              />
            </FieldRow>
          </Fragment>
          ))}
          <button className="b-plus" style={{ marginBottom: 14 }} onClick={onAddAsset}>
            + Bridge Account
          </button>

          <div style={{ fontSize: 11, fontWeight: 700, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.05em', margin: '14px 0 8px' }}>
            Stage &amp; next step
          </div>
          <FieldRow last>
            <BoxSelect
              label="Status"
              width={130}
              value={prospect.stage}
              options={settings.stages.map((s) => ({ value: s.key, label: s.formLabel }))}
              onCommit={onChangeStage}
              color={stageDef.color}
            />
            <TypeaheadSelect
              label="Assigned To"
              width={140}
              value={prospect.assignedTo}
              options={listOpts(settings.teamMembers)}
              onCommit={(v) => {
                onChange({ assignedTo: v })
                onAddListValue('teamMembers', v)
              }}
              placeholder="Type a name…"
            />
            <TypeaheadSelect
              label="Next Step"
              grow
              value={prospect.nextStep}
              options={listOpts(settings.nextStepSuggestions[prospect.stage] ?? [])}
              onCommit={(v) => {
                onChange({ nextStep: v })
                onAddNextStepSuggestion(prospect.stage, v)
              }}
              placeholder="Choose a suggestion or type your own…"
            />
            <BoxSelect
              label="Next Step Status"
              width={130}
              value={prospect.nextStepStatus}
              options={opts(NEXT_STEP_STATUSES, NEXT_STEP_STATUS_LABELS)}
              onCommit={(v) => onChange({ nextStepStatus: v })}
            />
            <BoxText label="Next Step Due" type="date" width={140} value={prospect.nextStepOn} onCommit={(v) => onChange({ nextStepOn: v })} />
          </FieldRow>
      </div>

      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 20px', borderTop: `1px solid ${BORDER}` }}>
        <ActionBtn
          label="Delete opportunity"
          color={DANGER}
          onClick={() => {
            if (confirm(`Delete ${prospect.name || 'this opportunity'} and everything on it?`)) onDelete()
          }}
        />
        <div style={{ display: 'flex', gap: 8 }}>
          <ActionBtn label="Flagged" color={DANGER} active={prospect.flagged} onClick={() => onChange({ flagged: !prospect.flagged })} />
          {onNext && <ActionBtn label="Next" color={FG} onClick={onNext} />}
          <ActionBtn label="Duplicate" color={FG} onClick={onDuplicate} />
          <ActionBtn label="Closing Doc" color={FG} onClick={onClosingDoc} />
          <ActionBtn label="Print" color={FG} onClick={() => window.print()} />
          {/* Every field already saves on its own commit (onChange/onCommit),
              so there's nothing left to persist here — Save is deliberately
              not wired to onClose. Only the × next to the dollar total
              closes the record; Save staying open lets you keep working the
              same opportunity without reopening it. */}
          <ActionBtn label="Save" color={SUCCESS} onClick={() => {}} />
          <ActionBtn label={prospect.archived ? 'Unarchive' : 'Archive'} color={FG} onClick={onArchive} />
        </div>
      </div>
    </Modal>
  )
}
