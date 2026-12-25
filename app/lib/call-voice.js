'use strict';
/**
 * SwoopDive in a call. It speaks through the speakers with the natural voice the user chose; the microphone of the calling program takes it up. It hears the
 * other side from the sound that the computer itself plays, not from the microphone, and writes it down on this computer. That works in calls in a browser, whose
 * echo cancelling only takes away what the page itself plays. Programs that use the system's own echo cancelling (FaceTime for one) take the voice away as well.
 */
const { langOf } = require('./words'); const { pieces } = require('./mouth');
const wait = (ms) => new Promise((r) => { const t = setTimeout(r, ms); if (t.unref) t.unref(); });
const HELLO = {
  en: 'Hello, this is the AI assistant of {name}. {name} is not here at the moment. How can I help?', de: 'Hallo, hier ist der KI-Assistent von {name}. {name} ist gerade nicht da. Wie kann ich helfen?', fr: 'Bonjour, ici l\'assistant IA de {name}. {name} n\'est pas là en ce moment. Comment puis-je aider ?', es: 'Hola, soy el asistente de IA de {name}. {name} no está en este momento. ¿En qué puedo ayudar?', it: 'Buongiorno, sono l\'assistente IA di {name}. {name} al momento non c\'è. Come posso aiutare?', pt: 'Olá, aqui é o assistente de IA de {name}. {name} não está no momento. Como posso ajudar?', nl: 'Hallo, u spreekt met de AI-assistent van {name}. {name} is er op dit moment niet. Hoe kan ik helpen?', pl: 'Dzień dobry, mówi asystent AI osoby {name}. {name} jest teraz niedostępny. W czym mogę pomóc?', ru: 'Здравствуйте, это ИИ-помощник {name}. {name} сейчас не может ответить. Чем я могу помочь?', uk: 'Вітаю, це ШІ-помічник {name}. {name} зараз не може відповісти. Чим я можу допомогти?', tr: 'Merhaba, ben {name} adına konuşan yapay zekâ asistanıyım. {name} şu anda burada değil. Nasıl yardımcı olabilirim?',
  ar: 'مرحبًا، أنا مساعد الذكاء الاصطناعي الخاص بـ {name}. {name} غير موجود الآن. كيف يمكنني المساعدة؟', hi: 'नमस्ते, मैं {name} का एआई सहायक बोल रहा हूँ। {name} अभी यहाँ नहीं हैं। मैं क्या मदद कर सकता हूँ?', bn: 'নমস্কার, আমি {name}-এর এআই সহকারী বলছি। {name} এখন নেই। আমি কীভাবে সাহায্য করতে পারি?', zh: '您好，我是{name}的人工智能助手。{name}现在不在。有什么可以帮您？', ja: 'もしもし、{name}のAIアシスタントです。{name}は今、電話に出られません。ご用件をどうぞ。', ko: '안녕하세요, {name} 님의 인공지능 비서입니다. {name} 님은 지금 자리에 없습니다. 무엇을 도와드릴까요?', sv: 'Hej, det här är AI-assistenten åt {name}. {name} är inte här just nu. Hur kan jag hjälpa till?', da: 'Hej, det er AI-assistenten for {name}. {name} er her ikke lige nu. Hvordan kan jeg hjælpe?', cs: 'Dobrý den, tady asistent s umělou inteligencí. Volali jste: {name}. Teď tu není. Jak mohu pomoci?', id: 'Halo, saya asisten AI {name}. {name} sedang tidak ada. Ada yang bisa saya bantu?', vi: 'Xin chào, tôi là trợ lý trí tuệ nhân tạo của {name}. {name} hiện không có ở đây. Tôi có thể giúp gì?',
};
/** Said when the AI has no answer: nobody is left without a word. */
const PASS = {
  en: 'I will pass that on to {name}. Goodbye.', de: 'Ich gebe das an {name} weiter. Auf Wiederhören.', fr: 'Je transmets cela à {name}. Au revoir.', es: 'Se lo haré saber a {name}. Adiós.', it: 'Lo riferirò a {name}. Arrivederci.', pt: 'Vou avisar {name}. Até logo.', nl: 'Ik geef het door aan {name}. Tot ziens.', pl: 'Przekażę to osobie {name}. Do widzenia.', ru: 'Я передам это {name}. До свидания.', uk: 'Я передам це {name}. До побачення.', tr: 'Bunu {name} için not ediyorum. Hoşça kalın.', ar: 'سأنقل ذلك إلى {name}. مع السلامة.', hi: 'मैं यह {name} तक पहुँचा दूँगा। नमस्ते।', bn: 'আমি এটা {name}-কে জানিয়ে দেব। নমস্কার।', zh: '我会转告{name}。再见。', ja: '{name}に伝えておきます。失礼いたします。', ko: '{name} 님께 전해 드리겠습니다. 안녕히 계세요.', sv: 'Jag för det vidare till {name}. Hej då.', da: 'Jeg giver det videre til {name}. Farvel.', cs: 'Vyřídím to. Na shledanou.', id: 'Akan saya sampaikan kepada {name}. Sampai jumpa.', vi: 'Tôi sẽ chuyển lời đến {name}. Xin chào tạm biệt.',
};
const hello = (lang, name) => (HELLO[lang] || HELLO.en).replace(/\{name\}/g, name || (lang === 'en' ? 'the owner of this phone' : ''));

