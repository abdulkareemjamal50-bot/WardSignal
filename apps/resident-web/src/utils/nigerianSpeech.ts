export type NigerianLanguageCode = 'pidgin' | 'yo' | 'ha' | 'ig' | 'en';

export interface LanguageOption {
  code: NigerianLanguageCode;
  label: string;
  nativeLabel: string;
  voiceLang: string;
}

export const NIGERIAN_LANGUAGES: LanguageOption[] = [
  { code: 'pidgin', label: 'Naija Pidgin', nativeLabel: 'Naija Pidgin (Original)', voiceLang: 'en-NG' },
  { code: 'yo', label: 'Yorùbá', nativeLabel: 'Èdè Yorùbá', voiceLang: 'yo-NG' },
  { code: 'ha', label: 'Hausa', nativeLabel: 'Harshen Hausa', voiceLang: 'ha-NG' },
  { code: 'ig', label: 'Igbo', nativeLabel: 'Asụsụ Igbo', voiceLang: 'ig-NG' },
  { code: 'en', label: 'English (NG)', nativeLabel: 'Nigerian English', voiceLang: 'en-NG' }
];

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

let activeAudioElement: HTMLAudioElement | null = null;

function detectCategoryKey(categoryName?: string, categoryId?: string, title?: string): string {
  const combined = `${categoryName || ''} ${categoryId || ''} ${title || ''}`.toLowerCase();
  if (combined.includes('road') || combined.includes('pothole') || combined.includes('crater')) return 'road';
  if (combined.includes('drain') || combined.includes('gutter') || combined.includes('flood')) return 'drainage';
  if (combined.includes('light') || combined.includes('power') || combined.includes('pole') || combined.includes('electric')) return 'lighting';
  if (combined.includes('waste') || combined.includes('refuse') || combined.includes('dirt') || combined.includes('trash')) return 'waste';
  if (combined.includes('water') || combined.includes('pipe') || combined.includes('borehole')) return 'water';
  return 'general';
}

