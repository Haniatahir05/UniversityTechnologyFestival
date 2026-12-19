import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useFestival } from '../data/AppContext'
import { formatDateTime, formatPKR } from '../data/rules'
import { EmptyState, Field, FestivalClock, FormError, PageHeading, SelectField, StateTag } from '../components/UI'

const blankEvent = () => ({ code: '', title: '', description: '', format: 'Workshop', capacity: 12, fee: 0, opening: '2027-04-19T09:00', closing: '2027-04-19T12:00' })

function EventEditor({ eventRecord, festival, onSave, onCancel }) {
  const [form, setForm] = useState(() => eventRecord ? { ...eventRecord } : blankEvent())
  const [error, setError] = useState('')
  const isLocked = Boolean(eventRecord?.published && festival.clock >= eventRecord.opening)
  function change(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })) }
  async function submit(event) {
    event.preventDefault()
    try { await onSave(form); setError('') }
    catch (reason) { setError(reason.message) }
  }
  return <section className="form-card event-form-card"><div className="form-card-heading"><div><p className="eyebrow">{eventRecord ? `Event ${eventRecord.code}` : 'New event record'}</p><h2>{eventRecord ? 'Edit event' : 'Create Event'}</h2></div><button className="button button-quiet" type="button" onClick={onCancel}>Cancel</button></div><form className="form-stack event-form-grid" onSubmit={submit}>
    <Field label="Event code" name="code" value={form.code} onChange={change} required readOnly={Boolean(eventRecord)} hint="Uppercase English letters and digits only. Codes cannot be changed after creation." />
    <Field label="Title" name="title" value={form.title} onChange={change} required />
    <label className="field form-span" htmlFor="event-description"><span className="field-label">Description <span className="required-mark">*</span></span><textarea id="event-description" name="description" value={form.description} onChange={change} required rows="5" /></label>
    <SelectField label="Format" name="format" value={form.format} onChange={change} disabled={isLocked} options={[{ value: 'Workshop', label: 'Workshop' }, { value: 'Competition', label: 'Competition' }]} />
    <Field label="Capacity" name="capacity" type="number" value={form.capacity} onChange={change} required min="1" max="22" step="1" disabled={isLocked} hint="Whole entries, from 1 to 22." />
    <Field label="Entry fee (PKR)" name="fee" type="number" value={form.fee} onChange={change} required min="0" max="5500" step="1" disabled={isLocked} />
    <Field label="Opening time" name="opening" type="datetime-local" value={form.opening} onChange={change} required disabled={isLocked} />
    <Field label="Closing time" name="closing" type="datetime-local" value={form.closing} onChange={change} required disabled={isLocked} hint="Must be strictly before midnight on the first festival date." />
    <p className="form-hint form-span">Opening and closing times use Pakistan Standard Time (UTC+05:00).</p>
    {isLocked && <p className="form-hint form-span">This published event has opened. Only Title and Description can be changed.</p>}
    <FormError>{error}</FormError><div className="form-span form-actions"><button className="button button-rust" type="submit">Save</button><button className="button button-outline" type="button" onClick={onCancel}>Cancel</button></div>
  </form></section>
}

