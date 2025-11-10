// script.js - COMPLETE WORKING VERSION
// Global TTS voice locked to "Google US English"
// Global sound: rate = 0.95, pitch = 1.26

// ===================== Data load =====================
let wordsDatabase = {}; // loaded from words.json

async function loadWords() {
  try {
    const response = await fetch('words.json');
    wordsDatabase = await response.json();
    console.log('Words loaded:', Object.keys(wordsDatabase).length);
  } catch (error) {
    console.error('Error loading words:', error);
  }
}
window.addEventListener('DOMContentLoaded', loadWords);

// ===================== Mood/Animation (for kaomoji movement only) =====================
const WORD_MOODS = {
  aberrant: 'confused',
  acerbic: 'angry',
  acrimony: 'angry',
  adamant: 'determined',
  aesthete: 'happy',
  manifest: 'energetic',
  purge: 'energetic',
};

const MOOD_ANIMATIONS = {
  angry: { animation: 'angry-shake', duration: '0.5s', intensity: 'ease-in-out' },
  happy: { animation: 'happy-bounce', duration: '1.5s', intensity: 'ease-in-out' },
  confused: { animation: 'confused-tilt', duration: '2s', intensity: 'ease-in-out' },
  energetic: { animation: 'energetic-party', duration: '1s', intensity: 'linear' },
  determined: { animation: 'determined-power', duration: '2s', intensity: 'ease-in-out' },
  default: { animation: 'happy-bounce', duration: '2s', intensity: 'ease-in-out' },
};

function getWordMood(word /* , kaomoji */) {
  const key = String(word || '').toLowerCase();
  return WORD_MOODS[key] || 'default';
}

// ===================== Search =====================
function searchWord() {
  const word = document.getElementById('searchBox').value.toLowerCase().trim();
  const wordData = wordsDatabase[word];

  if (wordData) {
    displayWord(word, wordData);
  } else {
    const availableWords = Object.keys(wordsDatabase).slice(0, 20);
    document.getElementById('wordDisplay').innerHTML = `
      <div class="not-found">
        <p>Word not found! 😢</p>
        <p>Try one of these:</p>
        <p style="font-size: 0.9em; margin-top: 10px; color: #666;">
          ${availableWords.join(', ')}
        </p>
      </div>`;
  }
}

// Allow Enter to trigger search
document.addEventListener('DOMContentLoaded', () => {
  const box = document.getElementById('searchBox');
  if (box) {
    box.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') searchWord();
    });
  }
});

