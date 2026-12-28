import { today, uid } from '../../lib/dates'
import type { Prospect } from '../../types'

/**
 * The Closing Document — the two-page form RWG fills in at a closing
 * meeting ("Closing Document" + "Setting Up Clear Expectations"). Field for
 * field it follows RWG_Closing_Document.docx; the blanks became boxes and
 * the lists below became drop-downs.
 */

export type ClosingSigner = {
  id: string
  name: string
  role: string
  signatures: number | null
  initials: number | null
  instructions: string
}

/** One line of expected income: where it comes from and how much a month. */
export type ClosingIncomeSource = { id: string; source: string; amount: number | null }

export type ClosingOtherItem = { id: string; item: string; owner: string; due: string }

export type ClosingStep = { id: string; action: string; targetDate: string; owner: string; na: boolean }

export type ClosingDoc = {
  id: string
  /** The Pipeline opportunity this was started from, if any. */
  prospectId: string | null
  client: string
  date: string
  preparedBy: string
  advisor: string

  // 1. Signatures & initials required
  signers: ClosingSigner[]

  // 2. Still needed / outstanding items — a checked box means "still needed".
  // (The four income fields below show in their own section, 3. Income.)
  needId: boolean
  needVoidedCheck: boolean
  needBankAccount: boolean
  needAbaRouting: boolean
  bankName: string
  monthlyIncomeNeeded: number | null
  /** Superseded by `incomeSources`; a figure saved here by an older version is moved there on load. */
  monthlyIncomeScheduled: number | null
  /** Expected / scheduled monthly income, one line per source. */
  incomeSources: ClosingIncomeSource[]
  firstDistributionDate: string
  distributionBasis: DistributionBasis
  otherItems: ClosingOtherItem[]

  // Check payable instructions
  /** What kind of fund the check is going into — picks which remembered payees are offered first. */
  fundType: string
  payableTo: string
  payableMemo: string
  deliveryMethod: string
  deliveryAddress: string
  payeeVerified: boolean
  payeeVerifiedBy: string

  // 4. Where the documents and funds will go
  submittedTo: string
  currentCustodian: string
  finalCustodian: string
  flowOfFunds: string
  timeframe: string
  estimatedCompletion: string
  callNeeded: CallNeeded
  callTargetDate: string
  callWith: string

  // 5. Anticipated steps
  steps: ClosingStep[]

  // 6. What you may receive
  expectToReceive: string[]
  letterFrom: string
  communicating: string

  // 7. Follow-up and completion
  nextContactDate: string
  responsible: string
  reviewedWithClient: boolean
  knowsContact: boolean

  createdAt: string
  updatedAt: string
}

/**
 * Bank account and ABA routing numbers are typed for the printed page only.
 * They are held in memory for the current visit and never written to
 * storage — the app stores no account numbers, by design (see README).
 */
export type ClosingSensitive = { accountNumber: string; abaRouting: string }

export type DistributionBasis = '' | 'gross' | 'net' | 'na'
export const DISTRIBUTION_BASIS_OPTIONS: { value: DistributionBasis; label: string }[] = [
  { value: '', label: '' },
  { value: 'gross', label: 'Gross' },
  { value: 'net', label: 'Net' },
  { value: 'na', label: 'N/A' },
]

export type CallNeeded = '' | 'yes' | 'no' | 'tbd'
export const CALL_NEEDED_OPTIONS: { value: CallNeeded; label: string }[] = [
  { value: '', label: '' },
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'tbd', label: 'TBD' },
]

/** The Word file's own "Flow of funds" drop-down, in its order. */
export const FLOW_OF_FUNDS = [
  'ACAT transfer',
  'Non-ACAT transfer',
  'Direct rollover',
  'Other rollover',
  '1035 exchange',
  'Check / wire',
  'Other',
]