export function buildReportSpeechText(report: any, lang: NigerianLanguageCode): string {
  const area = report.publicArea || report.location?.publicArea || 'Lagos community';
  const catKey = detectCategoryKey(report.categoryName, report.categoryId, report.title);
  const status = report.status || 'SUBMITTED';

  const isFixed = status === 'RESOLVED' || status === 'CLOSED';
  const isWorking = status === 'IN_PROGRESS' || status === 'ASSIGNED';

  if (lang === 'pidgin') {
    const catPhrase =
      catKey === 'road'
        ? 'bad road and big pothole matter'
        : catKey === 'drainage'
        ? 'gutter wey block and water flood matter'
        : catKey === 'lighting'
        ? 'streetlight and light pole wey spoil'
        : catKey === 'waste'
        ? 'plenty dirty and refuse wey dem dump for road'
        : catKey === 'water'
        ? 'water pipe wey burst for street'
        : 'urgent community matter';

    const statusPhrase = isFixed
      ? 'Better news be say workers don already fix dis problem finish!'
      : isWorking
      ? 'Field workers don already reach ground dey work on top dis matter right now.'
      : 'We don send alert give field workers make dem come fix am sharp-sharp.';

    return `Tori from ${area}. Dis na ${catPhrase}. Wetin happen be say: ${report.title}. ${statusPhrase}`;
  }

  if (lang === 'yo') {
    const catPhrase =
      catKey === 'road'
        ? 'ìṣòro ọ̀nà tí ó bàjẹ́ àti kòtò ojú pópó'
        : catKey === 'drainage'
        ? 'ìṣòro ìkún omi àti gọ́tà tí ó dí'
        : catKey === 'lighting'
        ? 'ìṣòro iná ojú pópó tí kò ṣiṣẹ́'
        : catKey === 'waste'
        ? 'ìṣòro ìdọ̀tí tí ó kóra jọ sí àdúgbò'
        : catKey === 'water'
        ? 'ìṣòro páìpù omi tí ó ya'
        : 'ìṣòro àdúgbò tí ó nílò àtúnṣe';

    const statusPhrase = isFixed
      ? 'Ìròyìn ayọ̀: Àwọn òṣìṣẹ́ ti tún ìṣòro yìí ṣe tán pátápátá.'
      : isWorking
      ? 'Àwọn òṣìṣẹ́ ti dé ibẹ̀, iṣẹ́ àtúnṣe sì ti bẹ̀rẹ̀ lọ́wọ́lọ́wọ́.'
      : 'A ti fi ìfitónilétí ránṣẹ́ sí àwọn òṣìṣẹ́ kí wọ́n lè wá tún un ṣe kíákíá.';

    return `Ẹ káàbọ̀. Ìròyìn láti àdúgbò ${area}. Èyí jẹ́ ${catPhrase}. ${statusPhrase}`;
  }

  if (lang === 'ha') {
    const catPhrase =
      catKey === 'road'
        ? 'matsalar lalacewar hanya da ramuka a titi'
        : catKey === 'drainage'
        ? 'matsalar toshewar magudanan ruwa da ambaliya'
        : catKey === 'lighting'
        ? 'matsalar fitilun kan titi da wutar lantarki'
        : catKey === 'waste'
        ? 'matsalar tarin shara a unguwa'
        : catKey === 'water'
        ? 'matsalar fashewar bututun ruwa'
        : 'matsalar ci gaban unguwa';

    const statusPhrase = isFixed
      ? 'Albishirinku: Ma’aikata sun riga sun gyara wannan matsalar gaba ɗaya.'
      : isWorking
      ? 'Ma’aikata sun isa wurin kuma ana kan aikin gyara a halin yanzu.'
      : 'An sanar da ma’aikatan yankin domin su zo su gyara cikin gaggawa.';

    return `Sannu! Rahoto daga unguwar ${area}. Wannan rahoto ne kan ${catPhrase}. ${statusPhrase}`;
  }

  if (lang === 'ig') {
    const catPhrase =
      catKey === 'road'
        ? 'nsogbu ụzọ mebiri emebi na olulu dị n’ụzọ'
        : catKey === 'drainage'
        ? 'nsogbu mmiri ozuzo na ọwa mmiri kpọchiri akpọchi'
        : catKey === 'lighting'
        ? 'nsogbu ọkụ okporo ụzọ mebiri emebi'
        : catKey === 'waste'
        ? 'nsogbu ikpo ahịhịa dị n’ogbe'
        : catKey === 'water'
        ? 'nsogbu ọkpọkọ mmiri gbawara agbawa'
        : 'nsogbu dị n’ogbe anyị';

    const statusPhrase = isFixed
      ? 'Ozi ọma: Ndị ọrụ edoziola nsogbu a nke ọma.'
      : isWorking
      ? 'Ndị ọrụ erutela ebe ahụ ma malite ọrụ nrụzi ugbu a.'
      : 'Anyị ezipụla ozi nye ndị ọrụ ka ha bịa dozie ya ngwa ngwa.';

    return `Nnọọ! Ozi sitere na ${area}. Nke a bụ maka ${catPhrase}. ${statusPhrase}`;
  }

  const statusPhrase = isFixed
    ? 'Good news: Field workers have already fixed this problem.'
    : isWorking
    ? 'Field officers are on ground right now working on this issue.'
    : 'This report has been sent to field officers for urgent repair.';

  return `Welcome. Community report from ${area}. ${report.title}. ${statusPhrase}`;
}