// ===================== Safe string helpers =====================
const safeAttrSingle = (s) => String(s ?? '').replace(/'/g, "\\'");
const safeForDataAttr = (s) =>
  String(s ?? '')
    .replace(/\\/g, '\\\\')   // backslash
    .replace(/`/g, '\\`')     // backtick
    .replace(/"/g, '&quot;'); // double-quote for HTML attrs

// Remove emojis from text (for speaking examples cleanly)
function stripEmojis(text) {
  const emojiRegex = /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{1F900}-\u{1F9FF}\u{2600}-\u{27BF}\u{2700}-\u{27EF}\u{FE0F}\u{200D}]/gu;
  return String(text || '').replace(emojiRegex, '').replace(/\s{2,}/g, ' ').trim();
}

// ===================== Display (with all click-to-speak bindings) =====================
function displayWord(word, data) {
  // POS badges
  let wordTypeBadges = '';
  if (data.type) {
    if (Array.isArray(data.type)) {
      data.type.forEach((type) => {
        wordTypeBadges += `<span class="word-type-badge ${type}">${type}</span>`;
      });
    } else {
      wordTypeBadges = `<span class="word-type-badge ${data.type}">${data.type}</span>`;
    }
  }

  const safeWord = safeAttrSingle(word);

  // Header (word + IPA bubble — click = speak ONLY the word)
  let html = `
    <button class="bookmark-btn" onclick="toggleBookmark('${safeWord}')">
      ${isBookmarked(word) ? '⭐' : '☆'}
    </button>

    <div class="word-header">
      <h2 class="word-title">
        ${word}
        ${data.phonetic ? `
          <span class="phonetic-ipa"
                title="Click to hear"
                onclick="speakWord('${safeWord}')">
            ${data.phonetic}
          </span>
        ` : ''}
      </h2>
      ${wordTypeBadges}
    </div>

    <div class="meaning-section">
      <div class="section-header">💡 Meanings</div>
  `;

  // Meanings
  if (Array.isArray(data.meanings) && data.meanings.length) {
    data.meanings.forEach((m, i) => {
      html += `
        <div class="meaning-item">
          <span class="emoji-icon">${m.emoji || '📚'}</span>
          <span>${i + 1}. ${m.definition}</span>
          ${m.type ? `<span class="word-type-badge ${m.type}">${m.type}</span>` : ''}
        </div>`;
    });
  }
  html += `</div>`;

  // Kaomoji block — whole section clickable (click = speak ONLY the meaning)
  if (data.kaomoji) {
    const mood = getWordMood(word, data.kaomoji);
    const anim = MOOD_ANIMATIONS[mood] || MOOD_ANIMATIONS.default;
    html += `
      <div class="kaomoji-section"
           data-meaning="${safeForDataAttr(data.kaomoji_meaning || '')}">
        <div class="kaomoji-inner">
          <span class="dancing-kaomoji kaomoji-${mood}"
                style="animation:${anim.animation} ${anim.duration} ${anim.intensity} infinite">
            ${data.kaomoji}
          </span>
        </div>
        ${data.kaomoji_meaning ? `<div class="kaomoji-meaning">"${data.kaomoji_meaning}"</div>` : ''}
      </div>
    `;
  }

  // Synonyms (chips)
  if (Array.isArray(data.synonyms) && data.synonyms.length) {
    html += `<div class="section-header">🔄 Synonyms</div><div class="word-list">`;
    data.synonyms.forEach((s) => (html += `<span class="word-tag synonym-tag speak-chip" data-word="${safeForDataAttr(s)}">${s}</span>`));
    html += `</div>`;
  }

  // Opposites (chips)
  if (Array.isArray(data.opposites) && data.opposites.length) {
    html += `<div class="section-header">🔁 Opposites</div><div class="word-list">`;
    data.opposites.forEach((a) => (html += `<span class="word-tag antonym-tag speak-chip" data-word="${safeForDataAttr(a)}">${a}</span>`));
    html += `</div>`;
  }

  // Nuance
  if (data.nuance) {
    html += `
      <div class="nuance-section">
        <div class="section-header">🌈 Nuance/Feel</div>
        ${data.nuance}
      </div>`;
  }

  // Examples (each sentence clickable)
  if (Array.isArray(data.examples) && data.examples.length) {
    html += `<div class="example-section"><div class="section-header">📝 Example Sentences</div>`;
    data.examples.forEach((ex, idx) => {
      const sentence = String(ex.sentence || '');
      html += `
        <div class="example-sentence speak-example" 
             data-sentence="${safeForDataAttr(sentence)}"
             data-index="${idx}">
          ${sentence}
          ${ex.type ? `<span class="sentence-type ${ex.type}">${ex.type}</span>` : ''}
        </div>`;
    });
    html += `</div>`;
  }

  // Memory trick
  if (data.memory_trick) {
    html += `<div class="memory-trick">${data.memory_trick}</div>`;
  }

  // Inject
  const mount = document.getElementById('wordDisplay');
  mount.innerHTML = html;

  // Bind: kaomoji click = dance + speak ONLY the meaning
  const ksec = mount.querySelector('.kaomoji-section');
  if (ksec) {
    ksec.addEventListener('click', () => {
      if (typeof danceKaomoji === 'function') danceKaomoji(ksec);
      const meaning = (ksec.getAttribute('data-meaning') || '').trim();
      if (meaning) speakKaomojiMeaning(meaning);
    });
  }

  // Bind: synonyms/opposites chips click => speak the chip word
  mount.querySelectorAll('.speak-chip').forEach((chip) => {
    chip.style.cursor = 'pointer';
    chip.addEventListener('click', (e) => {
      e.stopPropagation();
      const w = (chip.getAttribute('data-word') || '').trim();
      if (w) speakWord(w);
    });
  });

  // Bind: example sentences click => speak the sentence (emoji stripped)
  mount.querySelectorAll('.speak-example').forEach((el) => {
    el.style.cursor = 'pointer';
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const raw = (el.getAttribute('data-sentence') || '').trim();
      const sent = stripEmojis(raw);
      if (sent) speakText(sent, TTS_DEFAULT);
    });
  });
}

