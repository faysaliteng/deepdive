//! How much is to be paid, as it stands on the screen: on the button itself, or behind a word such as "Total". Read by this computer, not by the AI, for the sign
//! before paying and for the setting "Ask me before paying". What is not clear is no amount: then the user is asked.
// needs: nothing
use crate::js::*;

pub const L: &str = "\\p{L}\\p{M}";
pub const SIGN: &str = "(?:US|CA|AU|NZ|HK|SG|C|A|R|NT)?\\$|[€£¥₹৳₽₺₴₩₪₫฿₱₦₨﷼]";
pub const CODE: &str = "(?:USD|EUR|GBP|CHF|INR|BDT|JPY|CNY|RMB|AUD|CAD|NZD|SGD|HKD|SEK|NOK|DKK|PLN|CZK|HUF|RON|TRY|RUB|UAH|BRL|MXN|ARS|CLP|COP|ZAR|AED|SAR|EGP|QAR|KWD|ILS|KRW|IDR|MYR|THB|PHP|VND|PKR|LKR|NPR|NGN|KES)";
pub const NAME: &str = "(?:Tk\\.?|Rs\\.?|kr\\.?|zł|Kč|Ft|lei|лв\\.?|руб\\.?|р\\.|грн\\.?|TL|euros?|dollars?|pounds?|rupees?|taka|тг|元|円|圆|圓|원|टका|रुपये|रुपए|रु\\.?|টাকা|د\\.إ|ر\\.س|ريال|درهم|جنيه|تومان|ریال)";
pub const MONEY: &str = "(?:(?:US|CA|AU|NZ|HK|SG|C|A|R|NT)?\\$|[€£¥₹৳₽₺₴₩₪₫฿₱₦₨﷼]|(?<![\\p{L}\\p{M}])(?:USD|EUR|GBP|CHF|INR|BDT|JPY|CNY|RMB|AUD|CAD|NZD|SGD|HKD|SEK|NOK|DKK|PLN|CZK|HUF|RON|TRY|RUB|UAH|BRL|MXN|ARS|CLP|COP|ZAR|AED|SAR|EGP|QAR|KWD|ILS|KRW|IDR|MYR|THB|PHP|VND|PKR|LKR|NPR|NGN|KES)(?![\\p{L}\\p{M}])|(?<![\\p{L}\\p{M}])(?:Tk\\.?|Rs\\.?|kr\\.?|zł|Kč|Ft|lei|лв\\.?|руб\\.?|р\\.|грн\\.?|TL|euros?|dollars?|pounds?|rupees?|taka|тг|元|円|圆|圓|원|टका|रुपये|रुपए|रु\\.?|টাকা|د\\.إ|ر\\.س|ريال|درهم|جنيه|تومان|ریال)(?![\\p{L}\\p{M}]))";
pub const NUMBER: &str = "\\d{1,3}(?:[ .,'’\\u00a0\\u202f]\\d{2,3})+(?:[.,]\\d{1,2})?(?!\\d)|\\d+(?:[.,]\\d{1,2})?(?!\\d)";
pub const COINS: &[(&str, &str)] = &[("€", "EUR"), ("£", "GBP"), ("₹", "INR"), ("৳", "BDT"), ("₽", "RUB"), ("₺", "TRY"), ("₴", "UAH"), ("₩", "KRW")]; // an object: js::pick(COINS, key)