export const SIGNER_ROLES = [
  'Owner',
  'Joint owner',
  'Spouse',
  'Annuitant',
  'Beneficiary',
  'Trustee',
  'Successor trustee',
  'Power of attorney (POA)',
  'Custodian',
  'Executor',
  'Advisor',
  'Other',
]

/** The Word file's examples for "Documents submitted to". */
export const SUBMITTED_TO = ['Pershing', 'Schwab', 'Ausdal Financial Partners', 'Signal Advisors', 'Carrier', 'Other']

export const TIMEFRAMES = [
  '3–5 business days',
  '5–7 business days',
  '7–10 business days',
  '2–3 weeks',
  '3–4 weeks',
  '4–6 weeks',
  '6–8 weeks',
]

export const DELIVERY_METHODS = [
  'Personal check received at meeting',
  'Mail to RWG office',
  'Mail directly to custodian / carrier',
  'Overnight delivery',
  'Wire',
  'ACH / electronic transfer',
  'N/A',
]

/** The Word file's examples for what the client may receive. */
export const EXPECT_TO_RECEIVE = [
  'Transfer confirmation',
  'Replacement notice',
  'Request for information',
  'Statement',
  'Check',
]

/**
 * Every FDIC-insured bank with a branch within 25 miles of Cleburne, Texas —
 * local, regional and national — from the FDIC's branch-location data
 * (api.fdic.gov/banks/locations, pulled 2026-12-26; distance measured from
 * downtown Cleburne to each branch). Credit unions are not FDIC banks and are
 * not in this list; the box still accepts any typed name.
 */
export const LOCAL_BANKS = [
  'American National Bank of Texas',
  'Austin County State Bank',
  'Bank of America',
  'Bank OZK',
  'Chase',
  'Ciera Bank',
  'Citizens National Bank of Texas',
  'Colonial Savings',
  'Cowboy Bank of Texas',
  'Fifth Third Bank',
  'First Command Bank',
  'First Financial Bank',
  'First National Bank of Burleson',
  'First National Bank of Granbury',
  'First National Bank Texas',
  'First United Bank',
  'Frost Bank',
  'Grandview Bank',
  'Harmony Bank',
  'Huntington National Bank',
  'InterBank',
  'NBT Financial Bank',
  'Pinnacle Bank',
  'PlainsCapital Bank',
  'PNC Bank',
  'Prosperity Bank',
  'Regions Bank',
  'Simmons Bank',
  'Southside Bank',
  'SouthState Bank',
  'Susser Bank',
  'Texas Exchange Bank',
  'TexasBank',
  'Wellington State Bank',
  'Wells Fargo',
  'Woodforest National Bank',
  'Worthington Bank',
]

/** Who prepared the document — single names and the usual combinations. */
export const PREPARED_BY = ['Gary', 'Rex', 'Jennifer', 'Gary and Rex', 'Gary and Jennifer', 'Rex and Gary', 'Rex and Jennifer', 'Gary, Rex and Jennifer']

/** The Advisor box offers exactly one name, and new documents start with it. */
export const ADVISOR = 'Rex Russell'

/** Where monthly income comes from — the Income section's Source drop-down. A new one typed in is remembered. */
export const INCOME_SOURCES = [
  'Social Security',
  'Social Security (spouse)',
  'RMDs',
  'Pension',
  'Annuity income',
  'IRA / retirement account withdrawals',
  'Investment account withdrawals',
  'Interest income',
  'Dividend income',
  'Salary',
  'Wages',
  'Self-employment income',
  'Part-time work',
  'Rental income',
  'Royalties (oil, gas, mineral)',
  'Trust distributions',
  'VA / disability benefits',
  'Alimony / support',
  'Other',
]

export const totalScheduledIncome = (d: ClosingDoc) => d.incomeSources.reduce((s, x) => s + (x.amount ?? 0), 0)

/** The Fund drop-down's starting choices; a new one typed in is remembered. */
export const FUND_TYPES = [
  'Alternative investment',
  'Annuity',
  'Brokerage account',
  'CD',
  'ETF',
  'Life insurance',
  'Managed account',
  'Money market',
  'Mutual fund',
  'REIT',
  'Other',
]