// ===================== Bookmarking =====================
function isBookmarked(word) {
  const bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');
  return bookmarks.includes(word);
}

function toggleBookmark(word) {
  let bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');
  if (bookmarks.includes(word)) {
    bookmarks = bookmarks.filter((w) => w !== word);
  } else {
    bookmarks.push(word);
  }
  localStorage.setItem('bookmarks', JSON.stringify(bookmarks));
  if (wordsDatabase[word]) displayWord(word, wordsDatabase[word]); // refresh
}

// ===================== Kaomoji dance =====================
function danceKaomoji(element) {
  const kaomoji = element.querySelector('.dancing-kaomoji');
  if (!kaomoji) return;
  kaomoji.style.animation = 'none';
  setTimeout(() => {
    kaomoji.style.animation = '';
  }, 10);
}

// ===================== TTS (unified defaults + preferred voice) =====================

// Global TTS default (your vibe)
const TTS_DEFAULT = { rate: 0.95, pitch: 1.26, volume: 1.0 };

// Preferred voice list (first is your fave)
const PREFERRED_VOICE_NAMES = [
  'Google US English',
  'Google US English (en-US)',
  'Google 美国英语',
  'Microsoft Jenny Online (Natural)',
  'Samantha', 'Karen', 'Moira', 'Serena'
];

let _voices = [];
let _voicesReady = false;
let _voicePrefName = localStorage.getItem('ttsVoiceName') || PREFERRED_VOICE_NAMES[0];

function setVoicePreference(name) {
  if (!name) return;
  _voicePrefName = name;
  localStorage.setItem('ttsVoiceName', name);
}

function loadVoicesOnce() {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve([]);
    const tryLoad = () => {
      const v = speechSynthesis.getVoices();
      if (v && v.length) { _voices = v; _voicesReady = true; resolve(v); }
      else setTimeout(tryLoad, 120);
    };
    tryLoad();
  });
}

if ('speechSynthesis' in window) {
  speechSynthesis.onvoiceschanged = () => {
    _voices = speechSynthesis.getVoices();
    _voicesReady = true;
  };
  loadVoicesOnce().then(() => {
    // force default to your favorite on first load
    setVoicePreference('Google US English');
  });
}

function pickClearVoice() {
  if (!_voices || !_voices.length) return null;

  // 1) exact/contains match for saved preference
  let v = _voices.find(voice => voice.name === _voicePrefName)
       || _voices.find(voice => voice.name.includes(_voicePrefName));

  // 2) try through preferred list
  if (!v) {
    for (const name of PREFERRED_VOICE_NAMES) {
      v = _voices.find(voice => voice.name === name) ||
          _voices.find(voice => voice.name.includes(name));
      if (v) break;
    }
  }

  // 3) fallback to any English voice
  if (!v) {
    const en = _voices.filter(x => (x.lang || '').toLowerCase().startsWith('en'));
    v = en[0] || _voices[0] || null;
  }
  return v;
}

async function speakText(text, { rate = TTS_DEFAULT.rate, pitch = TTS_DEFAULT.pitch, volume = TTS_DEFAULT.volume } = {}) {
  if (!text) return;
  if (!('speechSynthesis' in window)) {
    alert('Speech not supported in this browser 😭');
    return;
  }

  await loadVoicesOnce();
  speechSynthesis.cancel();

  const u = new SpeechSynthesisUtterance(text);
  const v = pickClearVoice();
  if (v) {
    u.voice = v;
    u.lang = v.lang || 'en-US';
    // keep preference in case browser exposes a slightly different full name
    setVoicePreference(v.name);
  } else {
    u.lang = 'en-US';
  }
  u.rate = rate;
  u.pitch = pitch;
  u.volume = volume;

  speechSynthesis.speak(u);
}

// Public: speak ONLY the headword (IPA click)
function speakWord(word) {
  speakText(String(word || '').trim(), TTS_DEFAULT);
}

// Public: speak ONLY the kaomoji meaning (kaomoji block click)
function speakKaomojiMeaning(meaning) {
  speakText(String(meaning || '').trim(), TTS_DEFAULT);
}