regexes! {
    PRICE = r"((?:(?:US|CA|AU|NZ|HK|SG|C|A|R|NT)?\$|[€£¥₹৳₽₺₴₩₪₫฿₱₦₨﷼]|(?<![\p{L}\p{M}])(?:USD|EUR|GBP|CHF|INR|BDT|JPY|CNY|RMB|AUD|CAD|NZD|SGD|HKD|SEK|NOK|DKK|PLN|CZK|HUF|RON|TRY|RUB|UAH|BRL|MXN|ARS|CLP|COP|ZAR|AED|SAR|EGP|QAR|KWD|ILS|KRW|IDR|MYR|THB|PHP|VND|PKR|LKR|NPR|NGN|KES)(?![\p{L}\p{M}])|(?<![\p{L}\p{M}])(?:Tk\.?|Rs\.?|kr\.?|zł|Kč|Ft|lei|лв\.?|руб\.?|р\.|грн\.?|TL|euros?|dollars?|pounds?|rupees?|taka|тг|元|円|圆|圓|원|टका|रुपये|रुपए|रु\.?|টাকা|د\.إ|ر\.س|ريال|درهم|جنيه|تومان|ریال)(?![\p{L}\p{M}])))\s?(\d{1,3}(?:[ .,'’\u00a0\u202f]\d{2,3})+(?:[.,]\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?(?!\d))|(?<![\d.,])(\d{1,3}(?:[ .,'’\u00a0\u202f]\d{2,3})+(?:[.,]\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?(?!\d))(?:,-|\.-)?\s?((?:(?:US|CA|AU|NZ|HK|SG|C|A|R|NT)?\$|[€£¥₹৳₽₺₴₩₪₫฿₱₦₨﷼]|(?<![\p{L}\p{M}])(?:USD|EUR|GBP|CHF|INR|BDT|JPY|CNY|RMB|AUD|CAD|NZD|SGD|HKD|SEK|NOK|DKK|PLN|CZK|HUF|RON|TRY|RUB|UAH|BRL|MXN|ARS|CLP|COP|ZAR|AED|SAR|EGP|QAR|KWD|ILS|KRW|IDR|MYR|THB|PHP|VND|PKR|LKR|NPR|NGN|KES)(?![\p{L}\p{M}])|(?<![\p{L}\p{M}])(?:Tk\.?|Rs\.?|kr\.?|zł|Kč|Ft|lei|лв\.?|руб\.?|р\.|грн\.?|TL|euros?|dollars?|pounds?|rupees?|taka|тг|元|円|圆|圓|원|टका|रुपये|रुपए|रु\.?|টাকা|د\.إ|ر\.س|ريال|درهم|جنيه|تومان|ریال)(?![\p{L}\p{M}])))", "giu";
    DIGITS = r"[\p{Nd}]", "gu";
    PART = r"(?<![\p{L}\p{M}])(?:sub ?-?totals?|^items?|items? total|shipping|delivery|tax(?:es)?|vat|discount|savings?|saved?|you save|was|before|zwischensumme|warenwert|versand(?:kosten)?|lieferung|mwst\.?|steuern?|rabatt|ersparnis|gespart|sous-total|livraison|tva|remise|économi[es]\p{L}*|subtotale?|envío|iva|descuento|ahorr\p{L}*|spedizione|sconto|frete|desconto|subtotaal|verzend\p{L}*|btw|korting|suma częściowa|dostawa|rabat|промежуточный итог|доставка|скидка|ндс|проміжний підсумок|знижка|ara toplam|kargo|kdv|indirim|points?)(?![\p{L}\p{M}])|उप-?योग|उपयोग|शिपिंग|डिलीवरी|छूट|बचत|উপমোট|সাবটোটাল|ডেলিভারি|ছাড়|সাশ্রয়|小计|小計|运费|運費|优惠|折扣|税|送料|割引|배송|할인|소계|المجموع الفرعي|الشحن|التوصيل|خصم|ضريبة", "iu";
    DUE = r"(?<![\p{L}\p{M}])(?:grand total|order total|total due|amount due|due (?:today|now)|total to pay|(?:amount )?to pay|total (?:amount|price|cost)|you(?:[’']ll)? pay|pay(?:ment)? (?:amount|total)|gesamt(?:betrag|summe|preis)|zu zahlen(?:der betrag)?|zahlbetrag|rechnungsbetrag|endbetrag|summe inkl\.?.*|total ttc|montant total|(?:total |montant )?[àa] (?:payer|régler)|(?:importe |monto )?total a pagar|importe total|totale (?:ordine|da pagare|complessivo)|importo totale|(?:valor )?total a pagar|valor total|total(?:e)? do pedido|total del pedido|te betalen|totaalbedrag|do zapłaty|razem do zapłaty|łącznie|(?:итого |всего )?к оплате|сумма заказа|до сплати|сума замовлення|ödenecek(?: tutar)?|genel toplam|toplam tutar)(?![\p{L}\p{M}])|कुल (?:राशि|भुगतान|मूल्य)|देय राशि|সর্বমোট|মোট (?:পরিশোধ|মূল্য|টাকা)|应付|應付|实付|實付|订单总额|訂單總額|合计金额|お支払い(?:金額|合計)|ご請求(?:額|金額)|결제 ?금액|총 ?결제|المبلغ (?:الإجمالي|المستحق)|الإجمالي (?:الكلي|المستحق)", "iu";
    TOTAL = r"(?<![\p{L}\p{M}])(?:total|totals|gesamt|summe|totale|totaal|suma|razem|итого|всего|разом|усього|всього|toplam|tutar|sum|totalt|summa|yhteensä|celkem|összesen)(?![\p{L}\p{M}])|कुल|योग|মোট|总计|總計|合计|合計|总额|總額|합계|총액|الإجمالي|المجموع|جمع کل", "iu";
    WITHIN = r"(?:税込(?:み)?|含税|含稅|稅込|부가세 포함|(?:tax(?:es)?|vat|gst|shipping|delivery) included|(?:mwst\.?|steuern?) enthalten|(?:iva|envío|frete|spedizione) inclu[ist]\p{L}*|tva incluse|livraison incluse|btw inbegrepen|kdv dahil)", "giu";
    INCL = r"[(\s,]+(?:incl\p{L}*|inkl\p{L}*|einschl\p{L}*|y compris|with|mit|avec|con|com|met|z|включая|вкл\p{L}*|с учетом|в т\. ?ч)\.?(?=\s).*$", "iu";
}

// line 11: re!(r"[\u200e\u200f\u202a-\u202e\u2066-\u2069]", "g")
// line 11: re!(r"\u066b", "g")
// line 11: re!(r"\u066c", "g")
// line 11: re!(r"\p{Nd}", "u")
// line 13: re!(r"[\s'’\u00a0\u202f]", "g")
// line 13: re!(r"^(.*?)(?:[.,](\d{1,2}))?$", "")
// line 13: re!(r"[.,]", "g")
// line 13: re!(r"^\d+$", "")
// line 16: re!(r"\.$", "")
// line 16: re!(r"\s+", "g")
// line 37: re!(r"field|text area|button|link|window|web area", "")
// line 37: re!(r"\s+", "g")
// line 13: toNumber
// line 15: pricesIn
// line 35: amountOf

pub fn exports() -> Value {
    obj! {
        // "amountOf" => function,
        // "pricesIn" => function,
    }
}
