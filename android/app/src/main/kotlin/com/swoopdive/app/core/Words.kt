package com.swoopdive.app.core

/** The words on buttons that let something go out, cost money or delete, in the languages SwoopDive knows (from src/gate.js and src/sending.js). */
internal object Words {
    val SEND = listOf(
        "senden", "absenden", "veröffentlichen", "posten", "einreichen", "enviar", "publicar", "envoyer", "publier", "soumettre", "wyślij", "wysłać", "opublikuj",
        "إرسال", "أرسل", "ارسال", "نشر", "পাঠান", "পাঠাও", "প্রকাশ", "भेजें", "भेजो", "भेजना", "प्रकाशित", "发送", "发布", "提交", "發送", "invia", "inviare", "pubblica",
        "verzenden", "versturen", "plaatsen", "отправить", "опубликовать", "надіслати", "gönder", "yayınla", "送信", "投稿", "보내기", "전송", "게시",
    )
    val PAY = listOf(
        "bezahlen", "zahlen", "kaufen", "jetzt kaufen", "bestellen", "kostenpflichtig bestellen", "überweisen", "spenden", "pagar", "comprar", "realizar pedido",
        "suscribirse", "transferir", "donar", "payer", "acheter", "commander", "s'abonner", "virement", "faire un don", "zapłać", "zapłacić", "kup", "kupuję",
        "kup teraz", "zamów", "zamawiam", "subskrybuj", "przelew", "ادفع", "دفع", "اشتر", "اطلب", "اشتراك", "تحويل", "পেমেন্ট", "কিনুন", "भुगतान", "खरीदें", "支付", "付款",
        "购买", "購買", "下单", "订阅", "转账", "paga", "pagare", "acquista", "compra ora", "ordina", "abbonati", "trasferisci", "finalizar compra", "betalen", "kopen",
        "bestelling plaatsen", "оплатить", "купить", "заказать", "перевести деньги", "оформить заказ", "оплатити", "купити", "öde", "satın al", "sipariş ver", "支払う",
        "支払い", "購入", "注文する", "注文を確定", "결제", "구매", "주문하기", "송금", "zahlungspflichtig bestellen", "realizar el pago", "fazer pedido", "effettua ordine", "ऑर्डर करें",
        "ऑर्डर दें", "भुगतान करें", "अभी खरीदें", "পেমেন্ট করুন", "অর্ডার করুন", "提交订单", "提交訂單", "abonnieren", "abonneren", "assinar",
    )
    val DELETE = listOf(
        "löschen", "entfernen", "papierkorb", "leeren", "deinstallieren", "zurücksetzen", "kündigen", "eliminar", "borrar", "papelera", "vaciar", "desinstalar",
        "restablecer", "supprimer", "effacer", "corbeille", "vider", "désinstaller", "réinitialiser", "usuń", "usunąć", "kosz", "opróżnij", "odinstaluj", "حذف", "احذف",
        "إزالة", "مسح", "মুছুন", "মুছে ফেলুন", "সরান", "हटाएं", "हटाएँ", "मिटाएं", "डिलीट", "删除", "刪除", "移除", "清空", "卸载", "废纸篓", "重置", "elimina",
        "cancella definitivamente", "rimuovi", "svuota", "disinstalla", "excluir", "remover", "apagar", "esvaziar", "verwijderen", "wissen", "prullenbak legen",
        "удалить", "стереть", "очистить корзину", "видалити", "sil", "kaldır", "削除", "消去", "ゴミ箱を空にする", "アンインストール", "삭제", "제거", "휴지통 비우기",
    )

    private val PACKED = Regex("[\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7af]") // written without spaces between the words
    /** One of these as whole words; [english] is a pattern of its own. */
    fun any(english: String, local: List<String>): Regex {
        val (packed, spaced) = local.partition { PACKED.containsMatchIn(it) }
        val l = "\\p{L}\\p{M}\\p{N}"
        return Regex("(?<![$l])(?:$english|${spaced.joinToString("|") { Regex.escape(it) }})(?![$l])" + if (packed.isEmpty()) "" else "|" + packed.joinToString("|") { Regex.escape(it) }, RegexOption.IGNORE_CASE)
    }
}
