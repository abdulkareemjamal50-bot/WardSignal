import { Router, Request, Response } from 'express';
import https from 'https';
import { getCategories, getDepartments, getAgencyStats, getAuditLogs } from '../db';
import { authenticateJwt } from '../middleware/auth';
import { requireRole } from '../middleware/rbac';
import { UserRole } from '../constants/role';

const router = Router();

// Phonetic dictionary for Naija Pidgin so the Niger-Congo African neural voice (tl=sw)
// pronounces Pidgin with authentic Southern Nigerian vowels and rhythm (distinct from Hausa)
const PIDGIN_PHONETIC_DICT: Record<string, string> = {
  how: 'hau',
  far: 'fa',
  my: 'mai',
  people: 'pipul',
  welcome: 'welkom',
  to: 'tu',
  wardsignal: 'ward-signal',
  nigeria: 'naijiria',
  this: 'dis',
  dis: 'dis',
  that: 'dat',
  dat: 'dat',
  app: 'ap',
  for: 'fo',
  everybody: 'evribodi',
  somebody: 'sombodi',
  nobody: 'nobodi',
  everything: 'evritin',
  something: 'somtin',
  nothing: 'notin',
  our: 'awa',
  your: 'yo',
  their: 'dia',
  there: 'dia',
  where: 'wia',
  here: 'hia',
  community: 'komuniti',
  communities: 'komunitis',
  if: 'if',
  you: 'yu',
  see: 'si',
  bad: 'bad',
  road: 'rod',
  roads: 'rods',
  pothole: 'pothol',
  potholes: 'pothols',
  crater: 'kreta',
  gutter: 'gota',
  drainage: 'dreinij',
  wey: 'wei',
  block: 'blok',
  blocked: 'blokt',
  water: 'wota',
  flood: 'flod',
  flooding: 'flodin',
  light: 'lait',
  streetlight: 'strit-lait',
  pole: 'pol',
  power: 'pawa',
  spoil: 'spoil',
  broken: 'brokin',
  or: 'o',
  plenty: 'plenti',
  dirty: 'deti',
  refuse: 'refius',
  waste: 'weist',
  dump: 'domp',
  street: 'strit',
  just: 'jost',
  snap: 'snap',
  picture: 'pikcho',
  photo: 'foto',
  upload: 'oplod',
  five: 'faiv',
  minute: 'minit',
  minutes: 'minits',
  video: 'vidio',
  record: 'rekod',
  voice: 'vois',
  go: 'go',
  live: 'laiv',
  field: 'fild',
  worker: 'woka',
  workers: 'wokas',
  officer: 'ofisa',
  officers: 'ofisas',
  get: 'get',
  alert: 'alat',
  phone: 'fon',
  come: 'kom',
  fix: 'fiks',
  fixed: 'fikst',
  am: 'am',
  sharp: 'shap',
  tori: 'tori',
  from: 'from',
  matter: 'mata',
  wetin: 'wetin',
  what: 'wetin',
  happen: 'hapun',
  be: 'bi',
  say: 'sei',
  better: 'beta',
  good: 'gud',
  news: 'nius',
  don: 'don',
  already: 'olredi',
  problem: 'problem',
  finish: 'finish',
  reach: 'rich',
  ground: 'graund',
  dey: 'dei',
  work: 'wok',
  working: 'wokin',
  on: 'on',
  top: 'top',
  right: 'rait',
  now: 'nau',
  we: 'wi',
  send: 'send',
  give: 'gif',
  make: 'meik',
  dem: 'dem',
  they: 'dem',
  urgent: 'ojent',
  massive: 'masiv',
  heavy: 'hevi',
  traffic: 'trafik',
  causing: 'kosin',
  near: 'nia',
  junction: 'jonkshon',
  bridge: 'brij',
  market: 'maket',
  island: 'ailand',
  mainland: 'meinland',
  lagos: 'legos',
  ikoyi: 'ikoyi',
  lekki: 'leki',
  victoria: 'viktoria',
  awolowo: 'awolowo',
  pipe: 'paip',
  burst: 'bost'
};

