import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Layout } from '../../components/Layout';
import { Button, Card } from '@design-system/react';
import { useAuth } from '../../context/AuthContext';
import {
  api,
  LIVE_VIDEO_AND_REPLAY_ENABLED,
  LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED,
} from '../../api/client';
import { Icon, IconName } from '../../components/Icon';

const VISUAL_CATEGORIES: {
  id: string;
  label: string;
  icon: IconName;
  photo: string;
  defaultTitle: string;
  voiceTemplate: string;
}[] = [
  {
    id: 'cat-roads',
    label: 'Bad Road / Pothole',
    icon: 'road',
    photo: '/images/awolowo-crater.jpg',
    defaultTitle: 'Deep road crater / pothole needing urgent repair',
    voiceTemplate:
      'There is a deep crater in the middle of the road causing heavy traffic and vehicle damage. Please send the road maintenance team urgently.'
  },
  {
    id: 'cat-drainage',
    label: 'Drainage / Flood',
    icon: 'water',
    photo: '/images/drainage.jpg',
    defaultTitle: 'Blocked drainage culvert causing road flooding',
    voiceTemplate:
      'The drainage channel is completely blocked with silt and debris, causing floodwater to overflow onto the street whenever it rains.'
  },
  {
    id: 'cat-lighting',
    label: 'Power / Streetlight',
    icon: 'bulb',
    photo: '/images/streetlight.jpg',
    defaultTitle: 'Faulty streetlight / electrical pole hazard',
    voiceTemplate:
      'The streetlights along this junction have stopped working and a power cable is hanging low. Please dispatch electrical engineers.'
  },
  {
    id: 'cat-waste',
    label: 'Sanitation / Waste',
    icon: 'trash',
    photo: '/images/waste-sanitation.jpg',
    defaultTitle: 'Uncollected refuse overflow requiring evacuation',
    voiceTemplate:
      'Uncollected refuse has piled up along the walkway and needs urgent evacuation by the sanitation truck.'
  },
  {
    id: 'cat-water',
    label: 'Water / Burst Pipe',
    icon: 'water',
    photo: '/images/drainage.jpg',
    defaultTitle: 'Burst public water pipeline leaking onto street',
    voiceTemplate:
      'A public water pipe has burst along the street and clean water is gushing out onto the road.'
  },
  {
    id: 'cat-other',
    label: 'Other Infrastructure',
    icon: 'layers',
    photo: '/images/fixed-road.jpg',
    defaultTitle: 'Community infrastructure defect requiring inspection',
    voiceTemplate:
      'We are reporting an urgent community infrastructure issue at this location that requires field inspection.'
  }
];

const SEVERITY_LEVELS: {
  id: string;
  label: string;
  subtitle: string;
  colorClass: string;
  badgeClass: string;
  icon: IconName;
}[] = [
  {
    id: 'LOW',
    label: 'Low Severity',
    subtitle: 'Minor surface defect, hairline crack, or non-disruptive issue',
    colorClass: 'border-emerald-300 hover:border-emerald-500 bg-emerald-50/40 text-emerald-950',
    badgeClass: 'bg-emerald-100 text-[#008751]',
    icon: 'checkCircle'
  },
  {
    id: 'MEDIUM',
    label: 'Medium Severity',
    subtitle: 'Noticeable wear, standard pothole, slow drainage, or dim streetlight',
    colorClass: 'border-blue-300 hover:border-blue-500 bg-blue-50/40 text-blue-950',
    badgeClass: 'bg-blue-100 text-blue-800',
    icon: 'layers'
  },
  {
    id: 'HIGH',
    label: 'High Severity',
    subtitle: 'Deep crater, flooded street, overflowing refuse, or damaged utility pole',
    colorClass: 'border-amber-300 hover:border-amber-500 bg-amber-50/40 text-amber-950',
    badgeClass: 'bg-amber-100 text-amber-900',
    icon: 'bell'
  },
  {
    id: 'CRITICAL',
    label: 'Critical / Emergency',
    subtitle: 'Immediate life-safety hazard, collapsed bridge, live wire, or impassable road',
    colorClass: 'border-red-300 hover:border-red-500 bg-red-50/40 text-red-950',
    badgeClass: 'bg-red-100 text-red-800',
    icon: 'alert'
  }
];

function createSafeMediaRecorder(stream: MediaStream, kind: 'video' | 'audio'): MediaRecorder | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return null;
  // Prioritize video/mp4 and audio/mp4 for iOS Safari / Mobile web compatibility
  const candidates =
    kind === 'video'
      ? [
          'video/mp4;codecs=avc1,mp4a.40.2',
          'video/mp4',
          'video/webm;codecs=vp8,opus',
          'video/webm',
          'video/webm;codecs=h264'
        ]
      : [
          'audio/mp4',
          'audio/aac',
          'audio/webm;codecs=opus',
          'audio/webm',
          'audio/ogg'
        ];

  const bitrateOpts: MediaRecorderOptions =
    kind === 'video'
      ? { videoBitsPerSecond: 1200000, audioBitsPerSecond: 64000 }
      : { audioBitsPerSecond: 64000 };

  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        try {
          return new MediaRecorder(stream, { mimeType: mime, ...bitrateOpts });
        } catch {
          return new MediaRecorder(stream, { mimeType: mime });
        }
      }
    } catch {}
  }

  try {
    return new MediaRecorder(stream, bitrateOpts);
  } catch {
    try {
      return new MediaRecorder(stream);
    } catch {
      return null;
    }
  }
}

