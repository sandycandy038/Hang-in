import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HeadphoneOff, Maximize2, Mic, MicOff, Minimize2, Phone, PhoneOff, Video, VideoOff, MonitorUp, MonitorStop } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { playSound } from '../lib/soundEffects';

const getIceServers = () => {
  const servers = [{ urls: 'stun:stun.l.google.com:19302' }];
  const { VITE_TURN_URL, VITE_TURN_USERNAME, VITE_TURN_CREDENTIAL } = import.meta.env;
  if (VITE_TURN_URL && VITE_TURN_USERNAME && VITE_TURN_CREDENTIAL) {
    servers.push({ urls: VITE_TURN_URL, username: VITE_TURN_USERNAME, credential: VITE_TURN_CREDENTIAL });
  }
  return servers;
};

export default function DirectCall({ user, partner, currentProfile, mediaDisabled }) {
  const [call, setCall] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [remoteScreenStream, setRemoteScreenStream] = useState(null);
  const [remoteScreenSharing, setRemoteScreenSharing] = useState(false);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [activeSpeakerId, setActiveSpeakerId] = useState(null);
  const [error, setError] = useState('');
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const peerRef = useRef(null);
  const callRef = useRef(null);
  const startingRef = useRef(false);
  const queuedIceRef = useRef([]);
  const callStateRef = useRef(null);
  const startCallRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const processedSignalsRef = useRef(new Set());

  callStateRef.current = call;

  useEffect(() => {
    if (call?.status !== 'incoming' && call?.status !== 'ringing') return undefined;
    return playSound('call', { loop: true, volume: 0.65 });
  }, [call?.id, call?.status]);

  const sendSignal = async (callId, recipientId, signalType, payload = {}) => {
    if (!user?.id || !recipientId) throw new Error('Call participant is unavailable.');
    const { data, error: insertError } = await supabase.from('dm_call_signals').insert({
      call_id: callId,
      sender_id: user.id,
      recipient_id: recipientId,
      signal_type: signalType,
      payload,
    }).select('id').single();
    if (insertError) throw insertError;
    if (signalType === 'invite' && data?.id) {
      const { error: pushError } = await supabase.functions.invoke('send-call-notification', { body: { signalId: data.id } });
      if (pushError) console.warn('Incoming call push could not be sent:', pushError.message);
    }
  };

  const cleanup = () => {
    peerRef.current?.close();
    peerRef.current = null;
    screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    screenStreamRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    setRemoteStream(null);
    setRemoteScreenStream(null);
    setRemoteScreenSharing(false);
    setSharingScreen(false);
    queuedIceRef.current = [];
    callRef.current = null;
    setCall(null);
    setMuted(false);
    setDeafened(false);
    setMinimized(false);
    setActiveSpeakerId(null);
  };

  const createPeer = (callInfo) => {
    if (peerRef.current) return peerRef.current;
    const peer = new RTCPeerConnection({ iceServers: getIceServers() });
    peerRef.current = peer;
    const localStream = localStreamRef.current;
    if (localStream) {
      localStream.getTracks().forEach((track) => peer.addTrack(track, localStream));
      if (!localStream.getVideoTracks().length) peer.addTransceiver('video', { direction: 'recvonly' });
    } else {
      peer.addTransceiver('audio', { direction: 'recvonly' });
      peer.addTransceiver('video', { direction: 'recvonly' });
    }
    peer.ontrack = ({ track, streams }) => {
      const stream = streams[0] || remoteStreamRef.current || new MediaStream();
      if (!streams[0] && !stream.getTracks().some((item) => item.id === track.id)) stream.addTrack(track);
      if (track.kind === 'video' && callInfo.kind === 'audio') {
        setRemoteScreenStream(stream);
        return;
      }
      remoteStreamRef.current = stream;
      setRemoteStream(stream);
      if (remoteVideoRef.current && remoteVideoRef.current.srcObject !== stream) remoteVideoRef.current.srcObject = stream;
    };
    peer.onicecandidate = ({ candidate }) => {
      if (candidate) sendSignal(callInfo.id, callInfo.partnerId, 'ice', { candidate: candidate.toJSON() }).catch((signalError) => setError(signalError.message));
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'connected') setCall((current) => current?.id === callInfo.id ? { ...current, status: 'connected' } : current);
      if (peer.connectionState === 'failed') setError('Connection failed. A TURN server may be needed for this network.');
    };
    return peer;
  };

  const flushIce = async (peer) => {
    const pending = queuedIceRef.current;
    queuedIceRef.current = [];
    await Promise.all(pending.map((candidate) => peer.addIceCandidate(candidate)));
  };

  const handleSignal = async (signal) => {
    if (signal.recipient_id !== user?.id || signal.sender_id === user?.id) return;
    const current = callRef.current;
    if (signal.signal_type === 'invite') {
      if (current) {
        await sendSignal(signal.call_id, signal.sender_id, 'reject', { reason: 'busy' }).catch(() => {});
        return;
      }
      const { data: profile } = await supabase.from('profiles').select('id, username, display_name, full_name, avatar_url, social_links').eq('id', signal.sender_id).maybeSingle();
      const next = { id: signal.call_id, partnerId: signal.sender_id, partner: profile, status: 'incoming', kind: signal.payload?.kind === 'video' ? 'video' : 'audio', outgoing: false };
      callRef.current = next;
      setCall(next);
      return;
    }
    if (!current || current.id !== signal.call_id || current.partnerId !== signal.sender_id) return;

    if (signal.signal_type === 'accept' && current.outgoing) {
      const peer = createPeer(current);
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await sendSignal(current.id, current.partnerId, 'offer', { description: peer.localDescription });
      setCall((value) => value?.id === current.id ? { ...value, status: 'connecting' } : value);
    } else if (signal.signal_type === 'offer' && !current.outgoing) {
      const peer = createPeer(current);
      await peer.setRemoteDescription(signal.payload.description);
      await flushIce(peer);
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      await sendSignal(current.id, current.partnerId, 'answer', { description: peer.localDescription });
      setCall((value) => value?.id === current.id ? { ...value, status: 'connecting' } : value);
    } else if (signal.signal_type === 'answer' && current.outgoing) {
      const peer = peerRef.current;
      if (!peer) return;
      await peer.setRemoteDescription(signal.payload.description);
      await flushIce(peer);
      setCall((value) => value?.id === current.id ? { ...value, status: 'connecting' } : value);
    } else if (signal.signal_type === 'renegotiate_offer') {
      const peer = peerRef.current;
      if (!peer) return;
      await peer.setRemoteDescription(signal.payload.description);
      await flushIce(peer);
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      await sendSignal(current.id, current.partnerId, 'renegotiate_answer', { description: peer.localDescription });
    } else if (signal.signal_type === 'renegotiate_answer') {
      const peer = peerRef.current;
      if (!peer) return;
      await peer.setRemoteDescription(signal.payload.description);
      await flushIce(peer);
    } else if (signal.signal_type === 'screen_share_started') {
      setRemoteScreenSharing(true);
    } else if (signal.signal_type === 'screen_share_stopped') {
      setRemoteScreenSharing(false);
      setRemoteScreenStream(null);
    } else if (signal.signal_type === 'ice' && signal.payload?.candidate) {
      const peer = peerRef.current;
      if (peer?.remoteDescription) await peer.addIceCandidate(signal.payload.candidate);
      else queuedIceRef.current.push(signal.payload.candidate);
    } else if (signal.signal_type === 'reject' || signal.signal_type === 'hangup') {
      playSound('done', { volume: 0.45 });
      cleanup();
    }
  };

  const handlersRef = useRef({});
  handlersRef.current = {
    cleanup,
    handleSignal: async (signal) => {
      if (!signal?.id || processedSignalsRef.current.has(signal.id)) return;
      processedSignalsRef.current.add(signal.id);
      if (processedSignalsRef.current.size > 500) processedSignalsRef.current.clear();
      await handleSignal(signal);
    },
  };

  useEffect(() => {
    if (!user?.id) return undefined;
    const channel = supabase.channel(`dm-call-signals:${user.id}`).on('postgres_changes', {
      event: 'INSERT', schema: 'public', table: 'dm_call_signals',
    }, ({ new: signal }) => { handlersRef.current.handleSignal(signal).catch((signalError) => setError(signalError.message || 'Call signaling failed.')); }).subscribe();
    const pollSignals = async () => {
      const since = new Date(Date.now() - 30_000).toISOString();
      const { data, error: pollError } = await supabase.from('dm_call_signals').select('*').eq('recipient_id', user.id).gt('created_at', since).order('created_at', { ascending: true }).limit(100);
      if (pollError) return;
      for (const signal of data || []) {
        try { await handlersRef.current.handleSignal(signal); }
        catch (signalError) { setError(signalError.message || 'Call signaling failed.'); }
      }
    };
    pollSignals();
    const pollTimer = window.setInterval(pollSignals, 1200);
    const onStartCallRequest = (event) => {
      const { kind, partner: targetPartner } = event.detail || {};
      startCallRef.current?.(kind === 'video' ? 'video' : 'audio', targetPartner);
    };
    window.addEventListener('hangin:start-dm-call', onStartCallRequest);
    return () => {
      window.removeEventListener('hangin:start-dm-call', onStartCallRequest);
      window.clearInterval(pollTimer);
      supabase.removeChannel(channel);
      handlersRef.current.cleanup();
    };
  }, [user?.id]);

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current && localVideoRef.current.srcObject !== localStreamRef.current) localVideoRef.current.srcObject = localStreamRef.current;
    if (remoteVideoRef.current && remoteStream && remoteVideoRef.current.srcObject !== remoteStream) remoteVideoRef.current.srcObject = remoteStream;
    if (remoteAudioRef.current) {
      if (remoteAudioRef.current.srcObject !== remoteStream) remoteAudioRef.current.srcObject = remoteStream;
      if (remoteStream) remoteAudioRef.current.play().catch(() => {});
    }
  }, [call, remoteStream]);

  useEffect(() => {
    if (!call || !peerRef.current) return undefined;
    let active = true;
    const updateSpeaker = async () => {
      try {
        const stats = await peerRef.current?.getStats();
        let speakerId = null;
        let loudest = 0.025;
        stats?.forEach((report) => {
          if (report.type === 'inbound-rtp' && report.kind === 'audio' && Number(report.audioLevel) > loudest) {
            loudest = Number(report.audioLevel);
            speakerId = call.partnerId;
          }
          if (report.type === 'outbound-rtp' && report.kind === 'audio' && Number(report.audioLevel) > loudest) {
            loudest = Number(report.audioLevel);
            speakerId = user?.id;
          }
        });
        if (active && speakerId) setActiveSpeakerId(speakerId);
      } catch { /* stats are optional; the mini call still shows the other participant */ }
    };
    const timer = window.setInterval(updateSpeaker, 450);
    updateSpeaker();
    return () => { active = false; window.clearInterval(timer); };
  }, [call?.id, call?.status, call?.partnerId, user?.id]);

  const startCall = async (kind, targetPartner = partner) => {
    if (!user?.id || !targetPartner?.id || mediaDisabled || callRef.current || startingRef.current) return;
    startingRef.current = true;
    setError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') throw new Error('Calls require a modern browser and HTTPS.');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === 'video' });
      localStreamRef.current = stream;
      const next = { id: crypto.randomUUID(), partnerId: targetPartner.id, partner: targetPartner, status: 'ringing', kind, outgoing: true };
      callRef.current = next;
      setMinimized(false);
      setCall(next);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      createPeer(next);
      await sendSignal(next.id, targetPartner.id, 'invite', { kind });
    } catch (callError) {
      cleanup();
      setError(callError.message || 'Could not start the call. Check your microphone and camera permissions.');
    } finally {
      startingRef.current = false;
    }
  };
  startCallRef.current = startCall;

  const acceptCall = async () => {
    const current = callRef.current;
    if (!current || current.outgoing || mediaDisabled) return;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Calls require HTTPS and a modern browser.');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: current.kind === 'video' });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      createPeer(current);
      const next = { ...current, status: 'connecting' };
      callRef.current = next;
      setMinimized(false);
      setCall(next);
      await sendSignal(current.id, current.partnerId, 'accept');
    } catch (callError) {
      setError(callError.message || 'Could not accept the call. Check your microphone and camera permissions.');
      cleanup();
    }
  };

  const rejectCall = async () => {
    const current = callRef.current;
    if (current) await sendSignal(current.id, current.partnerId, 'reject').catch(() => {});
    playSound('done', { volume: 0.45 });
    cleanup();
  };

  const hangUp = async () => {
    const current = callRef.current;
    if (current) await sendSignal(current.id, current.partnerId, 'hangup').catch(() => {});
    playSound('done', { volume: 0.45 });
    cleanup();
  };

  const toggleMute = () => {
    const next = !muted;
    localStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = !next; });
    setMuted(next);
  };

  const toggleDeafen = () => setDeafened((value) => !value);
  const toggleScreenShare = async () => {
    const current = callRef.current;
    const peer = peerRef.current;
    if (!current || current.status !== 'connected' || !peer || !navigator.mediaDevices?.getDisplayMedia) {
      setError('Screen sharing is unavailable in this browser or call.');
      return;
    }
    try {
      if (screenStreamRef.current) {
        const previous = screenStreamRef.current;
        screenStreamRef.current = null;
        const cameraTrack = localStreamRef.current?.getVideoTracks()[0] || null;
        const transceiver = peer.getTransceivers().find((item) => item.receiver?.track?.kind === 'video');
        if (transceiver) {
          await transceiver.sender.replaceTrack(cameraTrack);
          const needsOffer = !cameraTrack && transceiver.direction !== 'recvonly';
          if (!cameraTrack) transceiver.direction = 'recvonly';
          if (needsOffer) {
            const offer = await peer.createOffer();
            await peer.setLocalDescription(offer);
            await sendSignal(current.id, current.partnerId, 'renegotiate_offer', { description: peer.localDescription });
          }
        }
        previous.getTracks().forEach((track) => track.stop());
        if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
        setSharingScreen(false);
        await sendSignal(current.id, current.partnerId, 'screen_share_stopped');
        return;
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = stream.getVideoTracks()[0];
      if (!track) throw new Error('The screen capture did not provide a video track.');
      const transceiver = peer.getTransceivers().find((item) => item.receiver?.track?.kind === 'video');
      const needsOffer = !transceiver || !transceiver.direction?.includes('send');
      if (transceiver) {
        await transceiver.sender.replaceTrack(track);
        transceiver.direction = 'sendrecv';
      } else {
        peer.addTransceiver(track, { direction: 'sendrecv', streams: [stream] });
      }
      screenStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      setSharingScreen(true);
      track.onended = () => { if (screenStreamRef.current) void toggleScreenShare(); };
      if (needsOffer) {
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        await sendSignal(current.id, current.partnerId, 'renegotiate_offer', { description: peer.localDescription });
      }
      await sendSignal(current.id, current.partnerId, 'screen_share_started');
    } catch (shareError) {
      setError(shareError.message || 'Could not start screen sharing.');
    }
  };
  const displayName = call?.partner?.full_name || call?.partner?.display_name || call?.partner?.username || 'HangIn member';

  const profileColors = (profile, fallback = ['#24283b', '#5967ce']) => {
    const links = profile?.social_links || {};
    const primary = links.primary_color || fallback[0];
    const accent = links.accent_color || fallback[1];
    return { background: `linear-gradient(145deg, ${primary}, ${accent})`, borderColor: accent };
  };
  const callUi = ((call && !minimized) || (!call && error)) ? <div className="fixed inset-0 z-[2147483647] flex items-center justify-center overflow-y-auto bg-[#05060b]/90 p-3 backdrop-blur-xl sm:p-6" role="dialog" aria-modal="true" aria-label="Direct call">
      <section className="my-auto w-full max-w-4xl overflow-hidden rounded-[28px] border border-white/15 bg-[#11131c] shadow-[0_35px_120px_rgba(0,0,0,.75)]">
        {call && <>
          <header className="flex items-center gap-3 border-b border-white/10 bg-white/[0.025] px-5 py-4 sm:px-7"><img src={call.partner?.avatar_url || '/hangin-icon.png'} alt="" className="h-11 w-11 rounded-full border border-white/15 object-cover" /><div className="min-w-0 flex-1"><h2 className="truncate text-sm font-black text-white">{displayName}</h2><p className="mt-0.5 text-[11px] capitalize text-slate-400">{call.status === 'incoming' ? `Incoming ${call.kind} call` : call.status === 'ringing' ? 'Calling…' : call.status === 'connected' ? 'Connected' : 'Connecting…'}</p></div>{call.status !== 'incoming' && <><button type="button" onClick={toggleDeafen} title={deafened ? 'Enable incoming audio' : 'Deafen'} className={`rounded-xl p-2.5 ${deafened ? 'bg-rose-500/20 text-rose-200' : 'bg-white/[0.06] text-slate-300'}`}><HeadphoneOff className="h-4 w-4" /></button><button type="button" onClick={() => setMinimized(true)} title="Minimize call" aria-label="Minimize call" className="rounded-xl bg-white/[0.06] p-2.5 text-slate-200 transition hover:bg-white/10"><Minimize2 className="h-4 w-4" /></button></>}</header>
          {call.status !== 'incoming' && <div className="grid gap-3 bg-black/25 p-4 sm:grid-cols-2 sm:p-6">
            <article className="relative min-h-64 overflow-hidden rounded-2xl border bg-[#11131c] shadow-xl" style={{ ...profileColors(call.partner, ['#171927', '#545fc0']), borderWidth: activeSpeakerId === call.partnerId ? 2 : 1 }}>
              {remoteScreenStream ? <video autoPlay playsInline ref={(element) => { if (element && element.srcObject !== remoteScreenStream) element.srcObject = remoteScreenStream; }} className="absolute inset-0 h-full w-full object-contain" /> : call.kind === 'video' && <video ref={remoteVideoRef} autoPlay playsInline className="absolute inset-0 h-full w-full object-cover" />}
              <div className={`absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/25 p-4 ${(remoteScreenSharing || call.kind === 'video' && remoteStream?.getVideoTracks().length) ? 'bg-black/10' : ''}`}><img src={call.partner?.avatar_url || '/hangin-icon.png'} alt="" className="h-24 w-24 rounded-full border-4 border-white/50 object-cover shadow-2xl ring-8 ring-white/10" /><h3 className="max-w-full truncate text-base font-black text-white drop-shadow-lg">{displayName}</h3><span className="rounded-full border border-white/20 bg-black/35 px-3 py-1 text-[10px] font-bold text-white/80">{remoteScreenSharing ? 'Sharing screen' : call.status === 'connected' ? (call.kind === 'video' ? 'Live video' : 'In call') : call.status === 'ringing' ? 'Ringing…' : 'Connecting…'}</span></div>
              <span className="absolute bottom-3 left-3 rounded-lg border border-white/15 bg-black/45 px-2.5 py-1.5 text-[10px] font-bold text-white">{displayName}</span>
            </article>
            <article className="relative min-h-64 overflow-hidden rounded-2xl border bg-[#11131c] shadow-xl" style={{ ...profileColors(currentProfile, ['#20263a', '#576ad3']), borderWidth: activeSpeakerId === user?.id ? 2 : 1 }}>
              {(call.kind === 'video' || sharingScreen) && <video ref={localVideoRef} autoPlay muted playsInline className={`absolute inset-0 h-full w-full ${sharingScreen ? 'object-contain' : 'object-cover'}`} />}
              <div className={`absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/25 p-4 ${(call.kind === 'video' || sharingScreen) ? 'bg-black/10' : ''}`}><img src={currentProfile?.avatar_url || user?.user_metadata?.avatar_url || '/hangin-icon.png'} alt="" className="h-24 w-24 rounded-full border-4 border-white/50 object-cover shadow-2xl ring-8 ring-white/10" /><h3 className="max-w-full truncate text-base font-black text-white drop-shadow-lg">{currentProfile?.full_name || currentProfile?.display_name || currentProfile?.username || 'You'}</h3><span className="rounded-full border border-white/20 bg-black/35 px-3 py-1 text-[10px] font-bold text-white/80">{sharingScreen ? 'Sharing screen' : muted ? 'Microphone muted' : 'You'}</span></div>
              <span className="absolute bottom-3 left-3 rounded-lg border border-white/15 bg-black/45 px-2.5 py-1.5 text-[10px] font-bold text-white">You</span>
            </article>
          </div>}
          <footer className="flex items-center justify-center gap-3 border-t border-white/10 bg-white/[0.02] px-5 py-4">{call.status === 'incoming' ? <><button type="button" onClick={rejectCall} className="inline-flex items-center gap-2 rounded-xl bg-rose-500/15 px-5 py-3 text-xs font-black text-rose-100"><PhoneOff className="h-4 w-4" />Decline</button><button type="button" onClick={acceptCall} disabled={mediaDisabled} className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-xs font-black text-white disabled:opacity-40"><Phone className="h-4 w-4" />Accept</button></> : <><button type="button" onClick={toggleMute} title={muted ? 'Unmute microphone' : 'Mute microphone'} className={`rounded-xl p-3 ${muted ? 'bg-rose-500/20 text-rose-200' : 'bg-white/[0.07] text-white'}`}>{muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}</button>{call.status === 'connected' && <button type="button" onClick={() => void toggleScreenShare()} title={sharingScreen ? 'Stop screen sharing' : 'Share screen'} className={`rounded-xl p-3 ${sharingScreen ? 'bg-indigo-500/35 text-indigo-100' : 'bg-white/[0.07] text-white'}`}>{sharingScreen ? <MonitorStop className="h-5 w-5" /> : <MonitorUp className="h-5 w-5" />}</button>}{call.kind === 'video' && <span className="inline-flex items-center gap-1 rounded-xl bg-white/[0.05] px-3 py-3 text-[10px] font-bold text-slate-300"><Video className="h-4 w-4" />Video</span>}<button type="button" onClick={hangUp} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-xs font-black text-white hover:bg-rose-500"><PhoneOff className="h-4 w-4" />End call</button></>}</footer>
        </>}
        {error && <div role="alert" className="border-t border-rose-400/15 px-5 py-3 text-xs text-rose-200">{error}<button type="button" onClick={() => setError('')} className="ml-3 underline">Dismiss</button></div>}
      </section>
    </div> : null;

  return <>
    <audio ref={remoteAudioRef} autoPlay muted={deafened} playsInline className="hidden" />
    {partner && <><button type="button" onClick={() => startCall('audio')} disabled={mediaDisabled || !!call} title="Start voice call" aria-label="Start voice call" className="rounded-xl p-2.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"><Phone className="h-5 w-5" /></button>
    <button type="button" onClick={() => startCall('video')} disabled={mediaDisabled || !!call} title="Start video call" aria-label="Start video call" className="rounded-xl p-2.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"><Video className="h-5 w-5" /></button></>}
    {callUi && createPortal(callUi, document.body)}
    {call && minimized && createPortal(<section className="fixed bottom-4 right-4 z-[2147483647] w-[min(280px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-white/20 bg-[#202b57] shadow-[0_24px_70px_rgba(0,0,0,.75)]" style={{ borderColor: activeSpeakerId === user?.id ? currentProfile?.social_links?.accent_color || '#8b9cff' : call.partner?.social_links?.accent_color || '#8b9cff' }} aria-label="Minimized direct call">
      <div className="relative flex h-44 items-center justify-center overflow-hidden bg-gradient-to-br from-indigo-700 via-indigo-900 to-fuchsia-950">
        <div className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-fuchsia-400/20 blur-2xl" />
        <div className="relative z-10 flex flex-col items-center gap-2 rounded-2xl border border-white/20 bg-slate-950/45 px-6 py-3 text-center shadow-xl backdrop-blur-sm"><img onError={(event) => { event.currentTarget.src = '/hangin-icon.png'; }} src={activeSpeakerId === user?.id ? currentProfile?.avatar_url || user?.user_metadata?.avatar_url || '/hangin-icon.png' : call.partner?.avatar_url || '/hangin-icon.png'} alt="" className="h-14 w-14 rounded-full border-2 border-white/80 bg-slate-800 object-cover shadow-xl" /><p className="max-w-52 truncate text-xs font-black text-white">{activeSpeakerId === user?.id ? currentProfile?.full_name || currentProfile?.display_name || currentProfile?.username || 'You' : displayName}</p><span className="text-[9px] font-bold text-white/85">{activeSpeakerId ? 'Speaking now' : call.status === 'connected' ? 'In call' : call.status === 'ringing' ? 'Calling…' : 'Connecting…'}</span></div>
        <button type="button" onClick={() => setMinimized(false)} title="Restore call" aria-label="Restore call" className="absolute right-2 top-2 z-20 rounded-lg border border-white/15 bg-black/55 p-2 text-white backdrop-blur hover:bg-black/75"><Maximize2 className="h-4 w-4" /></button>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#11131c] p-2.5"><span className="min-w-0 flex-1 truncate text-[10px] font-bold text-slate-300">{call.partner?.username || 'HangIn member'} · {call.kind} call</span><button type="button" onClick={toggleMute} title={muted ? 'Unmute microphone' : 'Mute microphone'} className={`rounded-lg p-2 ${muted ? 'bg-rose-500/20 text-rose-200' : 'bg-white/[0.06] text-slate-200'}`}>{muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}</button><button type="button" onClick={hangUp} title="End call" className="rounded-lg bg-rose-500/15 p-2 text-rose-200 hover:bg-rose-500/25"><PhoneOff className="h-4 w-4" /></button></div>
    </section>, document.body)}
  </>;
}
