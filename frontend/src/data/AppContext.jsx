import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { festivalService } from '../services/festivalService'

const AppContext = createContext(null)

export function AppProvider({ children, service = festivalService }) {
  const [data, setData] = useState(null)
  const [userId, setUserId] = useState(() => service.loadSession())
  const [notice, setNotice] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadVersion, setReloadVersion] = useState(0)
  const user = data?.users.find((item) => item.id === userId) || null

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => service.loadState()).then((initialData) => {
      if (!active) return
      setData(initialData)
      const resolvedUserId = initialData.sessionUserId || service.loadSession()
      setUserId(initialData.users.some((item) => item.id === resolvedUserId) ? resolvedUserId : '')
      setLoadError('')
    }).catch((error) => {
      if (active) setLoadError(error.message || 'The festival data could not be loaded.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [service, reloadVersion])

  useEffect(() => { if (data) service.persistState(data) }, [data, service])
  useEffect(() => { service.persistSession(userId) }, [userId, service])

  const retryLoad = useCallback(() => {
    setLoading(true)
    setLoadError('')
    setReloadVersion((version) => version + 1)
  }, [])

  const say = useCallback((message, type = 'success') => {
    setNotice({ message, type, key: Date.now() })
  }, [])

  const signIn = useCallback(async (email, password) => {
    const found = await service.signIn(data, email, password)
    const refreshedData = await service.loadState()
    setData(refreshedData)
    setUserId(found.id)
    return found
  }, [data, service])

  const signOut = useCallback(async () => {
    try { await service.signOut() }
    finally { setUserId('') }
  }, [service])

  const registerParticipant = useCallback(async (values) => {
    const result = await service.registerParticipant(data, values)
    setData(result.data)
    setUserId(result.user.id)
    return result.user
  }, [data, service])

  const saveProfile = useCallback(async (values) => {
    setData(await service.saveProfile(data, user, values))
  }, [data, service, user])

  const createEvent = useCallback(async (values) => {
    setData(await service.createEvent(data, user, values))
  }, [data, service, user])

  const saveEvent = useCallback(async (eventId, values) => {
    setData(await service.saveEvent(data, user, eventId, values))
  }, [data, service, user])

  const publishEvent = useCallback(async (eventId, published) => {
    setData(await service.setEventPublication(data, user, eventId, published))
  }, [data, service, user])

  const getOwnedEventRegistrations = useCallback(async (eventCode) => {
    if (typeof service.getOwnedEventRegistrations !== 'function') throw new Error('Registration inspection requires the festival API connection.')
    return service.getOwnedEventRegistrations(data, user, eventCode)
  }, [data, service, user])

  const saveFestival = useCallback(async (values) => {
    setData(await service.saveFestival(data, user, values))
  }, [data, service, user])

  const advanceClock = useCallback(async (clock) => {
    setData(await service.advanceClock(data, user, clock))
  }, [data, service, user])

  const createUser = useCallback(async (values) => {
    setData(await service.createUser(data, user, values))
  }, [data, service, user])

  const runParticipantAction = useCallback(async (method, ...args) => {
    if (typeof service[method] !== 'function') throw new Error('This participant action requires the festival API connection.')
    const result = await service[method](data, user, ...args)
    if (result?.festival && result?.events) setData(result)
    else setData(await service.loadState())
    return result
  }, [data, service, user])

  const registerForEvent = useCallback((eventId) => runParticipantAction('registerForEvent', eventId), [runParticipantAction])
  const registerTeamForCompetition = useCallback((eventCode, teamId) => runParticipantAction('registerTeamForCompetition', eventCode, teamId), [runParticipantAction])
  const createTeam = useCallback((eventCode) => runParticipantAction('createTeam', eventCode), [runParticipantAction])
  const transferCaptaincy = useCallback((teamId, memberId) => runParticipantAction('transferCaptaincy', teamId, memberId), [runParticipantAction])
  const leaveTeam = useCallback((teamId) => runParticipantAction('leaveTeam', teamId), [runParticipantAction])
  const sendTeamInvitation = useCallback((teamId, email) => runParticipantAction('sendTeamInvitation', teamId, email), [runParticipantAction])
  const revokeTeamInvitation = useCallback((teamId, invitationId) => runParticipantAction('revokeTeamInvitation', teamId, invitationId), [runParticipantAction])
  const acceptInvitation = useCallback((invitationId) => runParticipantAction('acceptInvitation', invitationId), [runParticipantAction])
  const declineInvitation = useCallback((invitationId) => runParticipantAction('declineInvitation', invitationId), [runParticipantAction])
  const withdrawRegistration = useCallback((registrationId, reason) => runParticipantAction('withdrawRegistration', registrationId, reason), [runParticipantAction])
  const markNotificationRead = useCallback((notificationId) => runParticipantAction('markNotificationRead', notificationId), [runParticipantAction])

  const value = useMemo(() => ({ data, user, notice, setNotice, say, signIn, signOut, registerParticipant, saveProfile, createEvent, saveEvent, publishEvent, getOwnedEventRegistrations, saveFestival, advanceClock, createUser, registerForEvent, registerTeamForCompetition, createTeam, transferCaptaincy, leaveTeam, sendTeamInvitation, revokeTeamInvitation, acceptInvitation, declineInvitation, withdrawRegistration, markNotificationRead }), [data, user, notice, say, signIn, signOut, registerParticipant, saveProfile, createEvent, saveEvent, publishEvent, getOwnedEventRegistrations, saveFestival, advanceClock, createUser, registerForEvent, registerTeamForCompetition, createTeam, transferCaptaincy, leaveTeam, sendTeamInvitation, revokeTeamInvitation, acceptInvitation, declineInvitation, withdrawRegistration, markNotificationRead])

  if (loading) return <main className="connection-screen"><div className="connection-card"><p className="eyebrow">University Technology Festival</p><h1>Loading the programme</h1><p>Connecting to the festival service…</p></div></main>
  if (loadError || !data) return <main className="connection-screen"><div className="connection-card"><p className="eyebrow">Festival service</p><h1>Unable to load the programme</h1><p>{loadError || 'The service did not return festival data.'}</p><button className="button button-rust" type="button" onClick={retryLoad}>Try Again</button><small>For a local-only preview, set VITE_DATA_SOURCE=mock.</small></div></main>

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// This module exposes a provider and its hook; neither is a rendered component.
// oxlint-disable-next-line react/only-export-components
export function useFestival() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useFestival must be used inside AppProvider.')
  return context
}