function formattedTimestamp(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-PK', { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function RegistrationRecord({ entry, event, clock, onWithdraw }) {
  const [reason, setReason] = useState('')
  const [withdrawalError, setWithdrawalError] = useState('')
  const [withdrawing, setWithdrawing] = useState(false)
  const roster = entry.roster || []
  const teamEntry = entry.entryType === 'CompetitionTeam'
  const canWithdraw = event.published && clock < event.closing && ['Confirmed', 'Waiting'].includes(entry.status)

  async function submitWithdrawal(submission) {
    submission.preventDefault()
    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      setWithdrawalError('Enter a withdrawal reason.')
      return
    }
    setWithdrawing(true)
    setWithdrawalError('')
    try {
      await onWithdraw(entry.id, trimmedReason)
      setReason('')
    } catch (error) {
      setWithdrawalError(error.message || 'The registration could not be withdrawn.')
    } finally {
      setWithdrawing(false)
    }
  }

  return <article className="organizer-registration-card">
    <div className="organizer-registration-heading"><div><span className="event-code">{entry.eventCode}</span><h3>{teamEntry ? 'Competition team entry' : entry.entryType === 'LegacyIndividual' ? 'Legacy individual competition entry' : 'Individual workshop entry'}</h3></div><span className={`entry-status status-${String(entry.status).toLowerCase()}`}>{entry.status}</span></div>
    {teamEntry && entry.captain && <p className="organizer-captain"><strong>Original captain:</strong> {entry.captain.name || 'Participant'}{entry.captain.email ? ` · ${entry.captain.email}` : ''}</p>}
    <div className="organizer-roster"><strong>{teamEntry ? 'Accepted team roster snapshot' : 'Participant'}</strong>{roster.length ? <ul>{roster.map((member) => <li key={member.userId}><span>{member.name || 'Participant'}{teamEntry && entry.captain?.userId === member.userId ? ' · Captain' : ''}</span><small>Division {member.division || '—'}{member.email ? ` · ${member.email}` : ''}</small></li>)}</ul> : <p>No participant details are available.</p>}</div>
    <dl className="organizer-registration-times"><div><dt>Submitted</dt><dd>{formattedTimestamp(entry.submittedAt)}</dd></div><div><dt>Confirmed</dt><dd>{formattedTimestamp(entry.confirmedAt)}</dd></div></dl>
    {entry.blockingReasons?.length > 0 && <div className="organizer-blockers"><strong>Blocking reasons</strong><ul>{entry.blockingReasons.map((item, index) => <li key={`${item.type}-${item.participant?.userId || index}`}>{item.participant?.name ? `${item.participant.name} · ` : ''}{item.message}{item.confirmedEntryCount !== undefined ? ` (${item.confirmedEntryCount} confirmed entries)` : ''}</li>)}</ul></div>}
    {canWithdraw && <form className="team-inline-form organizer-withdraw-form" onSubmit={submitWithdrawal}>
      <label className="field" htmlFor={`withdrawal-reason-${entry.id}`}><span className="field-label">Withdrawal reason</span><textarea id={`withdrawal-reason-${entry.id}`} value={reason} onChange={(change) => setReason(change.target.value)} required rows="2" maxLength="2000" /></label>
      {withdrawalError && <p className="form-error" role="alert">{withdrawalError}</p>}
      <button className="button button-quiet button-small" type="submit" disabled={withdrawing}>{withdrawing ? 'Withdrawing…' : 'Withdraw'}</button>
    </form>}
    {!canWithdraw && ['Confirmed', 'Waiting'].includes(entry.status) && <p className="subtle-note">Withdrawal is unavailable after event closing.</p>}
  </article>
}