/** Says things in a call or into the room, and knows when they are over. The next sentence is made while the one before is heard. */
function createSpeaker({ make, emit, sleep = wait }) {
  let turn = 0; const long = (s) => (s.samples.length / s.rate) * 1000;
  const play = async (s, mine) => { emit({ kind: 'sound', samples: s.samples, rate: s.rate, last: true, call: true }); await sleep(long(s)); return turn === mine; };
  return {
    /** Resolves when it is said: true, or false when it was cut off. */
    async say({ text, lang, sound = null }) {
      const mine = ++turn; if (sound) return play(sound, mine); const list = pieces(text); let next = make({ text: list[0] || '', lang }).catch(() => null);
      for (let i = 0; i < list.length; i++) { const s = await next; if (turn !== mine) return false; if (!s) { const rest = list.slice(i).join(' '); emit({ kind: 'speak', text: rest, lang, call: true }); await sleep(1200 + rest.length * 80); return turn === mine; } next = i + 1 < list.length ? make({ text: list[i + 1], lang }).catch(() => null) : null; if (!(await play(s, mine))) return false; }
      return true;
    },
    hush() { turn++; emit({ kind: 'hush' }); },
  };
}

/** Hears what this computer plays, while a call is open. `open(on)`: starts or ends the window that takes up the sound. */
function createEar({ spawn, config, open, platform = process.platform }) {
  let engine = null; let to = null; let deaf = false; let n = 0; let fails = null; const op = (name, ...args) => engine && engine.postMessage({ op: name, args }); const listen = () => op('begin', 'tap', ++n, 3600000);
  return {
    /** `onSpeech(true)`: the other side has begun to speak; false: what was said is written down, or it was nothing. */
    start({ lang, onText, onBroken, onSpeech = () => {} }) {
      this.stop(); const c = config(); if (!c) return false; to = onText; fails = onBroken || (() => {}); deaf = false; let more = 2;
      const begin = () => { const mine = spawn(); engine = mine; mine.on('message', (m) => { if (engine !== mine || !m) return; if (m.kind === 'broken') { fails(m.text); return; } if ((m.kind === 'speech' || m.kind === 'partial') && !deaf) onSpeech(true); if (m.kind === 'final') { listen(); if (!deaf) onSpeech(false); if (m.text && !deaf && to) to(m.text); } }); mine.on('exit', (code) => { if (engine !== mine) return; engine = null; onSpeech(false); if (more-- > 0) begin(); else fails(`the speech engine ended${code ? ` (${code})` : ''}`); }); // an engine that breaks off in a call is started again
        mine.postMessage({ op: 'load', model: c.model, precise: c.precise, vad: c.vad, platform, lang }); if (!deaf) listen(); }; begin(); open(true); return true;
    },
    hear(samples) { if (engine && !deaf && samples instanceof Float32Array && samples.length && samples.length <= 16000) engine.postMessage(samples); },
    /** Our own voice comes out of the same speakers. */
    deafen(on) { deaf = !!on; if (on) op('cancel'); else listen(); }, broken(why) { if (engine && fails) fails(why); }, on: () => !!engine,
    stop() { const e = engine; engine = null; to = null; open(false); if (e) e.kill(); },
  };
}