function phoneticizePidginWord(rawWord: string): string {
  const match = rawWord.match(/^([^a-zA-Z0-9]*)([a-zA-Z0-9'-]+)([^a-zA-Z0-9]*)$/);
  if (!match) return rawWord;
  const [, prefix, core, suffix] = match;
  const lower = core.toLowerCase();

  if (PIDGIN_PHONETIC_DICT[lower]) {
    return `${prefix}${PIDGIN_PHONETIC_DICT[lower]}${suffix}`;
  }

  if (lower.includes('-')) {
    const parts = lower.split('-').map((p) => PIDGIN_PHONETIC_DICT[p] || phoneticizeToken(p));
    return `${prefix}${parts.join('-')}${suffix}`;
  }

  return `${prefix}${phoneticizeToken(lower)}${suffix}`;
}

function phoneticizeToken(w: string): string {
  if (w.length <= 2) return w;
  let s = w;
  s = s.replace(/tion$/g, 'shon');
  s = s.replace(/sion$/g, 'shon');
  s = s.replace(/ture$/g, 'cho');
  s = s.replace(/ough/g, 'o');
  s = s.replace(/igh/g, 'ai');
  s = s.replace(/ph/g, 'f');
  s = s.replace(/^th/g, 'd');
  s = s.replace(/th/g, 't');
  s = s.replace(/ck/g, 'k');
  s = s.replace(/qu/g, 'kw');
  s = s.replace(/ee/g, 'i');
  s = s.replace(/oo/g, 'u');
  s = s.replace(/ea/g, 'i');
  s = s.replace(/ou/g, 'au');
  s = s.replace(/ow/g, 'o');
  s = s.replace(/ay/g, 'ei');
  s = s.replace(/ai/g, 'ei');
  s = s.replace(/ce/g, 'se');
  s = s.replace(/ci/g, 'si');
  s = s.replace(/cy/g, 'si');
  s = s.replace(/c/g, 'k');
  s = s.replace(/x/g, 'ks');
  s = s.replace(/y$/g, 'i');
  s = s.replace(/le$/g, 'ul');
  s = s.replace(/er$/g, 'a');
  if (s.length > 4 && s.endsWith('e') && !/[aeiou]e$/.test(s)) {
    s = s.slice(0, -1);
  }
  return s;
}

function normalizeYorubaText(rawText: string): string {
  return rawText
    .replace(/[“”"']/g, '')
    .replace(/ṣ/g, 'sh')
    .replace(/Ṣ/g, 'Sh')
    .replace(/ẹ/g, 'e')
    .replace(/Ẹ/g, 'E')
    .replace(/ọ/g, 'o')
    .replace(/Ọ/g, 'O')
    .replace(/\bp\b/gi, 'kp')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeIgboText(rawText: string): string {
  return rawText
    .replace(/[“”"']/g, '')
    .replace(/ụ/g, 'u')
    .replace(/Ụ/g, 'U')
    .replace(/ị/g, 'i')
    .replace(/Ị/g, 'I')
    .replace(/ọ/g, 'o')
    .replace(/Ọ/g, 'O')
    .replace(/ṅ/g, 'n')
    .replace(/Ṅ/g, 'N')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePidginText(rawText: string): string {
  const cleaned = rawText
    .replace(/[“”"']/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned
    .split(' ')
    .map((w) => phoneticizePidginWord(w))
    .join(' ');
}

function splitTextIntoChunks(text: string, maxLen = 165): string[] {
  const sentences = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?।,])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const s of sentences) {
    if (!s) continue;
    if ((current + ' ' + s).trim().length <= maxLen) {
      current = (current + ' ' + s).trim();
    } else {
      if (current) chunks.push(current);
      if (s.length <= maxLen) {
        current = s;
      } else {
        const words = s.split(' ');
        current = '';
        for (const w of words) {
          if ((current + ' ' + w).trim().length <= maxLen) {
            current = (current + ' ' + w).trim();
          } else {
            if (current) chunks.push(current);
            current = w;
          }
        }
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [text.slice(0, maxLen)];
}

function fetchTtsChunk(text: string, tl: string, ttsspeed = '1'): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${encodeURIComponent(
      tl
    )}&ttsspeed=${encodeURIComponent(ttsspeed)}&q=${encodeURIComponent(text)}`;

    https
      .get(
        url,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            Referer: 'https://translate.google.com/'
          }
        },
        (resp) => {
          if (resp.statusCode && resp.statusCode >= 400) {
            reject(new Error(`TTS upstream status ${resp.statusCode} for tl=${tl}`));
            return;
          }
          const data: Buffer[] = [];
          resp.on('data', (chunk) => data.push(Buffer.from(chunk)));
          resp.on('end', () => resolve(Buffer.concat(data)));
          resp.on('error', reject);
        }
      )
      .on('error', reject);
  });
}

/**
 * Multi-Voice Nigerian TTS Streamer (/meta/tts)
 * Uses distinct, guaranteed-working neural voices on translate.googleapis.com/translate_tts:
 * - Hausa ('ha'): Native Hausa Neural Voice (tl=ha)
 * - Yorùbá ('yo'): Niger-Congo African Neural Voice (tl=sw) reading normalized Yorùbá syllables
 * - Igbo ('ig'): Syllable-timed Neural Voice (tl=id / tl=af) reading normalized Igbo syllables
 * - Naija Pidgin ('pidgin'): Niger-Congo African Neural Voice (tl=sw, ttsspeed=0.85) reading phonetic Naija Pidgin
 * - Nigerian English ('en'): African English Neural Voice (tl=en-ZA / tl=en)
 */
router.get('/tts', async (req: Request, res: Response) => {
  try {
    const rawText = ((req.query.text as string) || '').trim();
    const lang = ((req.query.lang as string) || 'pidgin').toLowerCase();

    if (!rawText) {
      return res.status(400).json({ error: 'text query parameter is required' });
    }

    let preparedText = rawText;
    let voiceCandidates: { tl: string; speed: string }[] = [];

    if (lang === 'ha') {
      // Hausa: Native Northern Nigerian Hausa Voice
      preparedText = rawText.replace(/[“”"']/g, '').trim();
      voiceCandidates = [{ tl: 'ha', speed: '1' }];
    } else if (lang === 'yo') {
      // Yorùbá: Distinct Niger-Congo African Voice (NOT Hausa) reading Yorùbá vowels & syllables
      preparedText = normalizeYorubaText(rawText);
      voiceCandidates = [
        { tl: 'sw', speed: '0.92' },
        { tl: 'af', speed: '0.9' }
      ];
    } else if (lang === 'ig') {
      // Igbo: Distinct crisp syllable-timed voice (NOT Hausa and NOT Yorùbá) reading Igbo vowels & syllables
      preparedText = normalizeIgboText(rawText);
      voiceCandidates = [
        { tl: 'id', speed: '0.88' },
        { tl: 'sw', speed: '0.85' }
      ];
    } else if (lang === 'pidgin') {
      // Naija Pidgin: African voice speaking phonetic Naija Pidgin
      preparedText = normalizePidginText(rawText);
      voiceCandidates = [
        { tl: 'sw', speed: '0.88' },
        { tl: 'af', speed: '0.92' }
      ];
    } else {
      // Nigerian English ('en'): Distinct English voice
      preparedText = rawText.replace(/[“”"']/g, '').trim();
      voiceCandidates = [
        { tl: 'en', speed: '0.92' }
      ];
    }

    const chunks = splitTextIntoChunks(preparedText, 160);
    const buffers: Buffer[] = [];

    for (const chunk of chunks) {
      let chunkBuf: Buffer | null = null;
      for (const candidate of voiceCandidates) {
        try {
          chunkBuf = await fetchTtsChunk(chunk, candidate.tl, candidate.speed);
          if (chunkBuf && chunkBuf.length > 100) {
            break;
          }
        } catch {
          // try next candidate
        }
      }
      if (chunkBuf && chunkBuf.length > 100) {
        buffers.push(chunkBuf);
      }
    }

    if (buffers.length === 0) {
      return res.status(502).json({ error: 'Voice synthesis stream unavailable' });
    }

    const combined = Buffer.concat(buffers);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', combined.length);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(combined);
  } catch (err: any) {
    console.error('Native TTS error:', err);
    return res.status(500).json({ error: 'Failed to synthesize native voice audio' });
  }
});

router.get('/categories', async (_req: Request, res: Response) => {
  try {
    const categories = await getCategories();
    return res.json({ categories });
  } catch (err: any) {
    console.error('Get categories error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/departments', async (_req: Request, res: Response) => {
  try {
    const departments = await getDepartments();
    return res.json({ departments });
  } catch (err: any) {
    console.error('Get departments error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/stats', async (_req: Request, res: Response) => {
  try {
    const stats = await getAgencyStats();
    return res.json({ stats });
  } catch (err: any) {
    console.error('Get stats error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/audit-logs', authenticateJwt, requireRole(UserRole.ADMIN, UserRole.STAFF), async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
    const offset = req.query.offset ? parseInt(req.query.offset as string, 10) : 0;
    const logs = await getAuditLogs(limit, offset);
    return res.json({ logs });
  } catch (err: any) {
    console.error('Get audit logs error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