function RegistrationInspection({ event, inspection, festival, onBack, loading, error, onRetry, onWithdraw }) {
  const clock = inspection?.clock || festival.clock
  const records = inspection?.registrations || []
  const confirmed = records.filter((entry) => entry.status === 'Confirmed')
  const waiting = inspection?.waitingQueue || []
  const history = records.filter((entry) => !['Confirmed', 'Waiting'].includes(entry.status))
  return <>
    <PageHeading eyebrow={`Event ${event.code}`} title="Event Registrations" description={event.title} action={<button className="button button-outline" type="button" onClick={onBack}>Back to Manage Events</button>} />
    <FestivalClock clock={clock} />
    <section className="organizer-inspection-summary"><div><span>Event state</span><StateTag event={event} clock={clock} /></div><div><span>Capacity</span><strong>{inspection?.event?.capacity ?? event.capacity}</strong></div><div><span>Occupancy</span><strong>{inspection?.event?.occupancy ?? event.registeredCount ?? 0}</strong></div><div><span>Vacancies</span><strong>{inspection?.event?.vacancies ?? Math.max(event.capacity - (event.registeredCount || 0), 0)}</strong></div><div><span>Waiting list</span><strong>{inspection?.waitingCount ?? 0}</strong></div></section>
    {loading && <div className="empty-state" role="status"><h3>Loading registrations</h3><p>Retrieving the owner-scoped event registration report…</p></div>}
    {!loading && error && <div className="restriction-panel"><p className="eyebrow">Registration report</p><h2>Unable to load registrations</h2><p>{error}</p><div className="form-actions"><button className="button button-rust" type="button" onClick={onRetry}>Try Again</button><button className="button button-outline" type="button" onClick={onBack}>Back to Manage Events</button></div></div>}
    {!loading && !error && inspection && <>
      <section className="section-block organizer-inspection-section"><div className="section-heading"><div><p className="eyebrow">Confirmed entries</p><h2>Confirmed</h2></div><span className="subtle-note">{confirmed.length} entries</span></div>{confirmed.length ? <div className="organizer-registration-list">{confirmed.map((entry) => <RegistrationRecord key={entry.id} entry={entry} event={event} clock={clock} onWithdraw={onWithdraw} />)}</div> : <EmptyState title="No confirmed entries" detail="Confirmed registrations for this event will appear here." />}</section>
      <section className="section-block organizer-inspection-section"><div className="section-heading"><div><p className="eyebrow">Priority order</p><h2>Waiting Queue</h2></div><span className="subtle-note">{waiting.length} claims · Division A, C, B, then request time</span></div>{waiting.length ? <div className="organizer-registration-list">{waiting.map((entry, index) => <div className="organizer-waiting-entry" key={entry.id}><span className="waiting-position">{String(index + 1).padStart(2, '0')}</span><RegistrationRecord entry={entry} event={event} clock={clock} onWithdraw={onWithdraw} /></div>)}</div> : <EmptyState title="No waiting claims" detail="There are no active entries waiting for a place." />}</section>
      {history.length > 0 && <section className="section-block organizer-inspection-section"><div className="section-heading"><div><p className="eyebrow">Preserved history</p><h2>Withdrawn and Expired</h2></div><span className="subtle-note">{history.length} records</span></div><div className="organizer-registration-list">{history.map((entry) => <RegistrationRecord key={entry.id} entry={entry} event={event} clock={clock} onWithdraw={onWithdraw} />)}</div></section>}
    </>}
  </>
}

