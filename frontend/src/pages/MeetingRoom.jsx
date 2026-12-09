import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiBaseUrl } from '../utils/env';
import { socket as globalSocket } from '../utils/socket';
import * as mediasoupClient from 'mediasoup-client';
import {
  Mic, MicOff, Video, VideoOff, Monitor, MonitorOff,
  MessageSquare, Users, PhoneOff, Lock, Unlock,
  UserCheck, UserX, Send, X, LogOut
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

const MeetingRoom = () => {
  const { t: _t } = useI18n();
  const { meetingCode } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Meeting state
  const [phase, setPhase] = useState('preview'); // preview | lobby | meeting | ended | error
  const [meeting, setMeeting] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Media state
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCamOn, setIsCamOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  // Peers & streams
  const [peers, setPeers] = useState(new Map()); // socketId -> { userId, userName, consumers: Map<consumerId, {track, kind}> }
  const [lobbyUsers, setLobbyUsers] = useState([]);

  // Panels
  const [showChat, setShowChat] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [isLocked, setIsLocked] = useState(false);

  // Refs
  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const deviceRef = useRef(null);
  const sendTransportRef = useRef(null);
  const recvTransportRef = useRef(null);
  const audioProducerRef = useRef(null);
  const videoProducerRef = useRef(null);
  const screenProducerRef = useRef(null);
  const chatEndRef = useRef(null);
  const peerVideosRef = useRef({});

  const userName = user ? `${user.first_name} ${user.last_name}` : 'Guest';

  const getAuthHeaders = () => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${localStorage.getItem('crm_token')}`
  });

  // Fetch meeting info
  useEffect(() => {
    const fetchMeeting = async () => {
      try {
        const res = await fetch(`${apiBaseUrl}/core/meetings.php?action=get&code=${meetingCode}`, {
          headers: getAuthHeaders()
        });
        const data = await res.json();
        if (data.success) {
          setMeeting(data.data);
          if (data.data.status === 'ended') {
            setPhase('ended');
          }
        } else {
          setErrorMsg(data.error || 'Meeting not found');
          setPhase('error');
        }
      } catch (err) {
        setErrorMsg('Failed to load meeting');
        setPhase('error');
      }
    };
    fetchMeeting();
  }, [meetingCode]);

  // Start local preview
  useEffect(() => {
    if (phase === 'preview') {
      startLocalPreview();
    }
    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, [phase]);

  const startLocalPreview = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: 'user' } });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.warn('Could not get media devices for preview:', err);
      // Still allow joining without camera
    }
  };

  // Set consumer video element srcObject
  const setConsumerVideo = useCallback((socketId, consumerId, track) => {
    setPeers(prev => {
      const next = new Map(prev);
      const peer = next.get(socketId);
      if (peer) {
        peer.consumers.set(consumerId, { track, kind: track.kind });
        next.set(socketId, { ...peer, consumers: new Map(peer.consumers) });
      }
      return next;
    });
  }, []);

  // Join meeting flow
  const handleJoinMeeting = async () => {
    try {
      // API join request
      const res = await fetch(`${apiBaseUrl}/core/meetings.php?action=join`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ code: meetingCode })
      });
      const data = await res.json();

      if (!data.success) {
        setErrorMsg(data.error || 'Cannot join meeting');
        setPhase('error');
        return;
      }

      setIsHost(String(data.data?.created_by) === String(user?.id));

      if (data.participant_status === 'in_lobby') {
        setPhase('lobby');
        // Send lobby request via socket
        globalSocket?.emit('meeting:lobby-request', { 
          meetingCode, 
          userName, 
          participantId: data.participant?.id 
        });

        // Listen for admission
        globalSocket?.on('meeting:admitted', () => {
          setPhase('meeting');
          joinMediasoupRoom();
        });
        globalSocket?.on('meeting:denied', () => {
          setErrorMsg('The host denied your request to join.');
          setPhase('error');
        });
      } else {
        // Auto-admitted
        setPhase('meeting');
        joinMediasoupRoom();
      }
    } catch (err) {
      setErrorMsg('Failed to join meeting');
      setPhase('error');
    }
  };

  // Join the mediasoup room via socket
  const joinMediasoupRoom = useCallback(async () => {
    if (!globalSocket) return;

    globalSocket.emit('meeting:join', { meetingCode, userName }, async (response) => {
      if (response.error) {
        setErrorMsg(response.error);
        setPhase('error');
        return;
      }

      const { rtpCapabilities, existingPeers, chatHistory } = response;
      setChatMessages(chatHistory || []);

      // Create mediasoup Device
      try {
        const device = new mediasoupClient.Device();
        await device.load({ routerRtpCapabilities: rtpCapabilities });
        deviceRef.current = device;

        // Create send transport
        await createSendTransport(device);

        // Create recv transport
        await createRecvTransport(device);

        // Produce audio & video
        await produceMedia();

        // Add existing peers
        const peerMap = new Map();
        for (const ep of existingPeers) {
          peerMap.set(ep.socketId, {
            userId: ep.userId,
            userName: ep.userName,
            consumers: new Map()
          });
          // Consume their existing producers
          for (const prod of ep.producers) {
            await consumeProducer(device, ep.socketId, prod.producerId);
          }
        }
        setPeers(peerMap);

      } catch (err) {
        console.error('[MeetingRoom] mediasoup setup error:', err);
        setErrorMsg('Failed to set up media connection');
      }
    });

    // Socket event listeners for meeting
    globalSocket.on('meeting:user-joined', (data) => {
      console.log('[Meeting] User joined:', data.userName);
      setPeers(prev => {
        const next = new Map(prev);
        next.set(data.socketId, {
          userId: data.userId,
          userName: data.userName,
          consumers: new Map()
        });
        return next;
      });
    });

    globalSocket.on('meeting:user-left', (data) => {
      console.log('[Meeting] User left:', data.userId);
      setPeers(prev => {
        const next = new Map(prev);
        next.delete(data.socketId);
        return next;
      });
    });

    globalSocket.on('meeting:new-producer', async (data) => {
      if (deviceRef.current) {
        await consumeProducer(deviceRef.current, data.socketId, data.producerId);
      }
    });

    globalSocket.on('meeting:consumer-closed', ({ consumerId }) => {
      setPeers(prev => {
        const next = new Map(prev);
        for (const [sid, peer] of next) {
          if (peer.consumers.has(consumerId)) {
            peer.consumers.delete(consumerId);
            next.set(sid, { ...peer, consumers: new Map(peer.consumers) });
          }
        }
        return next;
      });
    });

    globalSocket.on('meeting:producer-closed', ({ socketId, producerId }) => {
      // The consumer-closed event will handle cleanup
    });

    globalSocket.on('meeting:chat', (msg) => {
      setChatMessages(prev => [...prev, msg]);
    });

    globalSocket.on('meeting:lobby-request', (data) => {
      setLobbyUsers(prev => [...prev.filter(u => u.socketId !== data.socketId), data]);
    });

    globalSocket.on('meeting:kicked', () => {
      setErrorMsg('You were removed from the meeting by the host.');
      leaveMeeting();
      setPhase('error');
    });

    globalSocket.on('meeting:ended', () => {
      leaveMeeting();
      setPhase('ended');
    });

    return () => {
      globalSocket.off('meeting:user-joined');
      globalSocket.off('meeting:user-left');
      globalSocket.off('meeting:new-producer');
      globalSocket.off('meeting:consumer-closed');
      globalSocket.off('meeting:producer-closed');
      globalSocket.off('meeting:chat');
      globalSocket.off('meeting:lobby-request');
      globalSocket.off('meeting:kicked');
      globalSocket.off('meeting:ended');
    };
  }, [meetingCode, userName]);

  // Create send transport
  const createSendTransport = async (device) => {
    return new Promise((resolve, reject) => {
      globalSocket.emit('meeting:createTransport', { meetingCode, direction: 'send' }, async (response) => {
        if (response.error) return reject(new Error(response.error));

        const transport = device.createSendTransport(response.params);

        transport.on('connect', async ({ dtlsParameters }, callback, errback) => {
          globalSocket.emit('meeting:connectTransport', {
            meetingCode,
            transportId: transport.id,
            dtlsParameters
          }, (res) => {
            if (res.error) errback(new Error(res.error));
            else callback();
          });
        });

        transport.on('produce', async ({ kind, rtpParameters, appData }, callback, errback) => {
          globalSocket.emit('meeting:produce', {
            meetingCode,
            transportId: transport.id,
            kind,
            rtpParameters,
            appData
          }, (res) => {
            if (res.error) errback(new Error(res.error));
            else callback({ id: res.producerId });
          });
        });

        sendTransportRef.current = transport;
        resolve(transport);
      });
    });
  };

  // Create recv transport
  const createRecvTransport = async (device) => {
    return new Promise((resolve, reject) => {
      globalSocket.emit('meeting:createTransport', { meetingCode, direction: 'recv' }, async (response) => {
        if (response.error) return reject(new Error(response.error));

        const transport = device.createRecvTransport(response.params);

        transport.on('connect', async ({ dtlsParameters }, callback, errback) => {
          globalSocket.emit('meeting:connectTransport', {
            meetingCode,
            transportId: transport.id,
            dtlsParameters
          }, (res) => {
            if (res.error) errback(new Error(res.error));
            else callback();
          });
        });

        recvTransportRef.current = transport;
        resolve(transport);
      });
    });
  };

  // Produce local audio/video
  const produceMedia = async () => {
    const transport = sendTransportRef.current;
    if (!transport) return;

    try {
      if (localStreamRef.current) {
        const audioTrack = localStreamRef.current.getAudioTracks()[0];
        if (audioTrack) {
          const producer = await transport.produce({ track: audioTrack });
          audioProducerRef.current = producer;
          if (!isMicOn) await producer.pause();
        }

        const videoTrack = localStreamRef.current.getVideoTracks()[0];
        if (videoTrack) {
          const producer = await transport.produce({ track: videoTrack });
          videoProducerRef.current = producer;
          if (!isCamOn) await producer.pause();
        }
      }
    } catch (err) {
      console.warn('[MeetingRoom] Could not produce media:', err);
    }
  };

  // Consume a remote producer
  const consumeProducer = async (device, socketId, producerId) => {
    if (!recvTransportRef.current) return;

    return new Promise((resolve) => {
      globalSocket.emit('meeting:consume', {
        meetingCode,
        producerId,
        rtpCapabilities: device.rtpCapabilities
      }, async (response) => {
        if (response.error) {
          console.error('[Meeting] Consume error:', response.error);
          return resolve();
        }

        const consumer = await recvTransportRef.current.consume({
          id: response.consumerId,
          producerId: response.producerId,
          kind: response.kind,
          rtpParameters: response.rtpParameters
        });

        // Resume the consumer
        globalSocket.emit('meeting:resumeConsumer', { meetingCode, consumerId: consumer.id }, () => {});

        setConsumerVideo(socketId, consumer.id, consumer.track);
        resolve();
      });
    });
  };

  // Toggle mic
  const toggleMic = () => {
    if (audioProducerRef.current) {
      if (isMicOn) {
        audioProducerRef.current.pause();
        globalSocket?.emit('meeting:pauseProducer', { meetingCode, producerId: audioProducerRef.current.id });
      } else {
        audioProducerRef.current.resume();
        globalSocket?.emit('meeting:resumeProducer', { meetingCode, producerId: audioProducerRef.current.id });
      }
    }
    setIsMicOn(!isMicOn);
  };

  // Toggle camera
  const toggleCam = () => {
    if (videoProducerRef.current) {
      if (isCamOn) {
        videoProducerRef.current.pause();
        globalSocket?.emit('meeting:pauseProducer', { meetingCode, producerId: videoProducerRef.current.id });
      } else {
        videoProducerRef.current.resume();
        globalSocket?.emit('meeting:resumeProducer', { meetingCode, producerId: videoProducerRef.current.id });
      }
    }
    setIsCamOn(!isCamOn);
  };

  // Toggle screen share
  const toggleScreenShare = async () => {
    if (isScreenSharing) {
      // Stop screen share
      if (screenProducerRef.current) {
        globalSocket?.emit('meeting:closeProducer', { meetingCode, producerId: screenProducerRef.current.id });
        screenProducerRef.current.close();
        screenProducerRef.current = null;
      }
      setIsScreenSharing(false);
    } else {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = screenStream.getVideoTracks()[0];
        
        const producer = await sendTransportRef.current.produce({
          track: screenTrack,
          appData: { type: 'screen' }
        });
        screenProducerRef.current = producer;
        setIsScreenSharing(true);

        screenTrack.onended = () => {
          globalSocket?.emit('meeting:closeProducer', { meetingCode, producerId: producer.id });
          producer.close();
          screenProducerRef.current = null;
          setIsScreenSharing(false);
        };
      } catch (err) {
        console.warn('Screen share cancelled or failed:', err);
      }
    }
  };

  // Send chat message
  const sendChat = () => {
    if (!chatInput.trim()) return;
    globalSocket?.emit('meeting:chat', { meetingCode, message: chatInput.trim() });
    setChatInput('');
  };

  // Admit user from lobby
  const admitUser = (lobbyUser) => {
    globalSocket?.emit('meeting:admit', { socketId: lobbyUser.socketId, meetingCode });
    fetch(`${apiBaseUrl}/core/meetings.php?action=admit`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ participant_id: lobbyUser.participantId })
    });
    setLobbyUsers(prev => prev.filter(u => u.socketId !== lobbyUser.socketId));
  };

  // Deny user from lobby
  const denyUser = (lobbyUser) => {
    globalSocket?.emit('meeting:deny', { socketId: lobbyUser.socketId });
    setLobbyUsers(prev => prev.filter(u => u.socketId !== lobbyUser.socketId));
  };

  // Kick user
  const kickUser = (socketId) => {
    globalSocket?.emit('meeting:kick', { socketId, meetingCode });
    setPeers(prev => {
      const next = new Map(prev);
      next.delete(socketId);
      return next;
    });
  };

  // Leave meeting
  const leaveMeeting = () => {
    // Close producers
    audioProducerRef.current?.close();
    videoProducerRef.current?.close();
    screenProducerRef.current?.close();

    // Close transports
    sendTransportRef.current?.close();
    recvTransportRef.current?.close();

    // Stop local stream
    localStreamRef.current?.getTracks().forEach(t => t.stop());

    // Socket leave
    globalSocket?.emit('meeting:leave', { meetingCode });

    // API leave
    fetch(`${apiBaseUrl}/core/meetings.php?action=leave`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ meeting_code: meetingCode })
    });
  };

  // End meeting (host)
  const endMeeting = () => {
    globalSocket?.emit('meeting:end', { meetingCode });
    fetch(`${apiBaseUrl}/core/meetings.php?action=end`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ meeting_code: meetingCode })
    });
    leaveMeeting();
    setPhase('ended');
  };

  // Handle leave button
  const handleLeave = () => {
    leaveMeeting();
    navigate('/meetings');
  };

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Get video grid layout
  const totalPeers = peers.size + 1; // +1 for local
  const getGridCols = () => {
    if (totalPeers <= 1) return 1;
    if (totalPeers <= 4) return 2;
    return 3;
  };

  // =====================
  // RENDER
  // =====================

  // Error state
  if (phase === 'error') {
    return (
      <div style={S.fullCenter}>
        <div style={S.errorBox}>
          <X size={40} color="#ef4444" style={{ marginBottom: '12px' }} />
          <h2 style={{ margin: '0 0 8px', color: '#fff' }}>{_t("Cannot Join Meeting")}</h2>
          <p style={{ color: '#9ca3af', margin: '0 0 20px' }}>{errorMsg}</p>
          <button style={S.primaryBtn} onClick={() => navigate('/meetings')}>{_t("Back to Meetings")}</button>
        </div>
      </div>
    );
  }

  // Ended state
  if (phase === 'ended') {
    return (
      <div style={S.fullCenter}>
        <div style={S.errorBox}>
          <PhoneOff size={40} color="#9ca3af" style={{ marginBottom: '12px' }} />
          <h2 style={{ margin: '0 0 8px', color: '#fff' }}>{_t("Meeting Ended")}</h2>
          <p style={{ color: '#9ca3af', margin: '0 0 20px' }}>{_t("This meeting has ended.")}</p>
          <button style={S.primaryBtn} onClick={() => navigate('/meetings')}>{_t("Back to Meetings")}</button>
        </div>
      </div>
    );
  }

  // Preview (pre-join)
  if (phase === 'preview') {
    return (
      <div style={S.fullCenter}>
        <div style={S.previewCard}>
          <h2 style={S.previewTitle}>{_t("Ready to join?")}</h2>
          <p style={S.previewSub}>{meeting?.title || meetingCode}</p>

          <div style={S.previewVideoWrap}>
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              style={S.previewVideo}
            />
            {!isCamOn && (
              <div style={S.previewVideoOff}>
                <VideoOff size={32} color="#9ca3af" />
              </div>
            )}
          </div>

          <div style={S.previewControls}>
            <button
              style={{ ...S.controlBtn, background: isMicOn ? 'rgba(255,255,255,0.1)' : 'rgba(239,68,68,0.2)' }}
              onClick={() => {
                setIsMicOn(!isMicOn);
                if (localStreamRef.current) {
                  localStreamRef.current.getAudioTracks().forEach(t => t.enabled = !isMicOn);
                }
              }}
            >
              {isMicOn ? <Mic size={20} color="#fff" /> : <MicOff size={20} color="#ef4444" />}
            </button>
            <button
              style={{ ...S.controlBtn, background: isCamOn ? 'rgba(255,255,255,0.1)' : 'rgba(239,68,68,0.2)' }}
              onClick={() => {
                setIsCamOn(!isCamOn);
                if (localStreamRef.current) {
                  localStreamRef.current.getVideoTracks().forEach(t => t.enabled = !isCamOn);
                }
              }}
            >
              {isCamOn ? <Video size={20} color="#fff" /> : <VideoOff size={20} color="#ef4444" />}
            </button>
          </div>

          <button style={S.joinNowBtn} onClick={handleJoinMeeting}>
            {_t("Join Now")}
          </button>
        </div>
      </div>
    );
  }

  // Lobby (waiting)
  if (phase === 'lobby') {
    return (
      <div style={S.fullCenter}>
        <div style={S.errorBox}>
          <div style={S.lobbySpinner} />
          <h2 style={{ margin: '16px 0 8px', color: '#fff' }}>{_t("Waiting to be admitted")}</h2>
          <p style={{ color: '#9ca3af', margin: '0 0 20px' }}>{_t("The host will let you in soon...")}</p>
          <button style={{ ...S.secondaryBtn }} onClick={() => { navigate('/meetings'); }}>
            <LogOut size={14} /> {_t("Leave")}
          </button>
        </div>
      </div>
    );
  }

  // Meeting room
  return (
    <div style={S.roomContainer}>
      {isHost && lobbyUsers.length > 0 && (
        <div style={S.lobbyAlertBanner}>
          <div style={S.lobbyAlertContent}>
            <span style={S.lobbyAlertText}>
              <strong>{lobbyUsers[0].userName}</strong> {_t("wants to join the meeting.")}
            </span>
            <div style={S.lobbyAlertActions}>
              <button style={S.lobbyAlertAdmit} onClick={() => admitUser(lobbyUsers[0])}>{_t("Admit")}</button>
              <button style={S.lobbyAlertDeny} onClick={() => denyUser(lobbyUsers[0])}>{_t("Deny")}</button>
            </div>
          </div>
        </div>
      )}
      {/* Top bar */}
      <div style={S.topBar}>
        <div style={S.topLeft}>
          <span style={S.meetingTitle}>{meeting?.title || 'Meeting'}</span>
          <span style={S.meetingCode}>{meetingCode}</span>
        </div>
        <div style={S.topRight}>
          <span style={S.participantCount}>
            <Users size={14} /> {totalPeers}
          </span>
          {lobbyUsers.length > 0 && (
            <span style={S.lobbyBadge}>{lobbyUsers.length} {_t("waiting")}</span>
          )}
        </div>
      </div>

      {/* Main content */}
      <div style={S.mainArea}>
        {/* Video grid */}
        <div style={{
          ...S.videoGrid,
          gridTemplateColumns: `repeat(${getGridCols()}, 1fr)`,
          marginRight: (showChat || showParticipants) ? '320px' : '0'
        }}>
          {/* Local video tile */}
          <div style={S.videoTile}>
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              style={S.tileVideo}
            />
            {!isCamOn && (
              <div style={S.tileVideoOff}>
                <div style={S.avatarCircle}>{userName.charAt(0).toUpperCase()}</div>
              </div>
            )}
            <div style={S.tileLabel}>
              <span>{userName} {_t("(You)")}</span>
              {!isMicOn && <MicOff size={12} color="#ef4444" />}
            </div>
          </div>

          {/* Remote peer tiles */}
          {[...peers.entries()].map(([socketId, peer]) => (
            <PeerTile key={socketId} peer={peer} socketId={socketId} />
          ))}
        </div>

        {/* Side panels */}
        {showChat && (
          <div style={S.sidePanel}>
            <div style={S.sidePanelHeader}>
              <h3 style={S.sidePanelTitle}>{_t("Chat")}</h3>
              <button style={S.closePanel} onClick={() => setShowChat(false)}><X size={18} /></button>
            </div>
            <div style={S.chatMessages}>
              {chatMessages.map((msg, i) => (
                <div key={i} style={S.chatMsg}>
                  <span style={S.chatSender}>{msg.userName}</span>
                  <span style={S.chatText}>{msg.message}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div style={S.chatInputRow}>
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendChat()}
                placeholder={_t("Type a message...")}
                style={S.chatInput}
              />
              <button style={S.chatSendBtn} onClick={sendChat}>
                <Send size={16} />
              </button>
            </div>
          </div>
        )}

        {showParticipants && (
          <div style={S.sidePanel}>
            <div style={S.sidePanelHeader}>
              <h3 style={S.sidePanelTitle}>{_t("Participants (")}{totalPeers})</h3>
              <button style={S.closePanel} onClick={() => setShowParticipants(false)}><X size={18} /></button>
            </div>
            <div style={S.participantsList}>
              {/* Lobby queue */}
              {lobbyUsers.length > 0 && (
                <div style={S.lobbySection}>
                  <h4 style={S.lobbySectionTitle}>{_t("Waiting (")}{lobbyUsers.length})</h4>
                  {lobbyUsers.map((lu) => (
                    <div key={lu.socketId} style={S.lobbyItem}>
                      <span style={S.participantName}>{lu.userName}</span>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button style={S.admitBtn} onClick={() => admitUser(lu)}><UserCheck size={14} /></button>
                        <button style={S.denyBtn} onClick={() => denyUser(lu)}><UserX size={14} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Current participants */}
              <div style={S.participantItem}>
                <span style={S.participantName}>{userName} {_t("(You)")}</span>
                {isHost && <span style={S.hostBadge}>{_t("Host")}</span>}
              </div>
              {[...peers.entries()].map(([socketId, peer]) => (
                <div key={socketId} style={S.participantItem}>
                  <span style={S.participantName}>{peer.userName}</span>
                  {isHost && (
                    <button style={S.kickBtn} onClick={() => kickUser(socketId)} title={_t("Remove")}>
                      <UserX size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom control bar */}
      <div style={S.bottomBar}>
        <div style={S.controlsCenter}>
          <button style={{ ...S.controlBtn, background: isMicOn ? 'rgba(255,255,255,0.1)' : 'rgba(239,68,68,0.25)' }} onClick={toggleMic} title={isMicOn ? _t("Mute") : _t("Unmute")}>
            {isMicOn ? <Mic size={20} color="#fff" /> : <MicOff size={20} color="#ef4444" />}
          </button>
          <button style={{ ...S.controlBtn, background: isCamOn ? 'rgba(255,255,255,0.1)' : 'rgba(239,68,68,0.25)' }} onClick={toggleCam} title={isCamOn ? _t("Camera Off") : _t("Camera On")}>
            {isCamOn ? <Video size={20} color="#fff" /> : <VideoOff size={20} color="#ef4444" />}
          </button>
          <button style={{ ...S.controlBtn, background: isScreenSharing ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.1)' }} onClick={toggleScreenShare} title={_t("Share Screen")}>
            {isScreenSharing ? <MonitorOff size={20} color="#6366f1" /> : <Monitor size={20} color="#fff" />}
          </button>
          <button style={{ ...S.controlBtn, background: showChat ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.1)' }} onClick={() => { setShowChat(!showChat); setShowParticipants(false); }} title={_t("Chat")}>
            <MessageSquare size={20} color={showChat ? '#6366f1' : '#fff'} />
          </button>
          <button style={{ ...S.controlBtn, background: showParticipants ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.1)' }} onClick={() => { setShowParticipants(!showParticipants); setShowChat(false); }} title={_t("Participants")}>
            <Users size={20} color={showParticipants ? '#6366f1' : '#fff'} />
          </button>

          {isHost && (
            <button style={{ ...S.controlBtn, background: 'rgba(239,68,68,0.15)' }} onClick={endMeeting} title={_t("End Meeting for All")}>
              <PhoneOff size={20} color="#ef4444" />
            </button>
          )}

          <button style={S.leaveBtn} onClick={handleLeave}>
            <LogOut size={18} />
            <span>{_t("Leave")}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// Peer Video Tile component
const PeerTile = ({ peer, socketId }) => {
  const videoRef = useRef(null);
  const audioRef = useRef(null);

  useEffect(() => {
    // Find video and audio consumers
    for (const [, consumer] of peer.consumers) {
      if (consumer.kind === 'video' && videoRef.current) {
        const stream = new MediaStream([consumer.track]);
        videoRef.current.srcObject = stream;
      }
      if (consumer.kind === 'audio' && audioRef.current) {
        const stream = new MediaStream([consumer.track]);
        audioRef.current.srcObject = stream;
      }
    }
  }, [peer.consumers]);

  const hasVideo = [...peer.consumers.values()].some(c => c.kind === 'video');

  return (
    <div style={S.videoTile}>
      {hasVideo ? (
        <video ref={videoRef} autoPlay playsInline style={S.tileVideo} />
      ) : (
        <div style={S.tileVideoOff}>
          <div style={S.avatarCircle}>{peer.userName?.charAt(0)?.toUpperCase() || '?'}</div>
        </div>
      )}
      <audio ref={audioRef} autoPlay playsInline />
      <div style={S.tileLabel}>
        <span>{peer.userName}</span>
      </div>
    </div>
  );
};

// Styles
const S = {
  fullCenter: {
    position: 'fixed',
    top: 0, left: 0, right: 0, bottom: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0a0e1a',
    zIndex: 10000
  },
  errorBox: {
    textAlign: 'center',
    padding: '40px',
    background: 'rgba(255,255,255,0.04)',
    borderRadius: '20px',
    border: '1px solid rgba(255,255,255,0.08)',
    maxWidth: '400px'
  },
  primaryBtn: {
    padding: '12px 24px',
    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
    color: '#fff',
    border: 'none',
    borderRadius: '12px',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  secondaryBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '10px 18px',
    background: 'rgba(255,255,255,0.06)',
    color: '#9ca3af',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '10px',
    fontSize: '13px',
    cursor: 'pointer'
  },
  previewCard: {
    textAlign: 'center',
    width: '480px',
    maxWidth: '90vw'
  },
  previewTitle: {
    margin: '0 0 4px',
    fontSize: '24px',
    fontWeight: 700,
    color: '#fff'
  },
  previewSub: {
    margin: '0 0 24px',
    color: '#9ca3af',
    fontSize: '14px'
  },
  previewVideoWrap: {
    width: '100%',
    aspectRatio: '16/9',
    borderRadius: '16px',
    overflow: 'hidden',
    background: '#111827',
    marginBottom: '20px',
    position: 'relative'
  },
  previewVideo: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    transform: 'scaleX(-1)'
  },
  previewVideoOff: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#111827'
  },
  previewControls: {
    display: 'flex',
    gap: '12px',
    justifyContent: 'center',
    marginBottom: '20px'
  },
  joinNowBtn: {
    padding: '14px 40px',
    background: 'linear-gradient(135deg, #10b981, #059669)',
    color: '#fff',
    border: 'none',
    borderRadius: '14px',
    fontSize: '16px',
    fontWeight: 700,
    cursor: 'pointer',
    width: '100%'
  },
  lobbySpinner: {
    width: '48px',
    height: '48px',
    border: '3px solid rgba(255,255,255,0.1)',
    borderTopColor: '#6366f1',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
    margin: '0 auto'
  },
  roomContainer: {
    position: 'fixed',
    top: 0, left: 0, right: 0, bottom: 0,
    display: 'flex',
    flexDirection: 'column',
    background: '#0a0e1a',
    zIndex: 10000
  },
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 20px',
    background: 'rgba(255,255,255,0.03)',
    borderBottom: '1px solid rgba(255,255,255,0.06)'
  },
  topLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  meetingTitle: {
    color: '#fff',
    fontSize: '15px',
    fontWeight: 600
  },
  meetingCode: {
    color: '#6b7280',
    fontSize: '12px',
    fontFamily: 'monospace',
    background: 'rgba(255,255,255,0.05)',
    padding: '3px 8px',
    borderRadius: '6px'
  },
  topRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  participantCount: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    color: '#9ca3af',
    fontSize: '13px'
  },
  lobbyBadge: {
    padding: '3px 10px',
    background: 'rgba(245,158,11,0.15)',
    color: '#f59e0b',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 600
  },
  mainArea: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden'
  },
  videoGrid: {
    display: 'grid',
    gap: '8px',
    padding: '12px',
    height: '100%',
    boxSizing: 'border-box',
    alignContent: 'center',
    transition: 'margin-right 0.3s'
  },
  videoTile: {
    position: 'relative',
    borderRadius: '12px',
    overflow: 'hidden',
    background: '#111827',
    aspectRatio: '16/9',
    border: '1px solid rgba(255,255,255,0.06)'
  },
  tileVideo: {
    width: '100%',
    height: '100%',
    objectFit: 'cover'
  },
  tileVideoOff: {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#1f2937'
  },
  avatarCircle: {
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#fff',
    fontSize: '22px',
    fontWeight: 700
  },
  tileLabel: {
    position: 'absolute',
    bottom: '8px',
    left: '8px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '4px 10px',
    background: 'rgba(0,0,0,0.6)',
    borderRadius: '6px',
    fontSize: '12px',
    color: '#fff'
  },
  bottomBar: {
    padding: '12px 20px',
    background: 'rgba(255,255,255,0.03)',
    borderTop: '1px solid rgba(255,255,255,0.06)',
    display: 'flex',
    justifyContent: 'center'
  },
  controlsCenter: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center'
  },
  controlBtn: {
    width: '48px',
    height: '48px',
    borderRadius: '50%',
    border: '1px solid rgba(255,255,255,0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.15s'
  },
  leaveBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '12px 20px',
    background: '#ef4444',
    color: '#fff',
    border: 'none',
    borderRadius: '12px',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
    marginLeft: '8px'
  },
  sidePanel: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: '320px',
    height: '100%',
    background: 'rgba(17, 24, 39, 0.95)',
    borderLeft: '1px solid rgba(255,255,255,0.06)',
    display: 'flex',
    flexDirection: 'column',
    backdropFilter: 'blur(12px)'
  },
  sidePanelHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '14px 16px',
    borderBottom: '1px solid rgba(255,255,255,0.06)'
  },
  sidePanelTitle: {
    margin: 0,
    fontSize: '15px',
    fontWeight: 600,
    color: '#fff'
  },
  closePanel: {
    background: 'none',
    border: 'none',
    color: '#9ca3af',
    cursor: 'pointer',
    padding: '4px'
  },
  chatMessages: {
    flex: 1,
    overflowY: 'auto',
    padding: '12px'
  },
  chatMsg: {
    marginBottom: '10px'
  },
  chatSender: {
    display: 'block',
    fontSize: '12px',
    fontWeight: 600,
    color: '#6366f1',
    marginBottom: '2px'
  },
  chatText: {
    fontSize: '13px',
    color: '#e5e7eb',
    lineHeight: 1.4
  },
  chatInputRow: {
    display: 'flex',
    gap: '8px',
    padding: '12px',
    borderTop: '1px solid rgba(255,255,255,0.06)'
  },
  chatInput: {
    flex: 1,
    padding: '10px 12px',
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '10px',
    color: '#fff',
    fontSize: '13px',
    outline: 'none'
  },
  chatSendBtn: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    background: '#6366f1',
    border: 'none',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  participantsList: {
    flex: 1,
    overflowY: 'auto',
    padding: '12px'
  },
  participantItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 12px',
    borderRadius: '8px',
    marginBottom: '4px'
  },
  participantName: {
    fontSize: '13px',
    color: '#e5e7eb'
  },
  hostBadge: {
    padding: '2px 8px',
    background: 'rgba(99,102,241,0.15)',
    color: '#6366f1',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 600
  },
  kickBtn: {
    background: 'rgba(239,68,68,0.1)',
    border: 'none',
    borderRadius: '6px',
    color: '#ef4444',
    padding: '4px 6px',
    cursor: 'pointer'
  },
  lobbySection: {
    marginBottom: '16px',
    padding: '12px',
    background: 'rgba(245,158,11,0.05)',
    borderRadius: '10px',
    border: '1px solid rgba(245,158,11,0.15)'
  },
  lobbySectionTitle: {
    margin: '0 0 8px',
    fontSize: '12px',
    fontWeight: 600,
    color: '#f59e0b'
  },
  lobbyItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '6px 0'
  },
  admitBtn: {
    background: '#10b981',
    border: 'none',
    borderRadius: '6px',
    color: '#fff',
    padding: '4px 8px',
    cursor: 'pointer'
  },
  denyBtn: {
    background: '#ef4444',
    border: 'none',
    borderRadius: '6px',
    color: '#fff',
    padding: '4px 8px',
    cursor: 'pointer'
  },
  lobbyAlertBanner: {
    position: 'absolute',
    top: '70px',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 11000,
    width: '90%',
    maxWidth: '400px',
    padding: '12px 16px',
    background: 'rgba(30, 41, 59, 0.95)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(245, 158, 11, 0.5)',
    borderRadius: '12px',
    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 4px 6px -2px rgba(0, 0, 0, 0.5)'
  },
  lobbyAlertContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  lobbyAlertText: {
    color: '#fff',
    fontSize: '14px'
  },
  lobbyAlertActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '8px'
  },
  lobbyAlertAdmit: {
    background: '#10b981',
    border: 'none',
    borderRadius: '6px',
    color: '#fff',
    padding: '6px 14px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  lobbyAlertDeny: {
    background: '#ef4444',
    border: 'none',
    borderRadius: '6px',
    color: '#fff',
    padding: '6px 14px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer'
  }
};

export default MeetingRoom;