/**
 * What the check payable boxes have learned: fund types typed in beyond the
 * starting list, and every "make check payable to" wording used, filed under
 * the fund it was used for ('' when no fund was chosen). Grows as documents
 * are filled in, and outlives the documents themselves.
 */
export type ClosingLists = { fundTypes: string[]; payees: Record<string, string[]>; incomeSources: string[] }
export const EMPTY_CLOSING_LISTS: ClosingLists = { fundTypes: [], payees: {}, incomeSources: [] }

/** Adds a fund type and/or a payee wording to what's remembered; returns the same object when nothing is new. */
export function learnPayee(lists: ClosingLists, fundType: string, payee: string): ClosingLists {
  const fund = fundType.trim()
  const name = payee.trim()
  let next = lists
  if (fund && !FUND_TYPES.includes(fund) && !lists.fundTypes.includes(fund)) next = { ...next, fundTypes: [...next.fundTypes, fund] }
  if (name && !(next.payees[fund] ?? []).includes(name)) next = { ...next, payees: { ...next.payees, [fund]: [...(next.payees[fund] ?? []), name] } }
  return next
}

/** Adds a typed-in income source to what's remembered; returns the same object when it isn't new. */
export function learnIncomeSource(lists: ClosingLists, source: string): ClosingLists {
  const name = source.trim()
  if (!name || INCOME_SOURCES.includes(name) || lists.incomeSources.includes(name)) return lists
  return { ...lists, incomeSources: [...lists.incomeSources, name] }
}

/** Remembered payees for a fund first, then everything else remembered. */
export function payeesFor(lists: ClosingLists, fundType: string): string[] {
  const fund = fundType.trim()
  const own = lists.payees[fund] ?? []
  const rest = Object.entries(lists.payees).filter(([k]) => k !== fund).flatMap(([, v]) => v)
  return [...new Set([...own, ...rest])]
}

export function normalizeClosingLists(saved: unknown): ClosingLists {
  if (typeof saved !== 'object' || saved === null) return EMPTY_CLOSING_LISTS
  const v = saved as Record<string, unknown>
  const strings = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : [])
  const payees: Record<string, string[]> = {}
  if (typeof v.payees === 'object' && v.payees !== null) for (const [k, list] of Object.entries(v.payees)) payees[k] = strings(list)
  return { fundTypes: strings(v.fundTypes), payees, incomeSources: strings(v.incomeSources) }
}

export const ITEM_OWNERS = ['Client', 'RWG', 'Current custodian / carrier', 'Receiving custodian / carrier']

const DEFAULT_STEPS = [
  'Submit signed paperwork and confirm receipt.',
  'Client-assisted call / outgoing custodian authorization, if needed.',
  'Current custodian processes release / transfer of funds.',
  'Intermediate receipt and onward transfer, if applicable.',
  'Final receiving institution confirms funds received in good order.',
]

export const blankSigner = (): ClosingSigner => ({ id: uid(), name: '', role: '', signatures: null, initials: null, instructions: '' })
export const blankIncomeSource = (): ClosingIncomeSource => ({ id: uid(), source: '', amount: null })
export const blankOtherItem = (): ClosingOtherItem => ({ id: uid(), item: '', owner: '', due: '' })
export const blankStep = (action = ''): ClosingStep => ({ id: uid(), action, targetDate: '', owner: '', na: false })

