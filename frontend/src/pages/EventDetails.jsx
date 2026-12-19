import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useFestival } from '../data/AppContext'
import { eventState, formatDateTime, formatPKR } from '../data/rules'
import { PageHeading, RestrictionPanel, StateTag } from '../components/UI'

function teamCaptainId(team) {
  return String(team.captainId || team.captain?._id || team.captain?.id || '')
}

export default function EventDetails() {
  const { code } = useParams()
  const {
    data,
    user,
    say,
    registerForEvent,
    registerTeamForCompetition,
    createTeam,
  } = useFestival()
  const [pendingAction, setPendingAction] = useState('')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')
  const event = data.events.find((item) => item.code === code)
  const canView = event?.published || (event && user && (user.role === 'Admin' || (user.role === 'Organizer' && event.ownerId === user.id)))
  if (!event || !canView) return <><PageHeading eyebrow="The programme" title="Event Details" /><RestrictionPanel title="This event is not available">This event may be a private draft or the event code may be incorrect. Public event records are available from the Events catalogue.</RestrictionPanel></>

  const organizer = data.users.find((item) => item.id === event.ownerId)
  const registration = (data.registrations || []).filter((item) => item.eventId === event.id).sort((a, b) => new Date(b.submittedAt || b.registeredAt || 0) - new Date(a.submittedAt || a.registeredAt || 0))[0]
  const activeRegistration = registration && ['Confirmed', 'Waiting'].includes(registration.status)
  const state = eventState(event, data.festival.clock)
  const teams = (data.teams || []).filter((team) => team.eventCode === event.code)

  const vacancies = event.vacancies ?? Math.max(event.capacity - (event.registeredCount || 0), 0)

  async function perform(action, callback, fallback) {
    setPendingAction(action)
    setMessage('')
    try {
      const result = await callback()
      const success = result?.message || fallback
      setMessage(success)
      setMessageType('success')
      say(success)
    } catch (error) {
      setMessage(error.message)
      setMessageType('error')
      say(error.message, 'error')
    } finally {
      setPendingAction('')
    }
  }

  return <>
    <Link className="back-link" to="/events">← Back to Events</Link>
    <PageHeading eyebrow={`Event ${event.code}`} title="Event Details" description={event.title} action={<StateTag event={event} clock={data.festival.clock} />} />
    <div className="detail-layout"><article className="detail-main"><span className="format-label">{event.format}</span><h2>{event.title}</h2><p className="detail-description">{event.description}</p>
      <div className="detail-actions">
        {user?.role === 'Participant' && state === 'Open' && event.format === 'Workshop' && <button className="button button-rust" type="button" disabled={Boolean(pendingAction) || Boolean(activeRegistration)} onClick={() => perform('register', () => registerForEvent(event.id), 'Workshop request submitted.')}>{pendingAction === 'register' ? 'Submitting…' : activeRegistration ? registration.status : 'Register'}</button>}
        {user?.role === 'Participant' && state === 'Open' && event.format === 'Competition' && teams.length === 0 && !activeRegistration && <button className="button button-rust" type="button" disabled={Boolean(pendingAction)} onClick={() => perform('create-team', () => createTeam(event.code), 'Team created. Invite participants from your dashboard.')}>{pendingAction === 'create-team' ? 'Creating…' : 'Create Team'}</button>}
        {user?.role === 'Participant' && event.format === 'Competition' && teams.length > 0 && <div className="competition-entry-actions"><p className="subtle-note">Your competition teams</p>{teams.map((team) => {
          const captain = teamCaptainId(team) === user.id
          const teamHistory = (data.registrations || []).filter((item) => item.teamId === team.id).sort((a, b) => new Date(b.submittedAt || b.registeredAt || 0) - new Date(a.submittedAt || a.registeredAt || 0))
          const teamEntry = teamHistory[0]
          const hasActiveTeamEntry = teamHistory.some((item) => ['Confirmed', 'Waiting'].includes(item.status))
          const eligible = captain && !team.locked && team.members.length >= 3 && team.members.length <= 5 && state === 'Open' && !activeRegistration && !hasActiveTeamEntry
          return <div className="competition-team-entry" key={team.id}><span>{captain ? 'Captain' : 'Member'} · {team.members.length} accepted members · {teamEntry ? `Entry ${teamEntry.status}` : 'No entry submitted'}</span>{teamEntry ? <span className="entry-status status-confirmed">{teamEntry.status}</span> : eligible && <button className="button button-rust button-small" type="button" disabled={Boolean(pendingAction)} onClick={() => perform(`team-${team.id}`, () => registerTeamForCompetition(event.code, team.id), 'Team registration submitted.')}>{pendingAction === `team-${team.id}` ? 'Submitting…' : 'Submit Team Entry'}</button>}</div>
        })}</div>}
        {user?.role === 'Participant' && registration && <p className="registered-note">Your latest registration status: <span className={`entry-status status-${registration.status.toLowerCase()}`}>{registration.status}</span></p>}
        {user?.role !== 'Participant' && state === 'Open' && <p className="subtle-note">Sign in as a participant to register for this event.</p>}
        {message && <p className={messageType === 'error' ? 'form-error' : 'form-success'} role={messageType === 'error' ? 'alert' : 'status'}>{message}</p>}
      </div>
    </article>
    <aside className="detail-facts"><p className="eyebrow">Event information</p><dl><div><dt>Event code</dt><dd>{event.code}</dd></div><div><dt>Organizer</dt><dd>{organizer?.name || 'Festival team'}</dd></div><div><dt>Entry fee</dt><dd>{formatPKR(event.fee)}</dd></div><div><dt>Format</dt><dd>{event.format}</dd></div><div><dt>Capacity</dt><dd>{event.capacity} entries</dd></div><div><dt>Confirmed occupancy</dt><dd>{event.registeredCount || 0}/{event.capacity}</dd></div><div><dt>Available vacancies</dt><dd>{vacancies}</dd></div><div><dt>Waiting list</dt><dd>{event.waitingCount || 0} entries</dd></div><div><dt>Registration opens</dt><dd>{formatDateTime(event.opening)}</dd></div><div><dt>Registration closes</dt><dd>{formatDateTime(event.closing)}</dd></div><div><dt>Current registration state</dt><dd><StateTag event={event} clock={data.festival.clock} /></dd></div>{user?.role === 'Participant' && <div><dt>Your registration status</dt><dd>{event.registrationStatus || registration?.status || 'Not registered'}</dd></div>}</dl></aside></div>
  </>
}