export default function NewReportPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  const [categories, setCategories] = useState<any[]>([]);
  const [categoryId, setCategoryId] = useState<string>('cat-roads');
  const [mediaTab, setMediaTab] = useState<'photo' | 'video' | 'voice' | 'live'>('photo');
  const [isPhoneViewport, setIsPhoneViewport] = useState<boolean>(false);

  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [severity, setSeverity] = useState<string>('HIGH');
  const [publicArea, setPublicArea] = useState<string>('');
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');
  const [locatingGps, setLocatingGps] = useState<boolean>(false);

  // Media State
  const [images, setImages] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [videoFile, setVideoFile] = useState<Blob | null>(null);
  const [videoDurationSec, setVideoDurationSec] = useState<number>(0);
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [isLiveReport, setIsLiveReport] = useState<boolean>(false);
  const videoObjectUrlRef = useRef<string | null>(null);

  const setPreviewVideoBlob = useCallback((blob: Blob | null) => {
    if (videoObjectUrlRef.current && typeof window !== 'undefined') {
      try {
        window.URL.revokeObjectURL(videoObjectUrlRef.current);
      } catch {}
      videoObjectUrlRef.current = null;
    }
    setVideoFile(blob);
    if (blob && typeof window !== 'undefined') {
      const objectUrl = window.URL.createObjectURL(blob);
      videoObjectUrlRef.current = objectUrl;
      setVideoUrl(objectUrl);
    } else {
      setVideoUrl('');
    }
  }, []);

  // Native Nigerian Voice Recording State
  const [isRecordingVoice, setIsRecordingVoice] = useState<boolean>(false);
  const [voiceSeconds, setVoiceSeconds] = useState<number>(0);
  const [deviceStatusNote, setDeviceStatusNote] = useState<string>('');
  const [playingPreviewVoice, setPlayingPreviewVoice] = useState<boolean>(false);
  const previewVoiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<BlobPart[]>([]);
  const speechRecRef = useRef<any>(null);
  const voiceTimerRef = useRef<any>(null);

  // Real Hardware Camera Live Studio (Instagram / Facebook Live style)
  const [isStreamingCamera, setIsStreamingCamera] = useState<boolean>(false);
  const [isRecordingLiveVideo, setIsRecordingLiveVideo] = useState<boolean>(false);
  const [liveSeconds, setLiveSeconds] = useState<number>(0);
  const liveSecondsRef = useRef<number>(0);
  const [pendingReplayRetry, setPendingReplayRetry] = useState<{
    reportId: string | null;
    videoBlob: Blob;
    poster: string | null;
    title: string;
    description: string;
    durationSeconds: number;
  } | null>(null);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [micMuted, setMicMuted] = useState<boolean>(false);
  const [cameraErrorReason, setCameraErrorReason] = useState<'none' | 'permission-denied' | 'in-use' | 'not-found'>('none');
  const [cameraErrorMessage, setCameraErrorMessage] = useState<string>('');
  const [liveViewerCount, setLiveViewerCount] = useState<number>(0);
  const [liveFloatingHearts, setLiveFloatingHearts] = useState<{ id: number; right: number }[]>([]);
  const [liveComments, setLiveComments] = useState<{ id: number; author: string; role?: string; text: string }[]>([]);
  const [liveCommentDraft, setLiveCommentDraft] = useState<string>('');

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const videoRecorderRef = useRef<MediaRecorder | null>(null);
  const videoChunksRef = useRef<BlobPart[]>([]);
  const liveTimerRef = useRef<any>(null);
  const liveSyncRef = useRef<any>(null);
  const liveReportIdRef = useRef<string | null>(null);
  const lastRealCameraFrameRef = useRef<string | null>(null);

  // Callback ref guarantees the <video> element immediately receives and plays the real hardware camera MediaStream
  const attachLiveVideoElement = useCallback((el: HTMLVideoElement | null) => {
    liveVideoRef.current = el;
    if (el && cameraStreamRef.current) {
      if (el.srcObject !== cameraStreamRef.current) {
        el.srcObject = cameraStreamRef.current;
      }
      el.muted = true;
      el.play().catch(() => {});
    }
  }, []);

  // Same-Area Incident Detection
  const [sameAreaMatches, setSameAreaMatches] = useState<any[]>([]);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [createdReport, setCreatedReport] = useState<any | null>(null);

  // Postponed until a later release; controlled centrally via LIVE_VIDEO_AND_REPLAY_ENABLED.
  const VIDEO_AND_REPLAY_UNAVAILABLE = !LIVE_VIDEO_AND_REPLAY_ENABLED;
  const VIDEO_UNAVAILABLE_MESSAGE =
    'Live Broadcast Replay and video attachments are temporarily unavailable while cloud video storage is being restored. Please attach Photos or a Voice Note instead.';

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/signin?redirect=/report/new');
      return;
    }

    api.meta
      .getCategories()
      .then((data) => {
        const list = data.categories || [];
        setCategories(list);
        if (router.query.category) {
          setCategoryId(router.query.category as string);
        }
      })
      .catch(() => {});

    const isPhone = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
    if (!VIDEO_AND_REPLAY_UNAVAILABLE && router.query.live === '1' && isPhone && user) {
      setMediaTab('live');
      setIsLiveReport(true);
    } else if (!VIDEO_AND_REPLAY_UNAVAILABLE && router.query.mode === 'video') {
      setMediaTab('video');
    } else if (router.query.mode === 'voice') {
      setMediaTab('voice');
    } else if (router.query.live === '1' || router.query.mode === 'video') {
      setMediaTab('photo');
      setIsLiveReport(false);
    }
  }, [user, isLoading, router.query]);

  useEffect(() => {
    if (isStreamingCamera && liveVideoRef.current && cameraStreamRef.current) {
      liveVideoRef.current.srcObject = cameraStreamRef.current;
      liveVideoRef.current.muted = true;
      liveVideoRef.current.play().catch(() => {});
    }
  }, [isStreamingCamera]);

  // Detect mobile phone viewport via CSS media query (Go Live works on both mobile & desktop)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => {
      setIsPhoneViewport(mq.matches);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Automatically open the Real Camera Preview when entering the "Go Live" tab
  useEffect(() => {
    if (!VIDEO_AND_REPLAY_UNAVAILABLE && mediaTab === 'live' && user && !isStreamingCamera && !videoUrl) {
      openRealCameraPreview();
    }
  }, [mediaTab, user]);

  // Watch browser camera permission changes so the moment the user clicks "Allow" in Chrome's address bar,
  // the real camera connects automatically without needing a page refresh!
  useEffect(() => {
    if (typeof navigator === 'undefined' || !(navigator as any).permissions?.query) return;
    let permStatus: any = null;
    (navigator as any).permissions
      .query({ name: 'camera' })
      .then((status: any) => {
        permStatus = status;
        status.onchange = () => {
          if (status.state === 'granted' && mediaTab === 'live') {
            openRealCameraPreview();
          }
        };
      })
      .catch(() => {});
    return () => {
      if (permStatus) permStatus.onchange = null;
    };
  }, [mediaTab]);

  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (liveTimerRef.current) clearInterval(liveTimerRef.current);
      if (liveSyncRef.current) clearInterval(liveSyncRef.current);
      if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
      if (videoObjectUrlRef.current && typeof window !== 'undefined') {
        try {
          window.URL.revokeObjectURL(videoObjectUrlRef.current);
        } catch {}
        videoObjectUrlRef.current = null;
      }
    };
  }, []);

  // Same-area check
  useEffect(() => {
    if (!publicArea.trim() && !latitude) {
      setSameAreaMatches([]);
      return;
    }

    const timer = setTimeout(() => {
      api.reports
        .checkArea({
          categoryId: resolveBackendCategoryId(),
          publicArea: publicArea.trim() || undefined,
          title: title.trim() || undefined,
          latitude: latitude ? parseFloat(latitude) : undefined,
          longitude: longitude ? parseFloat(longitude) : undefined
        })
        .then((res) => {
          setSameAreaMatches(res.matches || []);
        })
        .catch(() => setSameAreaMatches([]));
    }, 350);

    return () => clearTimeout(timer);
  }, [categoryId, publicArea, title, latitude, longitude]);

  const captureVideoPosterFrame = (): string | null => {
    const videoEl = liveVideoRef.current;
    if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) return null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = videoEl.videoWidth;
      canvas.height = videoEl.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.88);
    } catch {
      return null;
    }
  };

  /**
   * Opens the REAL hardware camera (video first, then optional microphone track)
   * just like Instagram Live and Facebook Live. Never substitutes a fake picture.
   */
  const openRealCameraPreview = async (overrideDeviceId?: string, overrideFacing?: 'environment' | 'user'): Promise<MediaStream | null> => {
    setError('');
    setCameraErrorReason('none');
    setCameraErrorMessage('');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraErrorReason('not-found');
      setCameraErrorMessage('Camera API is not available in this browser context.');
      return null;
    }

    const facing = overrideFacing || cameraFacing;
    const targetDevice = overrideDeviceId !== undefined ? overrideDeviceId : selectedDeviceId;

    let videoStream: MediaStream | null = null;
    let lastErr: any = null;

    // 1. Try specific selected camera device or preferred facing mode (VIDEO ONLY first so mic permission never blocks camera)
    try {
      const videoConstraints: MediaTrackConstraints = targetDevice
        ? {
            deviceId: { exact: targetDevice },
            width: { ideal: 1280, max: 1280 },
            height: { ideal: 720, max: 720 },
            frameRate: { ideal: 24, max: 30 },
          }
        : {
            facingMode: { ideal: facing },
            width: { ideal: 1280, max: 1280 },
            height: { ideal: 720, max: 720 },
            frameRate: { ideal: 24, max: 30 },
          };

      videoStream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false
      });
    } catch (err1: any) {
      lastErr = err1;
    }

    // 2. Try generic `{ video: true, audio: false }`
    if (!videoStream) {
      try {
        videoStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false
        });
      } catch (err2: any) {
        lastErr = err2;
      }
    }

    // 3. Enumerate all hardware videoinput devices and try each one
    if (!videoStream && navigator.mediaDevices.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cams = devices.filter((d) => d.kind === 'videoinput');
        setVideoDevices(cams);
        for (const cam of cams) {
          if (!cam.deviceId) continue;
          try {
            videoStream = await navigator.mediaDevices.getUserMedia({
              video: { deviceId: { exact: cam.deviceId } },
              audio: false
            });
            if (videoStream) {
              setSelectedDeviceId(cam.deviceId);
              break;
            }
          } catch (err3: any) {
            lastErr = err3;
          }
        }
      } catch {}
    }

    if (!videoStream) {
      const errName = (lastErr?.name || '').toLowerCase();
      if (errName.includes('notallowed') || errName.includes('permission') || errName.includes('security')) {
        setCameraErrorReason('permission-denied');
        setCameraErrorMessage(
          'Camera permission is currently blocked in your browser for localhost:3000.'
        );
      } else if (errName.includes('notreadable') || errName.includes('trackstart')) {
        setCameraErrorReason('in-use');
        setCameraErrorMessage(
          'Your camera is currently being used by another application or browser tab. Close the other app and click Retry Camera.'
        );
      } else {
        setCameraErrorReason('not-found');
        setCameraErrorMessage(
          lastErr?.message || 'Could not access hardware camera. Please check that your webcam is connected and enabled.'
        );
      }
      return null;
    }

    // 4. Refresh list of camera devices now that permission is granted
    if (navigator.mediaDevices.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((all) => {
          const cams = all.filter((d) => d.kind === 'videoinput');
          setVideoDevices(cams);
        })
        .catch(() => {});
    }

    // 5. Separately try to attach real microphone audio track without risking the video stream
    if (!micMuted) {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        audioStream.getAudioTracks().forEach((track) => {
          videoStream?.addTrack(track);
        });
      } catch {
        // Microphone unavailable or blocked — continue streaming real camera video
      }
    }

    if (cameraStreamRef.current && cameraStreamRef.current !== videoStream) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
    }

    cameraStreamRef.current = videoStream;
    setIsStreamingCamera(true);
    setCameraErrorReason('none');

    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = videoStream;
      liveVideoRef.current.muted = true;
      liveVideoRef.current.play().catch(() => {});
    }

    return videoStream;
  };

  const startLiveBroadcastSession = async (initialPoster?: string | null) => {
    if (liveReportIdRef.current) return;
    try {
      const chosenCat = VISUAL_CATEGORIES.find((c) => c.id === categoryId) || VISUAL_CATEGORIES[0];
      const finalTitle =
        title.trim() ||
        `Live Camera Report: ${chosenCat.label} in ${publicArea || 'Community'}`;
      const finalDescription =
        description.trim() ||
        `Live incident broadcast for ${chosenCat.label} in ${publicArea || 'our community'}.`;
      const res = await api.reports.create({
        title: finalTitle,
        description: finalDescription,
        severity: severity || 'CRITICAL',
        categoryId: resolveBackendCategoryId(),
        publicArea: publicArea.trim() || user?.community || 'Nigeria Community',
        latitude: latitude ? parseFloat(latitude) : 9.0765,
        longitude: longitude ? parseFloat(longitude) : 7.3986,
        images: initialPoster ? [initialPoster] : [],
        isLive: true,
        reporterName: user?.name || undefined
      });
      const createdId = res?.report?.id || res?.reportId;
      if (createdId) {
        liveReportIdRef.current = createdId;
        if (initialPoster) {
          api.reports.pushLiveFrame(createdId, initialPoster).catch(() => {});
        }
        if (liveSyncRef.current) clearInterval(liveSyncRef.current);
        let frameInFlight = false;
        let stateTickCounter = 0;
        liveSyncRef.current = setInterval(() => {
          const activeId = liveReportIdRef.current;
          if (!activeId) return;
          if (!frameInFlight) {
            const frame = captureVideoPosterFrame() || lastRealCameraFrameRef.current;
            if (frame && frame.startsWith('data:image/')) {
              frameInFlight = true;
              api.reports
                .pushLiveFrame(activeId, frame)
                .catch(() => {})
                .finally(() => {
                  frameInFlight = false;
                });
            }
          }
          stateTickCounter += 1;
          if (stateTickCounter % 3 === 0) {
            api.reports
              .getLiveState(activeId, undefined, true)
              .then((st) => {
                if (typeof st?.viewersCount === 'number') {
                  setLiveViewerCount(st.viewersCount);
                }
                if (Array.isArray(st?.comments) && st.comments.length > 0) {
                  setLiveComments(
                    st.comments.slice(-8).map((c: any) => ({
                      id: c.id || Date.now(),
                      author: c.userName || 'Resident',
                      text: c.content
                    }))
                  );
                }
              })
              .catch(() => {});
          }
        }, 350);
      }
    } catch {}
  };

  /**
   * Starts recording/broadcasting the active real camera stream (when user taps "Go Live")
   */
  const startLiveRecordingFromCamera = async (liveMode: boolean) => {
    setError('');
    setIsLiveReport(liveMode);

    let stream = cameraStreamRef.current;
    if (!stream || !stream.active || stream.getVideoTracks().length === 0) {
      stream = await openRealCameraPreview();
    }

    if (!stream) {
      return;
    }

    const shouldRecordReplay = !liveMode || LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED;
    const recorder = shouldRecordReplay ? createSafeMediaRecorder(stream, 'video') : null;
    videoChunksRef.current = [];
    if (recorder) {
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) videoChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'video/mp4';
        const blob = new Blob(videoChunksRef.current, { type: mimeType });
        if (blob.size > 0) {
          setPreviewVideoBlob(blob);
          setVideoDurationSec((prev) => Math.max(prev, liveSecondsRef.current));
        }
      };
      try {
        recorder.start(250);
        videoRecorderRef.current = recorder;
      } catch {}
    } else {
      videoRecorderRef.current = null;
    }

    setIsRecordingLiveVideo(true);
    liveSecondsRef.current = 0;
    setLiveSeconds(0);
    setLiveViewerCount(0);

    const initialFrame = captureVideoPosterFrame();
    if (initialFrame) {
      lastRealCameraFrameRef.current = initialFrame;
      setImages([initialFrame]);
    }
    if (liveMode) {
      startLiveBroadcastSession(initialFrame);
    }

    if (liveTimerRef.current) clearInterval(liveTimerRef.current);
    liveTimerRef.current = setInterval(() => {
      setLiveSeconds((sec) => {
        const frame = captureVideoPosterFrame();
        if (frame) {
          lastRealCameraFrameRef.current = frame;
          setImages([frame]);
        }
        if (sec >= 300) {
          stopCameraStreamAsync();
          liveSecondsRef.current = 300;
          return 300;
        }
        liveSecondsRef.current = sec + 1;
        return sec + 1;
      });
    }, 1000);
  };

  const handleFlipCamera = async () => {
    const nextFacing = cameraFacing === 'environment' ? 'user' : 'environment';
    setCameraFacing(nextFacing);

    // If multiple videoDevices exist, cycle to the next deviceId
    let nextDeviceId = '';
    if (videoDevices.length > 1) {
      const currentIdx = videoDevices.findIndex((d) => d.deviceId === selectedDeviceId);
      const nextIdx = (currentIdx + 1) % videoDevices.length;
      nextDeviceId = videoDevices[nextIdx].deviceId;
      setSelectedDeviceId(nextDeviceId);
    }

    await openRealCameraPreview(nextDeviceId, nextFacing);
  };

  const handleToggleMic = () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
  };

  const triggerFloatingHeart = () => {
    const id = Date.now() + Math.random();
    const right = 16 + Math.floor(Math.random() * 28);
    setLiveFloatingHearts((prev) => [...prev.slice(-8), { id, right }]);
    setTimeout(() => {
      setLiveFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 1800);
  };

  const handleSendLiveOverlayComment = () => {
    if (!liveCommentDraft.trim()) return;
    const text = liveCommentDraft.trim();
    setLiveComments((prev) => [
      ...prev.slice(-6),
      {
        id: Date.now(),
        author: user?.name || 'You (Broadcaster)',
        role: 'HOST',
        text
      }
    ]);
    setLiveCommentDraft('');
    triggerFloatingHeart();
    if (liveReportIdRef.current) {
      api.reports
        .addComment(liveReportIdRef.current, {
          content: text,
          userName: user?.name || undefined
        })
        .catch(() => {});
    }
  };

  const startSimulatedLiveBroadcast = () => {
    setIsLiveReport(true);
    setIsStreamingCamera(true);
    setIsRecordingLiveVideo(true);
    setCameraErrorReason('none');
    setLiveSeconds(0);
    setLiveViewerCount(0);

    const activeCat = VISUAL_CATEGORIES.find((c) => c.id === categoryId) || VISUAL_CATEGORIES[0];
    const poster = activeCat.photo;
    setImages([poster]);
    lastRealCameraFrameRef.current = poster;
    startLiveBroadcastSession(poster);

    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = poster;
    const startTs = performance.now();

    const renderLoop = (now: number) => {
      if (!cameraStreamRef.current) return;
      const elapsed = (now - startTs) / 1000;
      if (ctx && img.complete && img.naturalWidth > 0) {
        const scale = 1.06 + Math.sin(elapsed * 0.8) * 0.03;
        const ox = Math.sin(elapsed * 1.1) * 16;
        const oy = Math.cos(elapsed * 0.9) * 10;
        const dw = canvas.width * scale;
        const dh = canvas.height * scale;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, (canvas.width - dw) / 2 + ox, (canvas.height - dh) / 2 + oy, dw, dh);
      }
      requestAnimationFrame(renderLoop);
    };

    if ((canvas as any).captureStream) {
      try {
        const stream = (canvas as any).captureStream(24);
        cameraStreamRef.current = stream;
        requestAnimationFrame(renderLoop);
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          liveVideoRef.current.muted = true;
          liveVideoRef.current.play().catch(() => {});
        }
        const recorder = LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED
          ? createSafeMediaRecorder(stream, 'video')
          : null;
        videoChunksRef.current = [];
        if (recorder) {
          recorder.ondataavailable = (ev) => {
            if (ev.data.size > 0) videoChunksRef.current.push(ev.data);
          };
          recorder.onstop = () => {
            const mimeType = recorder.mimeType || 'video/mp4';
            const blob = new Blob(videoChunksRef.current, { type: mimeType });
            if (blob.size > 0) setPreviewVideoBlob(blob);
          };
          recorder.start(250);
          videoRecorderRef.current = recorder;
        } else {
          videoRecorderRef.current = null;
        }
      } catch {}
    }

    if (liveTimerRef.current) clearInterval(liveTimerRef.current);
    liveTimerRef.current = setInterval(() => {
      setLiveSeconds((sec) => sec + 1);
    }, 1000);
  };

  const stopCameraStreamAsync = (): Promise<{
    finalVideoUrl: string;
    finalVideoBlob: Blob | null;
    posterFrame: string | null;
  }> => {
    return new Promise((resolve) => {
      const posterFrame = captureVideoPosterFrame() || lastRealCameraFrameRef.current;
      if (posterFrame) {
        lastRealCameraFrameRef.current = posterFrame;
        setImages([posterFrame]);
      }

      if (liveTimerRef.current) clearInterval(liveTimerRef.current);
      setIsRecordingLiveVideo(false);
      setIsStreamingCamera(false);

      const recorder = videoRecorderRef.current;
      if (!recorder || recorder.state === 'inactive') {
        if (cameraStreamRef.current) {
          cameraStreamRef.current.getTracks().forEach((t) => t.stop());
          cameraStreamRef.current = null;
        }
        resolve({ finalVideoUrl: videoUrl, finalVideoBlob: videoFile, posterFrame });
        return;
      }

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'video/mp4';
        const blob = new Blob(videoChunksRef.current, { type: mimeType });
        if (cameraStreamRef.current) {
          cameraStreamRef.current.getTracks().forEach((t) => t.stop());
          cameraStreamRef.current = null;
        }
        if (blob.size > 0) {
          setPreviewVideoBlob(blob);
          setVideoDurationSec((prev) => Math.max(prev, liveSeconds));
          resolve({
            finalVideoUrl: videoObjectUrlRef.current || '',
            finalVideoBlob: blob,
            posterFrame: posterFrame || lastRealCameraFrameRef.current,
          });
        } else {
          resolve({
            finalVideoUrl: videoUrl,
            finalVideoBlob: videoFile,
            posterFrame: posterFrame || lastRealCameraFrameRef.current,
          });
        }
      };

      try {
        if (recorder.state === 'recording') {
          recorder.requestData();
        }
        recorder.stop();
      } catch {
        resolve({
          finalVideoUrl: videoUrl,
          finalVideoBlob: videoFile,
          posterFrame: posterFrame || lastRealCameraFrameRef.current,
        });
      }
    });
  };

  const uploadFinalizedLiveReplay = async (params: {
    reportId: string | null;
    videoBlob: Blob;
    poster: string | null;
    title: string;
    description: string;
    durationSeconds: number;
  }) => {
    const cacheSavedReport = (saved: any) => {
      if (saved && typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem('fix9ja_feed_cache_v1');
          const prev = raw ? JSON.parse(raw) : [];
          const list = Array.isArray(prev) ? prev.filter((r: any) => r?.id !== saved.id) : [];
          localStorage.setItem('fix9ja_feed_cache_v1', JSON.stringify([saved, ...list].slice(0, 30)));
        } catch {}
      }
    };

    if (params.reportId) {
      const res = await api.reports.uploadReplay(params.reportId, {
        videoFile: params.videoBlob,
        poster: params.poster,
        title: params.title,
        description: params.description,
        durationSeconds: params.durationSeconds,
      });
      const savedReport = res?.report;
      const savedStatus = String(res?.replayStatus || savedReport?.replayStatus || '').toUpperCase();
      if (!savedReport?.videoUrl || savedStatus !== 'SAVED') {
        throw new Error(
          res?.error ||
            savedReport?.replayError ||
            'Video upload completed without a verified cloud URL. Please retry.'
        );
      }
      liveReportIdRef.current = null;
      setPendingReplayRetry(null);
      setCreatedReport(savedReport);
      cacheSavedReport(savedReport);
      return;
    }

    const res = await api.reports.create({
      title: params.title,
      description: params.description,
      severity: severity || 'CRITICAL',
      categoryId: resolveBackendCategoryId(),
      publicArea: publicArea.trim() || user?.community || 'Nigeria Community',
      latitude: latitude ? parseFloat(latitude) : 9.0765,
      longitude: longitude ? parseFloat(longitude) : 7.3986,
      images: params.poster ? [params.poster] : [],
      videoFile: params.videoBlob,
      durationSeconds: params.durationSeconds > 0 ? params.durationSeconds : undefined,
      isLive: false,
      reporterName: user?.name || undefined,
    });
    const savedReport = res?.report;
    if (!savedReport?.videoUrl) {
      throw new Error(
        res?.error || 'Video upload could not be verified in cloud storage. Please retry.'
      );
    }
    if (savedReport?.id && liveComments.length > 0) {
      for (const lc of liveComments) {
        try {
          await api.reports.addComment(savedReport.id, {
            content: lc.text,
            userName: lc.author,
          });
        } catch {}
      }
    }
    setPendingReplayRetry(null);
    setCreatedReport(savedReport);
    cacheSavedReport(savedReport);
  };

  /**
   * Finalizes the live video recording, uploads the binary video to Cloudinary via
   * the backend, and ONLY shows success once the cloud URL is verified and saved.
   */
  const handleEndLiveAndPublishPost = async () => {
    setError('');
    setPendingReplayRetry(null);
    setSubmitting(true);
    if (liveSyncRef.current) {
      clearInterval(liveSyncRef.current);
      liveSyncRef.current = null;
    }
    try {
      const recordedDuration = Math.max(liveSecondsRef.current, videoDurationSec);
      const { finalVideoBlob, posterFrame } = await stopCameraStreamAsync();
      const effectiveBlob = finalVideoBlob || videoFile;
      const chosenCat = VISUAL_CATEGORIES.find((c) => c.id === categoryId) || VISUAL_CATEGORIES[0];
      const realSnapshot = posterFrame || lastRealCameraFrameRef.current || null;
      const finalTitle =
        title.trim() ||
        `Live Camera Report: ${chosenCat.label} in ${publicArea || 'Community'}`;
      const finalDescription =
        description.trim() ||
        `Recorded live incident video for ${chosenCat.label} in ${publicArea || 'our community'}. Real-time verified civic report saved to Community Feed.`;

      if (!effectiveBlob || effectiveBlob.size === 0) {
        if (liveReportIdRef.current) {
          await api.reports
            .endLive(liveReportIdRef.current, {
              expectingReplay: false,
              durationSeconds: recordedDuration,
            })
            .catch(() => {});
          liveReportIdRef.current = null;
        }
        setError(
          'No recorded video data was captured from the camera. Please record a live video or attach a video file before publishing.'
        );
        return;
      }

      const payload = {
        reportId: liveReportIdRef.current,
        videoBlob: effectiveBlob,
        poster: realSnapshot,
        title: finalTitle,
        description: finalDescription,
        durationSeconds: recordedDuration,
      };
      try {
        await uploadFinalizedLiveReplay(payload);
      } catch (uploadErr: any) {
        setPendingReplayRetry(payload);
        setError(
          uploadErr?.response?.data?.error ||
            uploadErr?.message ||
            'Failed to upload live video to cloud storage. Your recording is preserved — click Retry Video Upload.'
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not finalize live video post. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryReplayUpload = async () => {
    if (!pendingReplayRetry || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await uploadFinalizedLiveReplay(pendingReplayRetry);
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Retry upload failed. Please check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Photo Upload (with automatic canvas compression for fast, reliable persistence)
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setError('');
    Array.from(files).forEach((file) => {
      if (file.size > 15 * 1024 * 1024) {
        setError('Photo is too large. Maximum size is 15MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        const result = ev.target?.result as string;
        if (!result) return;
        const img = new Image();
        img.onload = () => {
          try {
            const maxDim = 1280;
            let w = img.width;
            let h = img.height;
            if (w > maxDim || h > maxDim) {
              if (w > h) {
                h = Math.round((h * maxDim) / w);
                w = maxDim;
              } else {
                w = Math.round((w * maxDim) / h);
                h = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, w, h);
              const compressed = canvas.toDataURL('image/jpeg', 0.84);
              setImages((prev) => [...prev, compressed || result]);
              return;
            }
          } catch {}
          setImages((prev) => [...prev, result]);
        };
        img.onerror = () => setImages((prev) => [...prev, result]);
        img.src = result;
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  // Video File Upload (Up to 5 Minutes = 300s) + Poster Extraction
  const handleVideoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    if (file.size > 75 * 1024 * 1024) {
      setError('Video file exceeds 75MB limit. Please choose a shorter or compressed clip.');
      e.target.value = '';
      return;
    }

    const tempUrl = URL.createObjectURL(file);
    const tempVideo = document.createElement('video');
    tempVideo.preload = 'metadata';
    tempVideo.muted = true;
    tempVideo.onloadedmetadata = () => {
      const duration = Math.round(tempVideo.duration || 0);
      if (duration > 305) {
        window.URL.revokeObjectURL(tempUrl);
        setPreviewVideoBlob(null);
        setVideoDurationSec(0);
        setError(`Video must be 5 minutes (300 seconds) or less. Selected video is ${Math.round(duration / 60)} minutes.`);
        return;
      }
      setVideoDurationSec(duration);
      tempVideo.currentTime = Math.min(0.5, tempVideo.duration / 2 || 0);
    };
    tempVideo.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = tempVideo.videoWidth || 640;
        canvas.height = tempVideo.videoHeight || 360;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(tempVideo, 0, 0, canvas.width, canvas.height);
          const posterDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          if (posterDataUrl) {
            setImages([posterDataUrl]);
          }
        }
      } catch {}
      window.URL.revokeObjectURL(tempUrl);
    };
    tempVideo.onerror = () => {
      window.URL.revokeObjectURL(tempUrl);
    };

    // Keep raw File binary for multipart FormData upload (avoids +33% base64 bloat)
    setPreviewVideoBlob(file);
    tempVideo.src = tempUrl;
    e.target.value = '';
  };

  const handleAudioFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (dataUrl) setAudioUrl(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Native Nigerian Voice Recording
  const startVoiceRecording = async () => {
    setError('');
    setDeviceStatusNote('');
    let stream: MediaStream | null = null;
    let usingHardwareMic = false;

    if (typeof navigator !== 'undefined' && navigator.mediaDevices) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        usingHardwareMic = true;
      } catch {
        if (navigator.mediaDevices.enumerateDevices) {
          try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const mics = devices.filter((d) => d.kind === 'audioinput' && d.deviceId);
            for (const mic of mics) {
              try {
                stream = await navigator.mediaDevices.getUserMedia({
                  audio: { deviceId: { exact: mic.deviceId } }
                });
                usingHardwareMic = true;
                break;
              } catch {}
            }
          } catch {}
        }
      }
    }

    const chosenCat = VISUAL_CATEGORIES.find((c) => c.id === categoryId) || VISUAL_CATEGORIES[0];
    const templateText = chosenCat.voiceTemplate;

    if (!stream) {
      setDeviceStatusNote('Microphone unavailable or permission denied. Please allow microphone access in your browser or upload an audio file below.');
      setError('Microphone access is needed to record a playable voice note.');
      return;
    } else {
      setDeviceStatusNote('Microphone connected — recording your real voice.');
      const recorder = createSafeMediaRecorder(stream, 'audio');
      voiceChunksRef.current = [];
      if (recorder) {
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) voiceChunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          const mimeType = recorder.mimeType || 'audio/mp4';
          const blob = new Blob(voiceChunksRef.current, { type: mimeType });
          const reader = new FileReader();
          reader.onload = (ev) => {
            const base64Audio = ev.target?.result as string;
            if (base64Audio) setAudioUrl(base64Audio);
          };
          reader.readAsDataURL(blob);
          stream?.getTracks().forEach((t) => t.stop());
        };
        try {
          recorder.start(250);
          voiceRecorderRef.current = recorder;
        } catch {}
      }
    }

    setIsRecordingVoice(true);
    setVoiceSeconds(0);
    voiceTimerRef.current = setInterval(() => {
      setVoiceSeconds((s) => s + 1);
    }, 1000);

    if (usingHardwareMic) {
      const SpeechRecognition =
        typeof window !== 'undefined'
          ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
          : null;
      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          recognition.lang = 'en-NG';
          recognition.continuous = true;
          recognition.interimResults = false;
          recognition.onresult = (event: any) => {
            let transcript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              if (event.results[i].isFinal) {
                transcript += event.results[i][0].transcript + ' ';
              }
            }
            if (transcript.trim()) {
              setDescription((prev) => (prev ? `${prev} ${transcript.trim()}` : transcript.trim()));
              if (!title.trim()) {
                setTitle(transcript.trim().slice(0, 65));
              }
            }
          };
          recognition.start();
          speechRecRef.current = recognition;
        } catch {}
      }
    }
  };

  const stopVoiceRecordingAsync = (): Promise<string> => {
    return new Promise((resolve) => {
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {}
      }
      if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
      setIsRecordingVoice(false);

      const recorder = voiceRecorderRef.current;
      if (!recorder || recorder.state === 'inactive') {
        resolve(audioUrl);
        return;
      }

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/mp4';
        const blob = new Blob(voiceChunksRef.current, { type: mimeType });
        if (blob.size === 0) {
          resolve(audioUrl);
          recorder.stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const reader = new FileReader();
        reader.onload = (ev) => {
          const base64Audio = (ev.target?.result as string) || '';
          if (base64Audio) setAudioUrl(base64Audio);
          resolve(base64Audio || audioUrl);
        };
        reader.onerror = () => resolve(audioUrl);
        reader.readAsDataURL(blob);
        recorder.stream.getTracks().forEach((t) => t.stop());
      };
      try {
        if (recorder.state === 'recording') {
          recorder.requestData();
        }
        recorder.stop();
      } catch {
        resolve(audioUrl);
      }
    });
  };

  const resolveRealLocationName = async (lat: number, lng: number): Promise<string> => {
    try {
      const res = await api.reports.reverseGeocode(lat, lng);
      if (res?.locationName && typeof res.locationName === 'string' && res.locationName.trim()) {
        return res.locationName.trim();
      }
    } catch {}
    try {
      const resp = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(6)}&longitude=${lng.toFixed(6)}&localityLanguage=en`
      );
      if (resp.ok) {
        const data = await resp.json();
        const parts = [data?.locality, data?.city, data?.principalSubdivision]
          .filter((p: any) => typeof p === 'string' && p.trim().length > 0)
          .map((p: string) => p.trim());
        const unique = Array.from(new Set(parts));
        if (unique.length > 0) return unique.slice(0, 3).join(', ');
      }
    } catch {}
    const anchors = [
      { name: 'Command, Alimosho, Lagos State', lat: 6.6496, lng: 3.3137 },
      { name: 'Ikeja, Lagos State', lat: 6.6018, lng: 3.3515 },
      { name: 'Lekki, Lagos State', lat: 6.4474, lng: 3.4723 },
      { name: 'Victoria Island, Lagos State', lat: 6.4281, lng: 3.4219 },
      { name: 'Surulere, Lagos State', lat: 6.4969, lng: 3.3563 },
      { name: 'Yaba, Lagos State', lat: 6.5158, lng: 3.3792 },
      { name: 'Abuja (FCT)', lat: 9.0765, lng: 7.3986 },
      { name: 'Port Harcourt, Rivers State', lat: 4.8156, lng: 7.0498 },
      { name: 'Kano, Kano State', lat: 12.0022, lng: 8.592 },
      { name: 'Ibadan, Oyo State', lat: 7.3775, lng: 3.947 },
      { name: 'Enugu, Enugu State', lat: 6.4474, lng: 7.51 },
      { name: 'Kaduna, Kaduna State', lat: 10.5105, lng: 7.4165 },
      { name: 'Benin City, Edo State', lat: 6.335, lng: 5.6037 },
      { name: 'Abeokuta, Ogun State', lat: 7.1475, lng: 3.3619 },
    ];
    let nearest = anchors[0];
    let minDist = Infinity;
    for (const a of anchors) {
      const d = Math.hypot(lat - a.lat, lng - a.lng);
      if (d < minDist) {
        minDist = d;
        nearest = a;
      }
    }
    return nearest.name;
  };

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLatitude('9.0765');
      setLongitude('7.3986');
      if (!publicArea.trim()) setPublicArea('Abuja (FCT)');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLatitude(lat.toFixed(6));
        setLongitude(lng.toFixed(6));
        const resolvedName = await resolveRealLocationName(lat, lng);
        setPublicArea(resolvedName);
        setLocatingGps(false);
      },
      () => {
        setLatitude('9.0765');
        setLongitude('7.3986');
        if (!publicArea.trim()) {
          setPublicArea('Abuja (FCT)');
        }
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const resolveBackendCategoryId = () => {
    if (categories.some((c) => c.id === categoryId)) return categoryId;
    const slugMap: Record<string, string> = {
      'cat-roads': 'road',
      'cat-drainage': 'drain',
      'cat-lighting': 'light',
      'cat-waste': 'waste',
      'cat-water': 'water',
      'cat-other': 'public',
    };
    const keyword = slugMap[categoryId] || 'road';
    if (categories.length > 0) {
      const matched = categories.find((c) => c.name.toLowerCase().includes(keyword));
      if (matched) return matched.id;
      return categories[0].id;
    }
    return categoryId || 'cat-roads';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRecordingLiveVideo) {
      await handleEndLiveAndPublishPost();
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      let resolvedVideoUrl = videoUrl;
      let resolvedVideoBlob: Blob | null = videoFile;
      let resolvedAudioUrl = audioUrl;
      let resolvedImages = [...images];

      if (isRecordingVoice) {
        const finalAudio = await stopVoiceRecordingAsync();
        if (finalAudio) resolvedAudioUrl = finalAudio;
      }

      if (isStreamingCamera) {
        const { finalVideoUrl, finalVideoBlob, posterFrame } = await stopCameraStreamAsync();
        if (finalVideoUrl) resolvedVideoUrl = finalVideoUrl;
        if (finalVideoBlob) resolvedVideoBlob = finalVideoBlob;
        if (posterFrame) {
          resolvedImages = [posterFrame, ...resolvedImages];
        }
      }

      const chosenCat = VISUAL_CATEGORIES.find((c) => c.id === categoryId) || VISUAL_CATEGORIES[0];

      const finalTitle =
        title.trim() ||
        (isLiveReport
          ? `Live Camera Report: ${chosenCat.defaultTitle} at ${publicArea || 'Community'}`
          : chosenCat.defaultTitle);
      const finalDescription =
        description.trim() ||
        (resolvedAudioUrl
          ? chosenCat.voiceTemplate || `Voice report submitted for ${chosenCat.label}.`
          : `Community report documented for ${chosenCat.label} in ${publicArea || 'our community'}.`);

      const allowVideoPayload = !isLiveReport || LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED;
      const effectiveVideoBlob = allowVideoPayload ? resolvedVideoBlob : null;
      const effectiveExternalVideoUrl =
        allowVideoPayload &&
        !effectiveVideoBlob &&
        resolvedVideoUrl &&
        !resolvedVideoUrl.startsWith('blob:')
          ? resolvedVideoUrl
          : undefined;

      const res = await api.reports.create({
        title: finalTitle,
        description: finalDescription,
        severity: severity || 'HIGH',
        categoryId: resolveBackendCategoryId(),
        publicArea: publicArea.trim() || user?.community || 'Nigeria Community',
        latitude: latitude ? parseFloat(latitude) : 9.0765,
        longitude: longitude ? parseFloat(longitude) : 7.3986,
        images: resolvedImages,
        videoUrl: effectiveExternalVideoUrl,
        videoFile: effectiveVideoBlob,
        durationSeconds: videoDurationSec > 0 ? videoDurationSec : undefined,
        audioUrl: resolvedAudioUrl || undefined,
        isLive: isLiveReport,
        reporterName: user?.name || undefined
      });
      setCreatedReport(res.report);
      if (res?.report && typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem('fix9ja_feed_cache_v1');
          const prev = raw ? JSON.parse(raw) : [];
          const list = Array.isArray(prev) ? prev.filter((r: any) => r?.id !== res.report.id) : [];
          localStorage.setItem('fix9ja_feed_cache_v1', JSON.stringify([res.report, ...list].slice(0, 30)));
        } catch {}
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not publish your post. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (createdReport) {
    const isEndedLiveNoReplay =
      isLiveReport && !createdReport.isLive && !LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED;
    const isSavedLiveVideo =
      LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED &&
      (isLiveReport || createdReport.videoUrl) &&
      !createdReport.isLive;
    return (
      <Layout title="Post Published — Fix9ja Nigeria">
        <div className="py-12 px-4 max-w-xl mx-auto">
          <Card className="p-8 bg-white border border-slate-200 rounded-3xl text-center space-y-5 shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#008751] flex items-center justify-center mx-auto">
              <Icon name="checkCircle" className="w-8 h-8" strokeWidth={2.2} />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              {isEndedLiveNoReplay
                ? 'Live Broadcast Ended'
                : isSavedLiveVideo
                ? 'Live Broadcast Ended & Saved to Community Feed'
                : createdReport.isLive
                ? 'Live Broadcast Broadcasting to Feed'
                : 'Published to Community Feed'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isEndedLiveNoReplay
                ? 'Your live broadcast has ended. Replay saving is currently disabled; your report details, comments, and community endorsements remain on the feed.'
                : isSavedLiveVideo
                ? 'Your recorded live incident video has been saved as a permanent post on the Community Feed. Neighbors, Field Officers, and LGA staff can now watch the full recording.'
                : createdReport.isLive
                ? 'Field Officers and Administrators have received an instant Live Broadcast notification on their devices.'
                : 'Your report is now live on the Community Feed for neighbors to endorse, comment, and share.'}
            </p>
            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/">
                <Button className="w-full sm:w-auto bg-[#008751] text-white font-semibold rounded-full px-6">
                  View on Community Feed
                </Button>
              </Link>
              <Link href={`/report/${createdReport.id}`}>
                <Button variant="outline" className="w-full sm:w-auto font-semibold rounded-full px-6">
                  Open Post Details
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Create Community Post — Fix9ja Nigeria">
      <div className="py-8 px-4 bg-[#F4F6F8] min-h-screen">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Create Community Report</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Share photos, a 5-minute video, a native Nigerian voice note, or stream Live from your camera.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <Icon name="x" className="w-4 h-4" />
              <span>Cancel</span>
            </Link>
          </div>

          {error && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-2 min-w-0">
                <Icon name="alert" className="w-4 h-4 text-red-600 shrink-0" />
                <span>{error}</span>
              </div>
              {pendingReplayRetry && (
                <button
                  type="button"
                  onClick={handleRetryReplayUpload}
                  disabled={submitting}
                  className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  {submitting ? 'Retrying Upload...' : 'Retry Video Upload'}
                </button>
              )}
            </div>
          )}

          {deviceStatusNote && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-[#008751] font-medium flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <Icon name="checkCircle" className="w-4 h-4 shrink-0" />
                <span>{deviceStatusNote}</span>
              </div>
              <button
                type="button"
                onClick={() => setDeviceStatusNote('')}
                className="text-slate-400 hover:text-slate-700"
              >
                <Icon name="x" className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* STEP 1: Visual Category Cards */}
            <Card className="p-5 sm:p-6 bg-white border border-slate-200/90 rounded-3xl shadow-2xs space-y-3.5">
              <label className="block text-sm font-bold text-slate-900">
                1. Select Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {VISUAL_CATEGORIES.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategoryId(cat.id);
                        if (!title.trim()) setTitle(cat.defaultTitle);
                      }}
                      className={`group relative rounded-2xl overflow-hidden border text-left transition-all h-24 flex flex-col justify-end p-3 ${
                        selected
                          ? 'border-[#008751] ring-2 ring-[#008751]'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <img
                        src={cat.photo}
                        alt={cat.label}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div
                        className={`absolute inset-0 ${
                          selected
                            ? 'bg-gradient-to-t from-[#008751]/90 via-black/45 to-black/20'
                            : 'bg-gradient-to-t from-black/85 via-black/40 to-black/15'
                        }`}
                      />
                      <div className="relative z-10 flex items-center justify-between text-white">
                        <span className="text-xs font-bold leading-tight">{cat.label}</span>
                        <Icon name={cat.icon} className="w-4 h-4 text-white shrink-0 ml-1" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* STEP 2: Location */}
            <Card className="p-5 sm:p-6 bg-white border border-slate-200/90 rounded-3xl shadow-2xs space-y-3.5">
              <label className="block text-sm font-bold text-slate-900">
                2. Community / Street Location
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white focus-within:border-[#008751] focus-within:ring-2 focus-within:ring-[#008751]/15 transition-all">
                  <Icon name="pin" className="w-4 h-4 text-[#008751] shrink-0" />
                  <input
                    type="text"
                    placeholder="State, LGA, street name, or landmark (e.g. Wuse 2 Abuja, Ikeja Lagos, Port Harcourt)..."
                    value={publicArea}
                    onChange={(e) => setPublicArea(e.target.value)}
                    required
                    className="w-full bg-transparent border-0 p-0 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-0"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  disabled={locatingGps}
                  className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#008751] border border-emerald-200 text-xs font-semibold shrink-0 transition-colors"
                >
                  <Icon name="pin" className="w-4 h-4" />
                  <span>{locatingGps ? 'Detecting GPS...' : 'Pin GPS Location'}</span>
                </button>
              </div>

              {latitude && longitude && (
                <p className="text-xs text-[#008751] font-medium flex items-center space-x-1.5">
                  <Icon name="checkCircle" className="w-4 h-4" />
                  <span>Exact GPS coordinates attached ({latitude}, {longitude})</span>
                </p>
              )}

              {sameAreaMatches.length > 0 && (
                <div className="mt-3 p-4 rounded-2xl bg-amber-50/90 border border-amber-200 space-y-2.5">
                  <div className="flex items-start space-x-2.5">
                    <Icon name="bell" className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-xs font-bold text-amber-900">
                        Already Reported in {publicArea || 'This Area'}
                      </h4>
                      <p className="text-xs text-amber-800 mt-0.5">
                        Neighbors have already logged a similar issue here. Check if field work has started:
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {sameAreaMatches.slice(0, 2).map((m: any) => (
                      <div
                        key={m.id}
                        className="p-3 rounded-xl bg-white border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-bold text-slate-900">{m.title}</div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            {m.publicArea} &bull;{' '}
                            <strong className={m.workHasBegun ? 'text-blue-700' : 'text-amber-700'}>
                              {m.workHasBegun
                                ? 'Work Has Started on Site'
                                : 'Reported — Awaiting Field Crew'}
                            </strong>
                          </div>
                        </div>
                        <Link
                          href={`/report/${m.id}`}
                          className="px-3.5 py-1.5 rounded-full bg-slate-900 text-white text-xs font-semibold text-center shrink-0"
                        >
                          View Post
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* STEP 3: Defect Severity Stage */}
            <Card className="p-5 sm:p-6 bg-white border border-slate-200/90 rounded-3xl shadow-2xs space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="block text-sm font-bold text-slate-900">
                  3. Defect Severity Stage
                </label>
                <span className="text-xs text-slate-500 font-medium">
                  Select how urgent this issue is for the local team
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SEVERITY_LEVELS.map((lvl) => {
                  const selected = severity === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setSeverity(lvl.id)}
                      className={`p-3.5 rounded-2xl border text-left transition-all flex items-start space-x-3 ${
                        selected
                          ? `ring-2 ring-[#008751] border-[#008751] ${lvl.colorClass}`
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/70 text-slate-800'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${lvl.badgeClass}`}>
                        <Icon name={lvl.icon} className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold leading-tight">{lvl.label}</span>
                          {selected && (
                            <span className="text-[10px] font-black uppercase tracking-wider text-[#008751] bg-white px-2 py-0.5 rounded-full border border-emerald-300 shadow-2xs">
                              Selected
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                          {lvl.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* STEP 4: Multimedia Capture (Photo & Voice; Video & Go Live restored when LIVE_VIDEO_AND_REPLAY_ENABLED is true) */}
            <Card className="p-5 sm:p-6 bg-white border border-slate-200/90 rounded-3xl shadow-2xs space-y-4">
              <label className="block text-sm font-bold text-slate-900">
                {LIVE_VIDEO_AND_REPLAY_ENABLED
                  ? '4. Capture Media, Native Voice, or Go Live'
                  : '4. Capture Photo or Native Voice'}
              </label>

              {/* Media Mode Selector Tabs */}
              <div
                className={`grid gap-2 ${
                  LIVE_VIDEO_AND_REPLAY_ENABLED
                    ? isPhoneViewport && user
                      ? 'grid-cols-2 sm:grid-cols-4'
                      : 'grid-cols-3'
                    : 'grid-cols-2'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMediaTab('photo');
                    setIsLiveReport(false);
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-center space-x-2 ${
                    mediaTab === 'photo'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon name="camera" className="w-4 h-4" />
                  <span>Photo</span>
                </button>

                {LIVE_VIDEO_AND_REPLAY_ENABLED && (
                  <button
                    type="button"
                    onClick={() => {
                      setMediaTab('video');
                      setIsLiveReport(false);
                    }}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-center space-x-2 ${
                      mediaTab === 'video'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Icon name="video" className="w-4 h-4" />
                    <span>5-Min Video</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMediaTab('voice');
                    setIsLiveReport(false);
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-center space-x-2 ${
                    mediaTab === 'voice'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon name="mic" className="w-4 h-4" />
                  <span>Native Voice</span>
                </button>

                {LIVE_VIDEO_AND_REPLAY_ENABLED && user && (
                  <button
                    type="button"
                    onClick={() => {
                      setMediaTab('live');
                      setIsLiveReport(true);
                    }}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-center space-x-2 ${
                      mediaTab === 'live'
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                    }`}
                  >
                    <Icon name="radio" className="w-4 h-4" />
                    <span>Go Live</span>
                  </button>
                )}
              </div>

              {/* TAB A: PHOTO UPLOAD */}
              {mediaTab === 'photo' && (
                <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mx-auto text-[#008751]">
                    <Icon name="camera" className="w-5 h-5" />
                  </div>
                  <div className="text-xs text-slate-600">
                    Take a photo with your camera or upload photos showing the issue clearly.
                  </div>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <label className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white text-xs font-semibold cursor-pointer transition-colors">
                      <Icon name="camera" className="w-4 h-4" />
                      <span>Take / Select Photos</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        multiple
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {images.length > 0 && (
                    <div className="grid grid-cols-3 gap-2.5 pt-3">
                      {images.map((img, i) => (
                        <div key={i} className="relative rounded-xl overflow-hidden border border-slate-200 h-28 bg-slate-900">
                          <img src={img} alt="Uploaded preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setImages(images.filter((_, idx) => idx !== i))}
                            className="absolute top-1.5 right-1.5 bg-black/75 text-white w-6 h-6 rounded-full flex items-center justify-center"
                          >
                            <Icon name="x" className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB B: UP TO 5-MINUTE VIDEO */}
              {mediaTab === 'video' && VIDEO_AND_REPLAY_UNAVAILABLE && (
                <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-white border border-amber-200 flex items-center justify-center mx-auto text-amber-700">
                    <Icon name="video" className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-bold text-amber-950">
                    Video Attachments Temporarily Unavailable
                  </div>
                  <p className="text-xs text-amber-900 max-w-md mx-auto leading-relaxed">
                    {VIDEO_UNAVAILABLE_MESSAGE}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMediaTab('photo');
                        setIsLiveReport(false);
                      }}
                      className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white text-xs font-semibold transition-colors"
                    >
                      <Icon name="camera" className="w-4 h-4" />
                      <span>Use Photo Report</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMediaTab('voice');
                        setIsLiveReport(false);
                      }}
                      className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold transition-colors"
                    >
                      <Icon name="mic" className="w-4 h-4 text-[#008751]" />
                      <span>Use Voice Note</span>
                    </button>
                  </div>
                </div>
              )}

              {mediaTab === 'video' && !VIDEO_AND_REPLAY_UNAVAILABLE && (
                <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mx-auto text-blue-600">
                    <Icon name="video" className="w-5 h-5" />
                  </div>
                  <div className="text-xs text-slate-700 font-medium">
                    Record in compressed <strong>720p</strong> from your camera or upload a video up to{' '}
                    <strong>5 Minutes (300 seconds)</strong>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <label className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white text-xs font-semibold cursor-pointer transition-colors">
                      <Icon name="upload" className="w-4 h-4" />
                      <span>Upload Video File (Max 5m)</span>
                      <input
                        type="file"
                        accept="video/*"
                        onChange={handleVideoFileUpload}
                        className="hidden"
                      />
                    </label>
                    {!isRecordingLiveVideo ? (
                      <button
                        type="button"
                        onClick={() => startLiveRecordingFromCamera(false)}
                        className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                      >
                        <Icon name="video" className="w-4 h-4" />
                        <span>Record Camera Video</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => stopCameraStreamAsync()}
                        className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-red-600 text-white text-xs font-semibold"
                      >
                        <Icon name="stop" fill="currentColor" className="w-3.5 h-3.5" />
                        <span>Stop Recording ({formatTimer(liveSeconds)} / 5:00)</span>
                      </button>
                    )}
                  </div>

                  {isStreamingCamera && (
                    <div className="mt-3 rounded-2xl overflow-hidden bg-black border border-slate-800">
                      <video
                        ref={attachLiveVideoElement}
                        autoPlay
                        muted
                        playsInline
                        className="w-full max-h-80 object-cover"
                      />
                    </div>
                  )}

                  {videoUrl && !isStreamingCamera && (
                    <div className="mt-3 space-y-2">
                      <div className="text-xs font-semibold text-[#008751] flex items-center justify-center space-x-1.5">
                        <Icon name="checkCircle" className="w-4 h-4" />
                        <span>Video Ready for Feed {videoDurationSec > 0 ? `(${formatTimer(videoDurationSec)})` : ''}</span>
                      </div>
                      <video
                        src={videoUrl}
                        controls
                        playsInline
                        preload="auto"
                        className="w-full max-h-72 rounded-2xl bg-black mx-auto"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewVideoBlob(null);
                          setVideoDurationSec(0);
                        }}
                        className="text-xs text-red-600 hover:underline font-medium"
                      >
                        Remove Video
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB C: VOICE NOTE RECORDING */}
              {mediaTab === 'voice' && (
                <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-center space-y-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-white border border-emerald-200 flex items-center justify-center mx-auto text-[#008751]">
                    <Icon name="mic" className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    Record Voice Note Evidence
                  </div>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    Record a clear voice description of the infrastructure defect to attach to your civic report.
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    {!isRecordingVoice ? (
                      <button
                        type="button"
                        onClick={startVoiceRecording}
                        className="inline-flex items-center space-x-2 px-6 py-3 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white text-xs font-bold shadow-xs transition-colors"
                      >
                        <Icon name="mic" className="w-4 h-4" />
                        <span>Record Voice Note</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => stopVoiceRecordingAsync()}
                        className="inline-flex items-center space-x-2 px-6 py-3 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold animate-pulse"
                      >
                        <Icon name="stop" fill="currentColor" className="w-3.5 h-3.5" />
                        <span>Stop Recording ({formatTimer(voiceSeconds)})</span>
                      </button>
                    )}

                    <label className="inline-flex items-center space-x-2 px-4 py-3 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer transition-colors">
                      <Icon name="upload" className="w-4 h-4 text-[#008751]" />
                      <span>Upload Voice Note</span>
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={handleAudioFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {audioUrl && (
                    <div className="pt-3 w-full max-w-md mx-auto">
                      <div className="rounded-2xl bg-gradient-to-br from-[#022C22] via-[#064E3B] to-[#047857] text-white p-4 border border-emerald-700/50 shadow-md">
                        <audio
                          ref={previewVoiceAudioRef}
                          src={audioUrl}
                          className="hidden"
                          onPlay={() => setPlayingPreviewVoice(true)}
                          onPause={() => setPlayingPreviewVoice(false)}
                          onEnded={() => setPlayingPreviewVoice(false)}
                        />
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-emerald-400/35 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200">
                            <Icon name="mic" className="w-3 h-3 text-emerald-300" />
                            <span>Attached Voice Note</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              previewVoiceAudioRef.current?.pause();
                              setPlayingPreviewVoice(false);
                              setAudioUrl('');
                            }}
                            className="text-[11px] font-bold text-emerald-200 hover:text-white underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              const el = previewVoiceAudioRef.current;
                              if (!el) return;
                              if (playingPreviewVoice) {
                                el.pause();
                              } else {
                                el.play().catch(() => {});
                              }
                            }}
                            className="w-10 h-10 rounded-full bg-[#10B981] hover:bg-[#059669] text-white flex items-center justify-center shrink-0 shadow-md cursor-pointer"
                            aria-label={playingPreviewVoice ? 'Pause voice preview' : 'Play voice preview'}
                          >
                            <Icon
                              name={playingPreviewVoice ? 'pause' : 'play'}
                              fill="currentColor"
                              className="w-4 h-4"
                            />
                          </button>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-end space-x-1 h-6">
                              {[35, 70, 50, 92, 60, 84, 42, 88, 66, 48, 80, 62, 94, 52, 74, 45].map((h, i) => (
                                <span
                                  key={i}
                                  style={{ height: `${playingPreviewVoice ? Math.max(24, (h + i * 13) % 100) : h}%` }}
                                  className={`flex-1 rounded-full transition-all duration-200 ${
                                    playingPreviewVoice ? 'bg-emerald-300 animate-pulse' : 'bg-white/35'
                                  }`}
                                />
                              ))}
                            </div>
                            <p className="text-[11px] text-emerald-100/85 mt-1 text-left">
                              {playingPreviewVoice ? 'Playing voice note preview...' : 'Tap play to preview your voice note'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB D: INSTAGRAM / FACEBOOK STYLE REAL CAMERA LIVE STREAM */}
              {mediaTab === 'live' && Boolean(user) && VIDEO_AND_REPLAY_UNAVAILABLE && (
                <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-white border border-amber-200 flex items-center justify-center mx-auto text-amber-700">
                    <Icon name="radio" className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-bold text-amber-950">
                    Live Broadcast &amp; Replay Saving Temporarily Unavailable
                  </div>
                  <p className="text-xs text-amber-900 max-w-md mx-auto leading-relaxed">
                    {VIDEO_UNAVAILABLE_MESSAGE}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMediaTab('photo');
                        setIsLiveReport(false);
                      }}
                      className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white text-xs font-semibold transition-colors"
                    >
                      <Icon name="camera" className="w-4 h-4" />
                      <span>Submit Photo Report</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMediaTab('voice');
                        setIsLiveReport(false);
                      }}
                      className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold transition-colors"
                    >
                      <Icon name="mic" className="w-4 h-4 text-[#008751]" />
                      <span>Record Voice Report</span>
                    </button>
                  </div>
                </div>
              )}

              {mediaTab === 'live' && Boolean(user) && !VIDEO_AND_REPLAY_UNAVAILABLE && (
                <div className="rounded-3xl overflow-hidden bg-slate-950 border border-slate-800 shadow-2xl text-white">
                  {/* Top Instagram/Facebook Live Overlay Bar */}
                  <div className="px-4 py-3 bg-gradient-to-b from-black/90 to-black/40 flex flex-wrap items-center justify-between gap-2 border-b border-white/10">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#008751] to-emerald-400 text-white font-bold text-xs flex items-center justify-center ring-2 ring-red-500">
                        {(user?.name || user?.email || 'R').charAt(0).toUpperCase()}
                      </div>
                      <div className="text-left">
                        <div className="text-xs font-bold text-white leading-tight">
                          {user?.name || 'Resident Live'}
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {publicArea.trim() || 'Live Incident Camera'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      {isRecordingLiveVideo ? (
                        <>
                          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-md bg-gradient-to-r from-red-600 to-rose-600 text-white text-[11px] font-black tracking-wide uppercase shadow-md">
                            <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                            <span>LIVE &bull; {formatTimer(liveSeconds)}</span>
                          </span>
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-black/60 border border-white/15 text-[11px] font-semibold text-white">
                            <Icon name="users" className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{liveViewerCount}</span>
                          </span>
                        </>
                      ) : (
                        <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-emerald-300">
                          <span className="w-2 h-2 rounded-full bg-emerald-400" />
                          <span>{isStreamingCamera ? 'Camera Ready' : 'Connecting Camera...'}</span>
                        </span>
                      )}

                      {/* Flip / Switch Camera Button */}
                      <button
                        type="button"
                        onClick={handleFlipCamera}
                        title="Switch Front / Rear Camera"
                        className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                      >
                        <Icon name="camera" className="w-4 h-4" />
                      </button>

                      {/* Mute / Unmute Mic Button */}
                      <button
                        type="button"
                        onClick={handleToggleMic}
                        title={micMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                        className={`p-2 rounded-full transition-colors ${
                          micMuted ? 'bg-red-600/80 text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                      >
                        <Icon name="mic" className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Camera Selector Dropdown if multiple cameras are detected */}
                  {videoDevices.length > 1 && (
                    <div className="px-4 py-2 bg-slate-900/90 border-b border-white/10 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400 font-medium">Camera Source:</span>
                      <select
                        value={selectedDeviceId}
                        onChange={(e) => {
                          setSelectedDeviceId(e.target.value);
                          openRealCameraPreview(e.target.value);
                        }}
                        className="bg-slate-800 text-white text-xs rounded-lg px-2.5 py-1 border border-slate-700 focus:outline-none"
                      >
                        {videoDevices.map((d, idx) => (
                          <option key={d.deviceId || idx} value={d.deviceId}>
                            {d.label || `Camera ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Real Camera Viewfinder Area */}
                  <div className="relative bg-black min-h-[420px] sm:min-h-[480px] flex items-center justify-center overflow-hidden">
                    {isStreamingCamera && (
                      <>
                        <video
                          ref={attachLiveVideoElement}
                          autoPlay
                          muted
                          playsInline
                          className="w-full h-[420px] sm:h-[480px] object-cover"
                        />

                        {/* Floating Hearts Animation (Instagram / Facebook Live style) */}
                        <div className="absolute right-4 bottom-28 flex flex-col items-center space-y-2 pointer-events-none z-20">
                          {liveFloatingHearts.map((h) => (
                            <div
                              key={h.id}
                              style={{ right: `${h.right}px` }}
                              className="w-9 h-9 rounded-full bg-rose-500/80 text-white flex items-center justify-center shadow-lg animate-bounce"
                            >
                              <Icon name="heart" fill="currentColor" className="w-4 h-4" />
                            </div>
                          ))}
                        </div>

                        {/* Instagram / Facebook Live Transparent Comments Stream on Bottom-Left */}
                        <div className="absolute left-4 right-20 bottom-24 space-y-1.5 max-w-sm pointer-events-none z-10">
                          {liveComments.slice(-3).map((c) => (
                            <div
                              key={c.id}
                              className="px-3 py-1.5 rounded-2xl bg-black/55 backdrop-blur-md border border-white/10 text-left text-xs text-white flex items-start space-x-2"
                            >
                              <span className="font-extrabold text-emerald-300 shrink-0">{c.author}:</span>
                              <span className="text-white/95 leading-snug">{c.text}</span>
                            </div>
                          ))}
                        </div>

                        {/* Bottom Instagram/Facebook Live Control Bar inside Viewfinder */}
                        <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/95 via-black/70 to-transparent flex flex-wrap items-center justify-between gap-2 z-20">
                          {/* Live Comment Input Pill */}
                          <div className="flex items-center space-x-2 flex-1 min-w-[180px] max-w-xs">
                            <input
                              type="text"
                              value={liveCommentDraft}
                              onChange={(e) => setLiveCommentDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSendLiveOverlayComment();
                                }
                              }}
                              placeholder="Pin a live comment..."
                              className="w-full px-3.5 py-2 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs text-white placeholder-white/65 focus:outline-none focus:border-white/50"
                            />
                            <button
                              type="button"
                              onClick={triggerFloatingHeart}
                              className="w-9 h-9 rounded-full bg-rose-500/30 hover:bg-rose-500/50 border border-rose-400/40 flex items-center justify-center text-rose-400 shrink-0 transition-colors"
                              title="Send Live Heart"
                            >
                              <Icon name="heart" fill="currentColor" className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="flex items-center space-x-2.5">
                            {!isRecordingLiveVideo ? (
                              <button
                                type="button"
                                onClick={() => startLiveRecordingFromCamera(true)}
                                className="px-6 py-3 rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 hover:from-red-500 hover:to-rose-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-red-600/40 flex items-center space-x-2 ring-4 ring-white/20 transition-all"
                              >
                                <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping" />
                                <span>Go Live Now</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={handleEndLiveAndPublishPost}
                                disabled={submitting}
                                className="px-5 py-3 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-black uppercase tracking-wider shadow-lg flex items-center space-x-2 ring-4 ring-red-500/30 disabled:opacity-50"
                              >
                                <Icon name="stop" fill="currentColor" className="w-3.5 h-3.5" />
                                <span>
                                  {submitting
                                    ? LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED
                                      ? 'Saving Video Post...'
                                      : 'Ending Live Broadcast...'
                                    : LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED
                                    ? 'End Live & Save Post'
                                    : 'End Live Broadcast'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      </>
                    )}

                    {/* Recorded / Selected Live Video Stream inside Instagram/Facebook Live Studio */}
                    {LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED && !isStreamingCamera && videoUrl && (
                      <div className="relative w-full h-[420px] sm:h-[480px] bg-black flex items-center justify-center overflow-hidden">
                        <video
                          src={videoUrl}
                          autoPlay
                          loop
                          controls
                          playsInline
                          className="w-full h-full object-cover"
                        />

                        {/* Instagram Live Overlay Badges on top of the video */}
                        <div className="absolute top-3 left-3 flex items-center space-x-2 pointer-events-none">
                          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-md bg-gradient-to-r from-red-600 to-rose-600 text-white text-[11px] font-black uppercase shadow-md">
                            <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                            <span>LIVE RECORDING SAVED</span>
                          </span>
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-black/65 border border-white/15 text-[11px] font-semibold text-white">
                            <Icon name="users" className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{liveViewerCount} Staff &amp; Neighbors</span>
                          </span>
                        </div>

                        {/* Live Comments Stream Overlay */}
                        <div className="absolute left-3 bottom-16 space-y-1.5 max-w-xs pointer-events-none">
                          {liveComments.slice(-2).map((c) => (
                            <div
                              key={c.id}
                              className="px-3 py-1 rounded-2xl bg-black/60 backdrop-blur-md border border-white/10 text-left text-[11px] text-white"
                            >
                              <span className="font-bold text-emerald-300">{c.author}: </span>
                              <span>{c.text}</span>
                            </div>
                          ))}
                        </div>

                        <div className="absolute top-3 right-3 flex items-center space-x-2">
                          <button
                            type="button"
                            onClick={handleEndLiveAndPublishPost}
                            disabled={submitting}
                            className="px-4 py-2 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white text-xs font-bold flex items-center space-x-1.5 shadow-lg disabled:opacity-50"
                          >
                            <Icon name="checkCircle" className="w-4 h-4" />
                            <span>{submitting ? 'Saving Video Post...' : 'Save as Video Post to Feed'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewVideoBlob(null);
                              openRealCameraPreview();
                            }}
                            className="px-3.5 py-2 rounded-full bg-black/75 hover:bg-black text-white border border-white/20 text-xs font-semibold flex items-center space-x-1.5 shadow-md"
                          >
                            <Icon name="camera" className="w-3.5 h-3.5 text-red-400" />
                            <span>Retake</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Real Camera Permission / Windows Hardware Helper (When Windows reports "Requested device not found" or blocked) */}
                    {!isStreamingCamera && !videoUrl && (
                      <div className="p-6 sm:p-8 max-w-lg mx-auto text-center space-y-4">
                        <div className="w-14 h-14 rounded-full bg-red-500/20 border border-red-500/40 flex items-center justify-center mx-auto text-red-400">
                          <Icon name="camera" className="w-7 h-7" />
                        </div>

                        <div className="space-y-1.5">
                          <h3 className="text-base font-extrabold text-white">
                            {cameraErrorReason === 'permission-denied'
                              ? 'Allow Your Browser Camera to Go Live'
                              : cameraErrorReason === 'in-use'
                              ? 'Camera is Busy in Another App'
                              : 'Windows Reports Your Camera is Turned Off'}
                          </h3>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {cameraErrorReason === 'not-found'
                              ? 'Your browser reported "Requested device not found" because Windows 11 currently has your laptop webcam switched off or disabled.'
                              : cameraErrorMessage}
                          </p>
                        </div>

                        {cameraErrorReason === 'not-found' && (
                          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 text-left text-xs space-y-2 text-slate-200">
                            <div className="font-bold text-emerald-300">
                              How to turn on your Windows 11 laptop camera:
                            </div>
                            <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-slate-200">
                              <li>
                                <strong>Check your keyboard camera key:</strong> Press{' '}
                                <code className="px-1.5 py-0.5 rounded bg-black/50 text-emerald-300">F8</code>,{' '}
                                <code className="px-1.5 py-0.5 rounded bg-black/50 text-emerald-300">F10</code>, or{' '}
                                <code className="px-1.5 py-0.5 rounded bg-black/50 text-emerald-300">Fn + Camera Key</code>{' '}
                                (or slide the physical camera privacy switch above your screen).
                              </li>
                              <li>
                                <strong>Enable Windows 11 Camera Access:</strong> Click{' '}
                                <a
                                  href="ms-settings:privacy-webcam"
                                  className="text-emerald-300 underline font-bold hover:text-emerald-200"
                                >
                                  Open Windows 11 Camera Settings ↗
                                </a>{' '}
                                and make sure <strong>Camera access</strong> is switched <strong>On</strong>.
                              </li>
                              <li>
                                Then click <strong>Retry Real Camera</strong> below, or select a video from your device to broadcast live now.
                              </li>
                            </ol>
                          </div>
                        )}

                        {cameraErrorReason === 'permission-denied' && (
                          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 text-left text-xs space-y-2 text-slate-200">
                            <div className="font-bold text-emerald-300">
                              How to unblock your camera in Chrome:
                            </div>
                            <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-slate-200">
                              <li>
                                Click the <strong>Tune / Site Settings icon</strong> on the left side of{' '}
                                <code className="px-1.5 py-0.5 rounded bg-black/50 text-emerald-300">
                                  localhost:3000
                                </code>{' '}
                                in your browser address bar above.
                              </li>
                              <li>
                                Switch <strong>Camera</strong> from Block to <strong>Allow</strong>.
                              </li>
                              <li>
                                Your real camera will start automatically, or tap{' '}
                                <strong>Retry Real Camera</strong> below.
                              </li>
                            </ol>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => openRealCameraPreview()}
                            className="inline-flex items-center space-x-2 px-5 py-3 rounded-full bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white text-xs font-bold shadow-lg transition-all"
                          >
                            <Icon name="camera" className="w-4 h-4" />
                            <span>Retry Real Camera</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => startSimulatedLiveBroadcast()}
                            className="inline-flex items-center space-x-2 px-5 py-3 rounded-full bg-gradient-to-r from-rose-600 via-red-600 to-amber-600 hover:brightness-110 text-white text-xs font-extrabold shadow-lg transition-all"
                          >
                            <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping" />
                            <span>Go Live with Incident Feed</span>
                          </button>

                          <a
                            href="ms-settings:privacy-webcam"
                            className="inline-flex items-center space-x-2 px-4 py-3 rounded-full bg-white/15 hover:bg-white/25 text-emerald-300 border border-emerald-400/30 text-xs font-bold transition-colors"
                          >
                            <Icon name="cog" className="w-4 h-4" />
                            <span>Windows Camera Settings</span>
                          </a>

                          <label className="inline-flex items-center space-x-2 px-5 py-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shadow-lg transition-colors">
                            <Icon name="video" className="w-4 h-4" />
                            <span>
                              {LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED
                                ? 'Broadcast Video Clip Live'
                                : 'Upload 5-Min Video Instead'}
                            </span>
                            <input
                              type="file"
                              accept="video/*"
                              capture="environment"
                              onChange={(e) => {
                                if (LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED) {
                                  setIsLiveReport(true);
                                } else {
                                  setIsLiveReport(false);
                                  setMediaTab('video');
                                }
                                handleVideoFileUpload(e);
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Caption / Description Box */}
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">
                    Caption / Details
                  </label>
                  {!isRecordingVoice && (
                    <button
                      type="button"
                      onClick={() => {
                        setMediaTab('voice');
                        startVoiceRecording();
                      }}
                      className="text-xs font-semibold text-[#008751] hover:underline flex items-center space-x-1"
                    >
                      <Icon name="mic" className="w-3.5 h-3.5" />
                      <span>Record Voice Note</span>
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  placeholder="Describe the situation in your area..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:border-[#008751]"
                />
              </div>
            </Card>

            {/* Submit Button */}
            <Button
              type="submit"
              size="lg"
              loading={submitting}
              className={`w-full py-3.5 rounded-full text-white font-bold text-sm transition-colors ${
                isRecordingLiveVideo || isLiveReport
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-[#008751] hover:bg-[#006B3F]'
              }`}
            >
              {isRecordingLiveVideo
                ? LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED
                  ? 'End Live & Save Post to Feed'
                  : 'End Live Broadcast'
                : isLiveReport
                ? LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED && videoUrl
                  ? 'Save Live Video Post to Feed'
                  : 'Go Live Now'
                : 'Publish Post to Community Feed'}
            </Button>
          </form>
        </div>
      </div>
    </Layout>
  );
}
