//! Which language a short text is in: for the voice that reads it and for the button that answers a question. By its letters first, then by the small words of the language.
//! A guess, made on this computer; nobody is asked. No dependencies.
// needs: nothing
use crate::js::*;

// TODO SCRIPT: an array with functions, expressions or nothing in it: by hand
// TODO COMMON: object with functions, expressions or nothing in it: by hand
// TODO LETTERS: an array with functions, expressions or nothing in it: by hand

regexes! {
    SHORTER = r"(?<!\p{L})(?:shorter|shorten|more concise|kürzer|kürze|kürzen|(?:plus|más|mais|più|mai|més) (?:court|cort|breve?|curt|concis)\p{L}*|raccourci\p{L}*|acort\p{L}*|acorci\p{L}*|abrevi\p{L}*|encurt\p{L}*|accorci\p{L}*|korter|inkorten|kortare|korta ner|kortere|forkort\p{L}*|lyhyemp\p{L}*|lyhenn\p{L}*|krótsz\p{L}*|skróć|kratší\p{L}*|zkrať|skráť|rövidebb\p{L}*|rövidíts\p{L}*|scurteaz\p{L}*|короче|покороче|сократи\p{L}*|коротш\p{L}*|скороти\p{L}*|по-крат\p{L}*|kraće|krać\p{L}*|συντομ\p{L}*|daha kısa|kısalt\p{L}*|lebih pendek|lebih singkat|persingkat|ngắn (?:hơn|lại|gọn)|rút ngắn)(?!\p{L})|छोटा कर|छोटी कर|और छोट|संक्षिप्त|ছোট কর|আরও ছোট|আরো ছোট|সংক্ষিপ্ত|সংক্ষেপ|குறுக்|சுருக்|مختصر|أقصر|اقصر|اختصر|کوتاه\u200c?تر|مختصر کر|קצר יותר|יותר קצר|תקצר|לקצר|短一点|短一點|短点|短些|更短|缩短|縮短|精简|精簡|簡短|简短|短く|もっと短|短め|짧게|더 짧|줄여|สั้นลง|สั้นกว่า|สั้นๆ", "iu";
}

// line 8: re!(r"\p{Script=Tamil}", "gu")
// line 8: re!(r"\p{Script=Telugu}", "gu")
// line 8: re!(r"\p{Script=Kannada}", "gu")
// line 8: re!(r"\p{Script=Malayalam}", "gu")
// line 8: re!(r"\p{Script=Gujarati}", "gu")
// line 8: re!(r"\p{Script=Gurmukhi}", "gu")
// line 8: re!(r"\p{Script=Hebrew}", "gu")
// line 9: re!(r"\p{Script=Bengali}", "gu")
// line 9: re!(r"\p{Script=Devanagari}", "gu")
// line 9: re!(r"\p{Script=Hangul}", "gu")
// line 9: re!(r"\p{Script=Greek}", "gu")
// line 9: re!(r"\p{Script=Thai}", "gu")
// line 10: re!(r"[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]", "gu")
// line 10: re!(r"[\p{Script=Hiragana}\p{Script=Katakana}]", "u")
// line 12: re!(r"\p{Script=Cyrillic}", "gu")
// line 12: re!(r"[їєґ]|(?<!\p{L})(?:його|чи|що|це|зараз|надіслати|відправити)(?!\p{L})", "iu")
// line 12: re!(r"і", "i")
// line 12: re!(r"[ыэъў]", "i")
// line 13: re!(r"\p{Script=Arabic}", "gu")
// line 13: re!(r"[ٹڈڑںےہھ]", "")
// line 13: re!(r"[پچژگکی]|(?<!\p{L})(?:بخرم|بفرستم|است|آن)(?!\p{L})", "u")
// line 24: re!(r"[łąęśżźć]", "i")
// line 24: re!(r"[řěů]", "i")
// line 24: re!(r"[őű]", "i")
// line 24: re!(r"[șțţ]", "i")
// line 24: re!(r"[ığş]", "")
// line 24: re!(r"[¿¡ñ]", "i")
// line 24: re!(r"[ãõ]", "i")
// line 24: re!(r"ß", "")
// line 24: re!(r"[øæ]", "i")
// line 24: re!(r"å", "i")
// line 24: re!(r"[ạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹơưđ]", "i")
// line 28: re!(r"\p{L}+", "gu")
// line 26: langOf

pub fn exports() -> Value {
    obj! {
        // "langOf" => function,
        // "wantsShorter" => function,
    }
}