/**
 * A whole call: says who it is, listens, answers sentence by sentence, and ends with the call, a goodbye or the time.
 * @param {function} ask  ({ heard, last, config, person, bye }) → { say, waits, bye }: what the AI answers
 */
function createCallTalk({ speaker, ear, hands, ask, now = Date.now, sleep = wait, most = 10 * 60000, still = 20000 }) {
  let cut = false;
  return {
    stop() { cut = true; speaker.hush(); ear.stop(); },
    async run({ place, person, config }) {
      cut = false; const heard = []; const waits = []; let lang = person.lang || ''; let queue = []; let quiet = now(); let mute = ''; let speaks = 0; const theirs = () => speaks > 0 && now() - speaks < 60000; // since when the other side has been speaking; music does not hold it up for ever
      const t0 = now(); lang = lang || (config.how && langOf(config.how, 'en')) || 'en';
      const pass = () => (PASS[lang] || PASS.en).replace(/\{name\}/g, config.me || (lang === 'en' ? 'them' : ''));
      const say = async (text, l = lang) => { while (theirs() && !cut) await sleep(200); if (cut) return; speaks = 0; heard.push({ me: true, text }); ear.deafen(true); await speaker.say({ text, lang: l }); await sleep(350); ear.deafen(false); quiet = now(); };
      const ears = ear.start({ lang, onText: (t) => { queue.push(t); quiet = now(); }, onSpeech: (on) => { if (!on) speaks = 0; else if (!speaks) speaks = now(); quiet = now(); }, onBroken: (why) => { mute = why || 'the other side could not be heard'; } }); if (!ears) mute = 'the other side cannot be heard, because the speech model is not on this computer';
      try {
        await sleep(800); await say(hello(lang, config.me)); let end = false; let looked = now(); let greeted = 1;
        while (!cut && !end) {
          await sleep(250); if (now() - looked > 2000) { looked = now(); const s = await hands.state(place, [person]); if (s.ok && !s.state) { end = true; break; } }
          if (now() - t0 > most) { waits.push('was still speaking when the time for a call was over'); await say((await ask({ heard, last: '', config, person, bye: true })).say || '…'); break; }
          if (mute) { waits.push(`called, and ${mute}`); await say(pass()); break; } if (theirs()) continue;
          if (!queue.length) { const spoken = heard.some((h) => !h.me); if (now() - quiet > (spoken ? 2 * still : still)) { if (spoken || greeted > 1) break; greeted++; await say(hello(lang, config.me)); } continue; }
          if (now() - quiet < 600) continue; const last = queue.join(' '); queue = []; heard.push({ me: false, text: last }); const l = langOf(last, lang); if (l !== lang && last.split(' ').length > 3) lang = l;
          const r = await ask({ heard, last, config, person, bye: false }); if (cut) break; waits.push(...(r.waits || [])); if (r.say || r.lost) await say(r.say || pass()); end = !!r.bye && !queue.length;
        }
      } finally { ear.stop(); if (!cut) await hands.hangUp(place, [person]).catch(() => {}); }
      return { heard: heard.map(({ me, text }) => ({ me, text })), waits };
    },
  };
}
module.exports = { createSpeaker, createEar, createCallTalk, hello, HELLO, PASS };
