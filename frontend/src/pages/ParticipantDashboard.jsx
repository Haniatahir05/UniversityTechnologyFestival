import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useFestival } from '../data/AppContext'
import { eventState, formatDateTime } from '../data/rules'
import { EmptyState, EventCard, FestivalClock, PageHeading, RestrictionPanel } from '../components/UI'

function idOf(value) {
  return String(value?._id || value?.id || value || '')
}

function dateLabel(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-PK', { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function Status({ value }) {
  return <span className={`entry-status status-${String(value || 'Unknown').toLowerCase()}`}>{value || 'Unknown'}</span>
}

function ParticipantDashboardContent() {
  const {
    data,
    user,
    say,
    transferCaptaincy,
    leaveTeam,
    sendTeamInvitation,
    revokeTeamInvitation,
    acceptInvitation,
    declineInvitation,
    withdrawRegistration,
    markNotificationRead,
  } = useFestival()
  const [pendingAction, setPendingAction] = useState('')
  const [inviteEmails, setInviteEmails] = useState({})
  const [captainSelections, setCaptainSelections] = useState({})

  const teams = data.teams || []
  const registrations = data.registrations || []
  const notifications = data.notifications || []
  const invitations = data.invitations || []
  const openEvents = data.events.filter((event) => event.published && eventState(event, data.festival.clock) === 'Open')
  const activeRegistrations = registrations.filter((entry) => entry.status === 'Confirmed' || entry.status === 'Waiting')

  async function runAction(key, action, fallback) {
    setPendingAction(key)
    try {
      const result = await action()
      say(result?.message || fallback)
      return result || true
    } catch (error) {
      say(error.message || 'The action could not be completed.', 'error')
      return null
    } finally {
      setPendingAction('')
    }
  }

  function eventForRegistration(registration) {
    return data.events.find((event) => event.id === registration.eventId) || null
  }

  function canWithdraw(registration, event) {
    if (!event || !event.published || data.festival.clock >= event.closing || !['Confirmed', 'Waiting'].includes(registration.status)) return false
    if (registration.entryType !== 'CompetitionTeam') return true
    return idOf(registration.originalCaptain?.userId) === user.id
  }

  if (!user || user.role !== 'Participant') return <><PageHeading eyebrow="Your festival" title="Participant Dashboard" /><RestrictionPanel>Sign in with a participant account to view events, teams, registrations and notifications.</RestrictionPanel></>

  return <>
    <PageHeading eyebrow="Participant space" title="Participant Dashboard" description={`Welcome, ${user.name}. Manage your entries, competition teams and festival notifications here.`} action={<Link className="button button-outline" to="/my-profile">My Profile</Link>} />
    <FestivalClock clock={data.festival.clock} />
    <div className="stat-strip"><div><span>Open events</span><strong>{openEvents.length}</strong></div><div><span>Active entries</span><strong>{activeRegistrations.length}</strong></div><div><span>Unread notifications</span><strong>{data.unreadNotificationCount || 0}</strong></div></div>

    <section className="section-block">
      <div className="section-heading"><div><p className="eyebrow">Registration is open</p><h2>Open events</h2></div><Link className="text-link" to="/events">See all events →</Link></div>
      {openEvents.length ? <div className="event-grid">{openEvents.map((event) => <EventCard key={event.id} event={event} clock={data.festival.clock} />)}</div> : <EmptyState title="No open events right now" detail="Check the programme for upcoming registration windows." />}
    </section>

    <section className="section-block">
      <div className="section-heading"><div><p className="eyebrow">Your history</p><h2>My Registrations</h2></div></div>
      {registrations.length ? <div className="participant-record-list">{registrations.map((registration) => {
        const event = eventForRegistration(registration)
        const withdrawing = pendingAction === `withdraw-${registration.id}`
        return <article className="participant-record" key={registration.id}>
          <div className="participant-record-heading"><div><span className="event-code">{registration.code}</span><h3>{event ? <Link to={`/events/${registration.code}`}>{registration.title}</Link> : registration.title}</h3><p>{registration.entryType === 'CompetitionTeam' ? 'Competition team' : registration.entryType === 'LegacyIndividual' ? 'Legacy individual competition entry' : 'Individual workshop'}</p></div><Status value={registration.status} /></div>
          <dl className="participant-record-facts"><div><dt>Submitted</dt><dd>{dateLabel(registration.submittedAt)}</dd></div><div><dt>Confirmed</dt><dd>{dateLabel(registration.confirmedAt)}</dd></div><div><dt>Event closes</dt><dd>{event ? formatDateTime(event.closing) : formatDateTime(registration.closing)}</dd></div></dl>
          {registration.withdrawalReason && <p className="withdrawal-reason"><strong>Withdrawal reason:</strong> {registration.withdrawalReason}</p>}
          {registration.expirationReason && <p className="subtle-note">Expired: {registration.expirationReason === 'EventClosed' ? 'registration closed' : registration.expirationReason}</p>}
          {canWithdraw(registration, event) && <button className="button button-quiet button-small" type="button" disabled={Boolean(pendingAction)} onClick={() => runAction(`withdraw-${registration.id}`, () => withdrawRegistration(registration.id), `Entry ${registration.code} withdrawn.`)}>{withdrawing ? 'Withdrawing…' : 'Withdraw'}</button>}
        </article>
      })}</div> : <EmptyState title="Nothing registered yet" detail="When you register for an event, your entry and its status will appear here." />}
    </section>

    <section className="section-block">
      <div className="section-heading"><div><p className="eyebrow">Competition teams</p><h2>My Teams</h2></div></div>
      {teams.length ? <div className="participant-team-list">{teams.map((team) => {
        const captain = idOf(team.captainId) === user.id
        const memberCount = team.members.length
        const event = team.event || data.events.find((item) => item.id === team.eventId)
        const teamRegistration = registrations.filter((entry) => entry.teamId === team.id).sort((a, b) => new Date(b.submittedAt || b.registeredAt || 0) - new Date(a.submittedAt || a.registeredAt || 0))[0]
        const canManage = !team.locked && event && event.published && eventState(event, data.festival.clock) === 'Open'
        const selection = captainSelections[team.id] || team.members.find((member) => member.userId !== user.id)?.userId || ''
        const teamPending = pendingAction.startsWith(`${team.id}:`)
        return <article className="participant-team" key={team.id}>
          <div className="participant-team-heading"><div><span className="event-code">{team.eventCode}</span><h3>{event?.title || team.eventCode}</h3><p>Captain: {team.captain?.name || 'Participant'} · {memberCount}/5 accepted members</p></div><span className={`entry-status ${team.locked ? 'status-confirmed' : 'status-waiting'}`}>{team.locked ? 'Roster locked' : 'Roster unlocked'}</span></div>
          <ul className="team-roster">{team.members.map((member) => <li key={member.userId}><span>{member.user?.name || 'Participant'}{member.userId === team.captainId ? ' · Captain' : ''}</span><small>{member.user?.email || ''}</small></li>)}</ul>
          <p className="team-entry-state">Team entry: {teamRegistration ? <Status value={teamRegistration.status} /> : 'Not submitted'}</p>
          {captain && canManage && memberCount >= 2 && <form className="team-inline-form" onSubmit={(eventSubmit) => { eventSubmit.preventDefault(); runAction(`${team.id}:captain`, () => transferCaptaincy(team.id, selection), 'Captaincy transferred.') }}>
            <label className="field"><span className="field-label">Transfer captaincy to</span><select value={selection} onChange={(eventChange) => setCaptainSelections((current) => ({ ...current, [team.id]: eventChange.target.value }))}>{team.members.filter((member) => member.userId !== user.id).map((member) => <option key={member.userId} value={member.userId}>{member.user?.name || member.user?.email || 'Accepted member'}</option>)}</select></label>
            <button className="button button-outline button-small" type="submit" disabled={teamPending || !selection}>{teamPending ? 'Saving…' : 'Transfer'}</button>
          </form>}
          {captain && canManage && memberCount < 5 && <form className="team-inline-form" onSubmit={async (eventSubmit) => { eventSubmit.preventDefault(); const result = await runAction(`${team.id}:invite`, () => sendTeamInvitation(team.id, inviteEmails[team.id] || ''), 'Invitation sent.'); if (result) setInviteEmails((current) => ({ ...current, [team.id]: '' })) }}>
            <label className="field"><span className="field-label">Invite participant by email</span><input type="email" required value={inviteEmails[team.id] || ''} onChange={(eventChange) => setInviteEmails((current) => ({ ...current, [team.id]: eventChange.target.value }))} placeholder="participant@university.edu" /></label>
            <button className="button button-dark button-small" type="submit" disabled={teamPending}>{teamPending ? 'Sending…' : 'Invite'}</button>
          </form>}
          {captain && team.pendingInvitations?.length > 0 && <div className="team-invitation-list"><h4>Outstanding invitations</h4>{team.pendingInvitations.map((invitation) => <div className="team-invitation-row" key={invitation.id}><span>{invitation.recipientEmail}</span><button className="button button-quiet button-small" type="button" disabled={teamPending} onClick={() => runAction(`${team.id}:revoke:${invitation.id}`, () => revokeTeamInvitation(team.id, invitation.id), 'Invitation revoked.')}>Revoke</button></div>)}</div>}
          {!captain && canManage && <button className="button button-outline button-small" type="button" disabled={teamPending} onClick={() => runAction(`${team.id}:leave`, () => leaveTeam(team.id), 'You left the team.')}>{teamPending ? 'Leaving…' : 'Leave Team'}</button>}
          {captain && !canManage && !team.locked && <p className="subtle-note">Transfer captaincy before leaving. Team membership changes are available while registration is open.</p>}
        </article>
      })}</div> : <EmptyState title="You are not in a competition team" detail="Open a competition event to create a team and invite registered participants." />}
    </section>

    <section className="section-block">
      <div className="section-heading"><div><p className="eyebrow">Invitations</p><h2>Received Invitations</h2></div></div>
      {invitations.length ? <div className="participant-invitation-list">{invitations.map((invitation) => {
        const busy = pendingAction === `invitation-${invitation.id}`
        return <article className="participant-invitation" key={invitation.id}><div><span className="event-code">{invitation.eventCode}</span><h3>{invitation.senderName || 'A participant'} invited you to join a team</h3><p>Invited {dateLabel(invitation.createdAt)} · Expires {dateLabel(invitation.expiresAt)}</p></div><div className="form-actions"><button className="button button-rust button-small" type="button" disabled={Boolean(pendingAction)} onClick={() => runAction(`invitation-${invitation.id}`, () => acceptInvitation(invitation.id), 'Invitation accepted.')}>{busy ? 'Saving…' : 'Accept'}</button><button className="button button-outline button-small" type="button" disabled={Boolean(pendingAction)} onClick={() => runAction(`invitation-${invitation.id}`, () => declineInvitation(invitation.id), 'Invitation declined.')}>Decline</button></div></article>
      })}</div> : <EmptyState title="No outstanding invitations" detail="Team invitations sent to your participant account will appear here." />}
    </section>

    <section className="section-block">
      <div className="section-heading"><div><p className="eyebrow">Festival updates</p><h2>Notifications <span className="unread-count">{data.unreadNotificationCount || 0} unread</span></h2></div></div>
      {notifications.length ? <div className="notification-list">{notifications.map((notification) => <article className={`notification-row ${notification.readAt ? 'is-read' : 'is-unread'}`} key={notification.id}>
        <div><span className="event-code">{notification.eventCode} · {notification.action}</span><p>{notification.message}</p><time dateTime={notification.createdAt}>{dateLabel(notification.createdAt)}</time></div>
        {!notification.readAt && <button className="button button-quiet button-small" type="button" disabled={Boolean(pendingAction)} onClick={() => runAction(`notification-${notification.id}`, () => markNotificationRead(notification.id), 'Notification marked as read.')}>{pendingAction === `notification-${notification.id}` ? 'Saving…' : 'Mark as read'}</button>}
      </article>)}</div> : <EmptyState title="No notifications yet" detail="Registration and team updates will appear here." />}
    </section>
  </>
}

export default function ParticipantDashboard() {
  return <ParticipantDashboardContent />
}