export default function EventManagement() {
  const { data, user, createEvent, saveEvent, publishEvent, getOwnedEventRegistrations, withdrawRegistration, say } = useFestival()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [inspectionState, setInspectionState] = useState({ code: '', data: null, error: '', loading: false })
  const [inspectionRetry, setInspectionRetry] = useState(0)
  const owned = data.events.filter((event) => event.ownerId === user?.id)
  const inspectionRequested = searchParams.get('registrations')
  const inspectionEvent = owned.find((event) => event.code === inspectionRequested)

  useEffect(() => {
    if (!inspectionRequested || user?.role !== 'Organizer' || !inspectionEvent) return undefined
    let active = true
    getOwnedEventRegistrations(inspectionEvent.code).then((result) => {
      if (active) setInspectionState({ code: inspectionEvent.code, data: result, error: '', loading: false })
    }).catch((error) => {
      if (active) setInspectionState({ code: inspectionEvent.code, data: null, error: error.message || 'The registration report could not be loaded.', loading: false })
    })
    return () => { active = false }
  }, [inspectionRequested, inspectionEvent, user?.role, getOwnedEventRegistrations, inspectionRetry])

  if (!user || user.role !== 'Organizer') return <><PageHeading eyebrow="Organizer space" title="Manage Events" /><div className="restriction-panel"><p className="eyebrow">Restricted view</p><h2>Organizer access required</h2><p>Only organizers can manage event records. Sign in with an organizer account to continue.</p><Link className="button button-dark" to="/sign-in">Sign In</Link></div></>

  const editRequested = searchParams.get('edit')
  const editing = owned.find((event) => event.code === editRequested)
  const editDenied = Boolean(editRequested && !editing)
  const isCreating = searchParams.get('new') === '1'
  const showingForm = Boolean(editing || isCreating)
  const query = search.trim().toLocaleLowerCase()
  const filtered = owned.filter((event) => !query || event.title.toLocaleLowerCase().includes(query) || event.code.toLocaleLowerCase().includes(query)).sort((a, b) => a.code.localeCompare(b.code))

  function openEdit(event) { setSearchParams({ edit: event.code }) }
  function openInspection(event) { setSearchParams({ registrations: event.code }) }
  function startCreate() { setSearchParams({ new: '1' }) }
  function closeForm() { setSearchParams({}) }
  async function save(values) {
    if (editing) await saveEvent(editing.id, values)
    else await createEvent(values)
    say(editing ? `Event ${editing.code} saved.` : `Event ${values.code.toUpperCase()} created as a draft.`)
    closeForm()
  }
  async function togglePublication(event) {
    try { await publishEvent(event.id, !event.published); say(event.published ? `Event ${event.code} unpublished.` : `Event ${event.code} published.`) }
    catch (reason) { say(reason.message, 'error') }
  }
  async function withdrawOwnedRegistration(registrationId, reason) {
    const result = await withdrawRegistration(registrationId, reason)
    say(result?.message || `Registration for ${inspectionEvent.code} withdrawn.`)
    try {
      const refreshed = await getOwnedEventRegistrations(inspectionEvent.code)
      setInspectionState({ code: inspectionEvent.code, data: refreshed, error: '', loading: false })
    } catch (refreshError) {
      setInspectionState({ code: inspectionEvent.code, data: null, error: `Withdrawal succeeded, but the registration report could not refresh: ${refreshError.message}`, loading: false })
    }
    return result
  }

  if (inspectionRequested) {
    if (!inspectionEvent) return <><PageHeading eyebrow="Organizer space" title="Event Registrations" /><div className="restriction-panel"><p className="eyebrow">Restricted view</p><h2>Owned event not found</h2><p>This event is not part of your managed programme.</p><button className="button button-outline" type="button" onClick={() => setSearchParams({})}>Back to Manage Events</button></div></>
    const matchesRequestedCode = inspectionState.code === inspectionRequested
    const inspectionLoading = !matchesRequestedCode || inspectionState.loading
    const retryInspection = () => {
      setInspectionState({ code: inspectionRequested, data: null, error: '', loading: true })
      setInspectionRetry((value) => value + 1)
    }
    return <RegistrationInspection event={inspectionEvent} inspection={matchesRequestedCode ? inspectionState.data : null} festival={data.festival} onBack={() => setSearchParams({})} loading={inspectionLoading} error={matchesRequestedCode ? inspectionState.error : ''} onRetry={retryInspection} onWithdraw={withdrawOwnedRegistration} />
  }

  return <>
    <PageHeading eyebrow="Organizer space" title="Manage Events" description="Search, create and update the event records you own." action={!showingForm && <button className="button button-rust" type="button" onClick={startCreate}>Create Event</button>} />
    {editDenied && <FormError>You can only edit event records that you own. This event is not in your managed programme.</FormError>}
    {showingForm ? <EventEditor key={editing?.id || 'new-event'} eventRecord={editing} festival={data.festival} onSave={save} onCancel={closeForm} /> : <>
      <section className="filter-panel manage-filter"><label className="field search-field" htmlFor="owned-search"><span className="field-label">Search owned events</span><input id="owned-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title or code" /></label><span className="subtle-note">{owned.length} total · drafts included</span></section>
      {filtered.length ? <div className="management-list">{filtered.map((event) => <article className="management-row" key={event.id}><div className="management-primary"><span className="event-code">{event.code}</span><h3><Link className="management-title-link" to={`/events/${event.code}`}>{event.title}</Link></h3><span className="management-format">{event.format} · {formatPKR(event.fee)}</span></div><div className="management-state">{event.published ? <StateTag event={event} clock={data.festival.clock} /> : <span className="state-tag state-draft">Draft</span>}<small>Closes {formatDateTime(event.closing)}</small></div><div className="management-actions"><button type="button" className="button button-outline button-small" onClick={() => openEdit(event)}>Edit</button><button type="button" className="button button-quiet button-small" onClick={() => openInspection(event)}>Registrations</button>{event.published ? <button type="button" className="button button-quiet button-small" disabled={data.festival.clock >= event.opening} onClick={() => togglePublication(event)}>Unpublish</button> : <button type="button" className="button button-dark button-small" disabled={data.festival.clock >= event.opening} onClick={() => togglePublication(event)}>Publish</button>}</div></article>)}</div> : <div className="empty-state"><h3>No owned events match</h3><p>Try another title or code, or create an event record.</p><button className="button button-rust" type="button" onClick={startCreate}>Create Event</button></div>}
    </>}
  </>
}