export function getPlatformGuideText(lang: NigerianLanguageCode): string {
  switch (lang) {
    case 'pidgin':
      return 'How far my people! Welcome to WardSignal Nigeria. Dis app na for everybody for our community. If you see bad road, gutter wey block, light pole wey spoil, or plenty dirty for your street, just snap picture, upload five minute video, record your voice, or Go Live. Field workers go get alert for their phone come fix am sharp-sharp!';
    case 'yo':
      return 'Ẹ káàbọ̀ sí WardSignal Nàìjíríà! Ètò yìí wà fún gbogbo olùgbé àdúgbò wa. Bí ẹ bá rí ọ̀nà tí ó bàjẹ́, gọ́tà tí ó dí, iná ojú pópó tí kò ṣiṣẹ́, tàbí ìdọ̀tí, ẹ ya àwòrán, ẹ fi fídíò ìṣẹ́jú márùn-ún ránṣẹ́, ẹ gba ohùn yín sílẹ̀, tàbí kí ẹ jáde ní Live. Àwọn òṣìṣẹ́ yóò rí ìfitónilétí lórí fóònù wọn láti wá tún un ṣe!';
    case 'ha':
      return 'Barka da zuwa WardSignal Najeriya! Wannan manhaja ta kowa ce a unguwa. Idan kun ga lalacewar hanya, toshewar magudanan ruwa, fitilar titi da ta lalace, ko tarin shara, ku ɗauki hoto, bidiyo na minti biyar, muryarku, ko ku fito kai tsaye a Live. Ma’aikata za su sami sanarwa a wayarsu don zuwa su gyara!';
    case 'ig':
      return 'Nnọọ na WardSignal Nigeria! Ngwa a bụ maka onye ọ bụla n’ogbe anyị. Ọ bụrụ na ị hụ ụzọ mebiri emebi, ọwa mmiri kpọchiri akpọchi, ọkụ okporo ụzọ, ma ọ bụ ikpo ahịhịa, sere foto, tinye vidiyo nkeji ise, dekọọ olu gị, ma ọ bụ pụta na Live. Ndị ọrụ ga-anata ozi na ekwentị ha wee bịa dozie ya!';
    default:
      return 'Welcome to WardSignal Nigeria. If you see a bad road, blocked gutter, broken streetlight, or dirty refuse in your community, snap a photo, upload a five minute video, record your voice, or stream Live. Field officers get notified on their phone immediately to come and fix it.';
  }
}

export function stopNigerianSpeech() {
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.currentTime = 0;
    } catch {}
    activeAudioElement = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakNigerianText(
  text: string,
  lang: NigerianLanguageCode,
  onEnd?: () => void
) {
  stopNigerianSpeech();
  if (typeof window === 'undefined') {
    onEnd?.();
    return;
  }

  const ttsUrl = `${API_BASE_URL}/meta/tts?lang=${encodeURIComponent(lang)}&text=${encodeURIComponent(text)}&_t=${Date.now()}`;
  const audio = new Audio(ttsUrl);
  activeAudioElement = audio;

  // Give each Nigerian language its own distinct vocal pitch & timbre profile
  // while keeping Hausa ('ha') at 1.0 untouched
  const applyVoiceProfile = () => {
    try {
      if (lang === 'ha') {
        (audio as any).preservesPitch = true;
        audio.playbackRate = 1.0;
      } else if (lang === 'yo') {
        // Warm Southwest Yorùbá vocal timbre
        (audio as any).preservesPitch = false;
        (audio as any).mozPreservesPitch = false;
        (audio as any).webkitPreservesPitch = false;
        audio.playbackRate = 0.96;
      } else if (lang === 'ig') {
        // Clear Southeast Igbo vocal timbre
        (audio as any).preservesPitch = false;
        (audio as any).mozPreservesPitch = false;
        (audio as any).webkitPreservesPitch = false;
        audio.playbackRate = 1.03;
      } else if (lang === 'pidgin') {
        // Deep Lagos Naija Pidgin baritone timbre
        (audio as any).preservesPitch = false;
        (audio as any).mozPreservesPitch = false;
        (audio as any).webkitPreservesPitch = false;
        audio.playbackRate = 0.91;
      } else {
        // Natural Nigerian English cadence
        (audio as any).preservesPitch = true;
        audio.playbackRate = 0.98;
      }
    } catch {}
  };

  audio.onloadedmetadata = applyVoiceProfile;
  audio.onplay = applyVoiceProfile;

  audio.onended = () => {
    if (activeAudioElement === audio) activeAudioElement = null;
    onEnd?.();
  };

  audio.onerror = () => {
    if (activeAudioElement === audio) activeAudioElement = null;
    onEnd?.();
  };

  audio.play().catch(() => {
    if (activeAudioElement === audio) activeAudioElement = null;
    onEnd?.();
  });
}