export function blankClosingDoc(): ClosingDoc {
  const now = new Date().toISOString()
  return {
    id: uid(),
    prospectId: null,
    client: '',
    date: today(),
    preparedBy: '',
    advisor: ADVISOR,
    signers: [blankSigner(), blankSigner(), blankSigner()],
    needId: false,
    needVoidedCheck: false,
    needBankAccount: false,
    needAbaRouting: false,
    bankName: '',
    monthlyIncomeNeeded: null,
    monthlyIncomeScheduled: null,
    incomeSources: [blankIncomeSource()],
    firstDistributionDate: '',
    distributionBasis: '',
    otherItems: [blankOtherItem()],
    fundType: '',
    payableTo: '',
    payableMemo: '',
    deliveryMethod: '',
    deliveryAddress: '',
    payeeVerified: false,
    payeeVerifiedBy: '',
    submittedTo: '',
    currentCustodian: '',
    finalCustodian: '',
    flowOfFunds: '',
    timeframe: '',
    estimatedCompletion: '',
    callNeeded: '',
    callTargetDate: '',
    callWith: '',
    steps: DEFAULT_STEPS.map((s) => blankStep(s)),
    expectToReceive: [],
    letterFrom: '',
    communicating: '',
    nextContactDate: '',
    responsible: '',
    reviewedWithClient: false,
    knowsContact: false,
    createdAt: now,
    updatedAt: now,
  }
}

/** "Hoffman, Dale" → "Dale Hoffman"; anything without a comma is left alone. */
export function displayName(stored: string): string {
  const i = stored.indexOf(',')
  if (i === -1) return stored.trim()
  return `${stored.slice(i + 1).trim()} ${stored.slice(0, i).trim()}`.trim()
}

const unique = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))]

/** A closing document started from a Pipeline opportunity: who, and where the money is and is going. */
export function closingDocFromProspect(p: Prospect): ClosingDoc {
  const doc = blankClosingDoc()
  const client = displayName(p.name)
  const current = unique(p.assets.map((a) => a.heldAt)).join(', ')
  const final = unique(p.assets.map((a) => a.movingTo)).join(', ')
  return {
    ...doc,
    prospectId: p.id,
    client,
    signers: [{ ...blankSigner(), name: client, role: 'Owner' }, blankSigner(), blankSigner()],
    currentCustodian: current,
    finalCustodian: final,
    callWith: current,
  }
}

/** How many things are still outstanding on a document — the number shown on its card. */
export function outstandingCount(d: ClosingDoc): number {
  return (
    [d.needId, d.needVoidedCheck, d.needBankAccount, d.needAbaRouting].filter(Boolean).length +
    d.otherItems.filter((i) => i.item.trim()).length
  )
}

export const totalSignatures = (d: ClosingDoc) => d.signers.reduce((s, x) => s + (x.signatures ?? 0), 0)
export const totalInitials = (d: ClosingDoc) => d.signers.reduce((s, x) => s + (x.initials ?? 0), 0)

/** The standard ABA checksum — catches a mistyped or transposed routing digit. */
export function abaStatus(raw: string): 'empty' | 'incomplete' | 'valid' | 'invalid' {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return 'empty'
  if (digits.length < 9) return 'incomplete'
  if (digits.length > 9) return 'invalid'
  const d = [...digits].map(Number)
  const sum = 3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8])
  return sum % 10 === 0 ? 'valid' : 'invalid'
}

/** Fills in any field a document saved by an older version of the app doesn't have. */
export function normalizeClosingDoc(saved: ClosingDoc): ClosingDoc {
  const doc = { ...blankClosingDoc(), ...saved }
  // The single "expected / scheduled" figure became a list of sources.
  if (!Array.isArray(saved.incomeSources)) {
    doc.incomeSources = [{ ...blankIncomeSource(), amount: saved.monthlyIncomeScheduled ?? null }]
    doc.monthlyIncomeScheduled = null
  }
  // Renamed choice: carry documents saved under the old wording over to the new one.
  if (doc.deliveryMethod === 'Hand to RWG at the meeting') doc.deliveryMethod = 'Personal check received at meeting'
  return doc
}

export function isClosingDoc(value: unknown): value is ClosingDoc {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return typeof v.id === 'string' && Array.isArray(v.signers) && Array.isArray(v.steps)
}
