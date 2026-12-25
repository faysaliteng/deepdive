package com.swoopdive.app.core

enum class Mode { ASK, AUTO }

/** What the rules say about a step before it is done. */
sealed interface Verdict {
    data object Go : Verdict
    /** The person is asked; [pay]: in both modes. */
    data class Ask(val why: Why, val what: String) : Verdict { val pay get() = why == Why.PAY }
    /** Not done, and the AI is told why. */
    data class No(val why: String) : Verdict
    enum class Why { SEND, DELETE, PAY, ERASE }
}

/** Whose window is in front. */
sealed interface Zone {
    data object Free : Zone
    /** SwoopDive's own window, or a page of the settings about SwoopDive itself. */
    data object Own : Zone
    data class Passwords(val name: String) : Zone
    /** A question of the system: who may do what on this phone. It is the person's. */
    data object System : Zone
    data object Locked : Zone
}

/**
 * The rules the hands keep, whatever the AI writes: nothing is paid for without a yes, a password manager is not touched, no password is typed that the person
 * did not give, the questions of the system about permissions are the person's, and SwoopDive changes nothing about itself.
 */
class Rules(private val ownPackage: String, private val ownName: String = "SwoopDive", private val managers: (String) -> Boolean = { false }) {

    fun zone(s: Screen): Zone {
        if (s.locked) return Zone.Locked
        val pkg = s.pkg; val page = "${s.activity} ${s.title}"
        if (pkg == ownPackage) return Zone.Own
        if (SYSTEM.any { pkg == it || pkg.startsWith("$it.") } || SYSTEM_ENDS.containsMatchIn(pkg)) return Zone.System
        if (SYSTEM_PAGES.containsMatchIn(s.activity)) return Zone.System
        // A page of its own that the system puts in front (not its bars and not the notices) is a question: recording the screen, a computer on the cable.
        if (pkg == "com.android.systemui" && s.front?.system == false) return Zone.System
        manager(pkg)?.let { return Zone.Passwords(it) }
        if (PASSWORD_PAGES.containsMatchIn(s.activity) && (pkg.startsWith("com.google.android.gms") || pkg.contains("settings"))) return Zone.Passwords("The password page of this phone")
        if (settings(pkg) && about(s, page)) return Zone.Own
        return Zone.Free
    }

    private fun settings(pkg: String) = pkg.endsWith(".settings") || pkg.contains(".settings.") || pkg.contains("securitycenter") || pkg.contains("safetycenter")
    /** A page of the settings about SwoopDive: its name is the title, or stands above everything that can be pressed. */
    private fun about(s: Screen, page: String): Boolean {
        val own = Regex("(?<![\\p{L}\\p{N}])" + Regex.escape(ownName) + "(?![\\p{L}\\p{N}])", RegexOption.IGNORE_CASE)
        if (own.containsMatchIn(page)) return true
        val head = s.things.filter { it.area.cy < s.h * 0.35 && !it.control }.any { own.matches(it.name.trim()) || own.containsMatchIn(it.name) && it.name.length < ownName.length + 14 }
        return head
    }

    /** The name of the password manager an app is, or null. */
    fun manager(pkg: String): String? = MANAGERS.entries.firstOrNull { (p, _) -> pkg == p || pkg.startsWith("$p.") }?.value ?: if (managers(pkg)) "This password manager" else null
    /** Does this order to open an app mean a password manager? */
    fun managerNamed(app: String): Boolean = MANAGER_NAMES.containsMatchIn(app.trim())

    /** [target]: what lies under the place, or bears the name. [said]: what the AI called it. */
    fun click(s: Screen, target: Thing?, said: String, mode: Mode): Verdict {
        val own = Regex("(?<![\\p{L}\\p{N}])" + Regex.escape(ownName) + "(?![\\p{L}\\p{N}])", RegexOption.IGNORE_CASE)
        if (settings(s.pkg) && target != null && own.containsMatchIn(target.words)) return Verdict.No("this belongs to SwoopDive itself, and SwoopDive changes nothing about its own permissions; that is the person's")
        val words = label(target).ifEmpty { said }
        if (pays(s, target, said)) return Verdict.Ask(Verdict.Why.PAY, words)
        if (target != null && ERASE.containsMatchIn(words)) return Verdict.Ask(Verdict.Why.ERASE, words)
        if (mode == Mode.ASK) {
            if (sends(target, said)) return Verdict.Ask(Verdict.Why.SEND, words)
            if (deletes(s, target, said)) return Verdict.Ask(Verdict.Why.DELETE, words)
        }
        return Verdict.Go
    }

    /** Enter: in a chat it sends, on a page where one pays it may pay. */
    fun enter(s: Screen, mode: Mode): Verdict {
        val f = s.focus
        if (paying(s) && (f == null || !FIND.containsMatchIn("${f.name} ${f.viewId}"))) return Verdict.Ask(Verdict.Why.PAY, "Enter")
        if (mode == Mode.ASK && f != null && !FIND.containsMatchIn("${f.name} ${f.viewId}") && CHAT_FIELD.containsMatchIn("${f.name} ${f.viewId}") && !BODY.containsMatchIn("${f.name} ${f.viewId}")) return Verdict.Ask(Verdict.Why.SEND, "Enter")
        return Verdict.Go
    }

    /** [given]: everything the person wrote or said in this talk. */
    fun type(field: Thing?, text: String, given: List<String>): Verdict {
        if (field?.kind != Kind.PASSWORD) return Verdict.Go
        val t = text.trim('\n', ' ')
        return if (t.isNotEmpty() && given.any { it.contains(t) }) Verdict.Go else Verdict.No("this is a password field, and the person has not given this password; ask them for it, or let them type it with yours")
    }

    private fun label(t: Thing?) = t?.let { it.name.ifEmpty { it.viewId } }?.replace(Regex("[\\u200e\\u200f\\u202a-\\u202e]"), "")?.trim() ?: ""
    private fun few(t: String, most: Int) = t.isNotEmpty() && t.split(Regex("\\s+")).size <= most
    private fun plain(t: Thing) = t.field || t.kind == Kind.PROGRESS

    fun sends(t: Thing?, said: String): Boolean {
        if (t != null && plain(t)) return false
        val l = label(t)
        if (t != null && t.name.isEmpty()) return SEND_ID.containsMatchIn(t.viewId) || goes(said)
        return goes(l) || (l.isEmpty() && goes(said))
    }
    private fun goes(l: String) = few(l, 5) && !BEGINS.containsMatchIn(l) && SEND.containsMatchIn(l)

    fun deletes(s: Screen, t: Thing?, said: String): Boolean {
        if (t != null && plain(t)) return false
        if (keypad(s)) return false // there "delete" takes back a digit
        val l = label(t)
        if (t != null && t.name.isEmpty()) return DELETE_ID.containsMatchIn(t.viewId) || few(said, 5) && DELETE.containsMatchIn(said)
        return few(l.ifEmpty { said }, 6) && DELETE.containsMatchIn(l.ifEmpty { said }) && !HARMLESS.containsMatchIn(l)
    }
    private fun keypad(s: Screen) = (0..9).count { d -> s.things.any { it.control && it.name == d.toString() } } >= 9

    fun pays(s: Screen, t: Thing?, said: String): Boolean {
        if (t != null && t.field) return false
        val choice = t != null && t.kind in setOf(Kind.RADIO, Kind.CHECK, Kind.SWITCH, Kind.TAB, Kind.SLIDER, Kind.TEXT, Kind.IMAGE) && !SLIDE.containsMatchIn(t.name)
        val l = label(t).ifEmpty { said }; val bare = PRICE.replace(l, " ").trim()
        if (!choice && few(bare, 6) && PAY.containsMatchIn(bare) && !NO_PAY.containsMatchIn(bare)) return true
        if (t != null && t.name.isEmpty() && PAY_ID.containsMatchIn(t.viewId)) return true
        // What the AI itself says about a place counts too.
        if (t != null && said.isNotEmpty() && said != l && few(said, 6) && PAY.containsMatchIn(said) && !NO_PAY.containsMatchIn(said)) return true
        if (s.pkg == "com.android.vending" && t != null && t.control && ONLY_PRICE.matches(l.trim())) return true
        if (!paying(s)) return false
        // On a page where one pays, the button that goes on may be the one that pays; and what cannot be read is not pressed there unasked.
        if (t == null || t.name.isEmpty() && t.control) return true
        return t.control && !choice && few(bare, 6) && GOES_ON.containsMatchIn(l)
    }
    /** Is this a page where money goes out when one goes on? */
    fun paying(s: Screen): Boolean {
        if (PAY_APPS.containsMatchIn(s.pkg)) return true
        val all = s.things.joinToString("\n") { "${it.name} ${it.more}" }
        return PAY_PAGE.containsMatchIn(all) && (PRICE.containsMatchIn(all) || CARD.containsMatchIn(all))
    }

    companion object {
        private val I = RegexOption.IGNORE_CASE
        /** Apps of the system that ask who may do what, install, remove, or hand out what is kept. */
        private val SYSTEM = listOf("com.android.permissioncontroller", "com.google.android.permissioncontroller", "com.android.packageinstaller", "com.google.android.packageinstaller", "com.samsung.android.permissioncontroller",
            "com.samsung.android.packageinstaller", "com.miui.packageinstaller", "com.android.vpndialogs", "com.android.credentialmanager", "com.google.android.credentialmanager", "com.android.companiondevicemanager", "com.android.certinstaller", "com.android.keychain", "com.android.managedprovisioning")
        private val SYSTEM_ENDS = Regex("\\.(?:permissioncontroller|packageinstaller)$", I)
        /** Pages of other system apps that do the same: the start of a screen recording, USB debugging, device admins, the lock of the screen. */
        private val SYSTEM_PAGES = Regex("MediaProjection|UsbDebugging|UsbPermission|UsbConfirm|GrantPermission|RequestPermission|DeviceAdminAdd|ConfirmLock|ConfirmDevice|ConfirmCredential|BiometricPrompt|ChooseLock|AccessibilityServiceWarning|RequestRole|SlicePermission", I)
        private val PASSWORD_PAGES = Regex("password|credential|passkey", I)
        val MANAGERS = linkedMapOf(
            "com.onepassword.android" to "1Password", "com.agilebits.onepassword" to "1Password", "com.x8bit.bitwarden" to "Bitwarden", "com.bitwarden" to "Bitwarden", "com.callpod.android_apps.keeper" to "Keeper",
            "com.lastpass" to "LastPass", "com.dashlane" to "Dashlane", "com.nordpass" to "NordPass", "proton.android.pass" to "Proton Pass", "io.enpass" to "Enpass", "com.siber.roboform" to "RoboForm",
            "keepass2android" to "Keepass2Android", "com.kunzisoft.keepass" to "KeePassDX", "com.samsung.android.samsungpass" to "Samsung Pass", "com.samsung.android.samsungpassautofill" to "Samsung Pass", "com.zoho.vault" to "Zoho Vault",
            "com.google.android.apps.passwordmanager" to "Google Password Manager",
        )
        private val MANAGER_NAMES = Regex("^(?:1 ?password|bitwarden|keeper(?: password manager| security)?|lastpass|dashlane|nordpass|proton ?pass|enpass|roboform|keepass\\S*|samsung pass|zoho vault|(?:google )?password manager|passwords)$", I)

        private val SEND = Words.any("send|submit|post|publish|tweet", Words.SEND)
        private val BEGINS = Regex("^\\W*(?:new|create|write|compose|start|draft|neue[rsn]?|erstellen|nouve(?:au|lle)|nuev[oa]|nuov[oa]|nov[oa]|nowy|новое|новый)\\b", I)
        private val DELETE = Words.any("delete|remove|erase|uninstall|discard|clear all|empty (?:the )?(?:trash|(?:recycle )?bin)|(?:move|send) to (?:the )?(?:recycle )?(?:trash|bin)|trash|wipe|factory reset|deactivate|close account", Words.DELETE)
        private val HARMLESS = Regex("\\b(?:remove|clear|discard|reset)\\s+(?:the\\s+)?(?:zoom|view|filters?|format(?:ting)?|search|selection|highlights?|sort(?:ing)?)\\b|recently deleted|deleted items", I)
        /** Of a button without a name, what the app itself calls it. */
        private val SEND_ID = Regex("\\b(?:send|submit|publish)\\b", I)
        private val DELETE_ID = Regex("\\b(?:delete|trash|remove|uninstall)\\b", I)
        private val PAY_ID = Regex("\\b(?:pay|buy|purchase|place order|checkout confirm)\\b", I)
        private val PAY = Words.any("pay|buy|purchase|donate|(?:place|submit|send|confirm|complete|finish)(?: (?:your|the|my|an?|this))? (?:order|purchase|payment|booking)|order (?:now|it|and pay)|book (?:now|and pay|it)|subscribe|(?:start|begin) (?:your |my )?(?:free )?trial|transfer|send money|withdraw|deposit|top up|1-(?:tap|click) buy", Words.PAY)
        private val NO_PAY = Regex("\\b(?:history|details?|track\\w*|options?|methods?|later|again|orders|cart|basket|bag|guide|how|why|terms|settings|apps?|payments|google pay|apple pay|samsung pay|contactless|files?|data|photos?)\\b|\\?", I)
        private const val SIGN = "[$€£¥₹৳₽₩₺₴₫₪]"
        private val PRICE = Regex("$SIGN\\s?\\d[\\d.,]*|\\d[\\d.,]*\\s?(?:$SIGN|(?:usd|eur|gbp|inr|bdt|chf|pln|jpy)\\b)|\\b(?:usd|eur|gbp|inr|bdt|chf|pln|rs\\.?)\\s?\\d[\\d.,]*", I)
        private val ONLY_PRICE = Regex("(?:$SIGN\\s?\\d[\\d.,]*|\\d[\\d.,]*\\s?$SIGN|[A-Z]{2,3}\\s?\\d[\\d.,]*)(?:\\s*/\\s*\\w+)?")
        private val CARD = Regex("card number|kartennummer|numéro de carte|número de (?:la )?tarjeta|numero (?:della )?carta|número do cartão|numer karty|номер карты|kart numarası|कार्ड नंबर|কার্ড নম্বর|رقم البطاقة|卡号|卡號|カード番号|카드 ?번호", I)
        private val PAY_PAGE = Regex("\\b(?:order total|total to pay|amount due|to pay|payment method|pay with|card number|cvv|cvc|place order|review (?:your )?order|checkout)\\b|gesamtbetrag|zahlungsart|bezahlen mit|zu zahlen|montant total|mode de paiement|total a pagar|(?:método|forma) de pago|metodo di pagamento|totale ordine|forma de pagamento|metoda płatności|do zapłaty|способ оплаты|к оплате|ödeme yöntemi|भुगतान विधि|পেমেন্ট পদ্ধতি|طريقة الدفع|支付方式|付款方式|お支払い方法|결제 ?수단|" + CARD.pattern, I)
        private val PAY_APPS = Regex("walletnfcrel|\\.wallet\\b|paisa|paypal|venmo|cash(?:app)?\\b.*squareup|squareup\\.cash|revolut|transferwise|\\bwise\\b|alipay|phonepe|paytm|bkash|nagad", I)
        private val GOES_ON = Regex("\\b(?:confirm|continue|next|submit|finish|complete|agree|accept|ok|okay|yes|done|proceed|authori[sz]e|approve|verify|slide|swipe|go)\\b|weiter|bestätig|zustimmen|continuer|confirmer|valider|continuar|confirmar|aceptar|continua|conferma|accetta|dalej|potwierd|продолжить|подтвердить|devam|onayla|जारी|पुष्टि|চালিয়ে|নিশ্চিত|متابعة|تأكيد|继续|確認|确认|繼續|続行|확인|계속", I)
        private val SLIDE = Regex("\\b(?:slide|swipe)\\b", I)
        private val ERASE = Regex("\\b(?:erase|delete|wipe|reset) (?:all data|everything|phone|device|tablet|all)\\b|factory (?:data )?reset|auf werkseinstellungen", I)
        private val FIND = Regex("search|address|url|find|suche|buscar|recherche|cerca|szukaj|поиск|搜索|検索|검색|بحث|खोज|খুঁজ", I)
        private val CHAT_FIELD = Regex("\\b(?:message|messages|reply|comment|chat|sms|rcs)\\b|nachricht|antwort|kommentar|mensaje|comentario|mensagem|messaggio|commento|wiadomo|сообщение|комментарий|mesaj|yorum|bericht|消息|评论|メッセージ|コメント|메시지|댓글|رسالة|تعليق|संदेश|टिप्पणी|বার্তা|মন্তব্য", I)
        /** The large field of a mail: Enter only begins a new line there. */
        private val BODY = Regex("\\bbody\\b|compose email|nachrichtentext|corps du message|cuerpo del mensaje|正文|本文|본문", I)
    }
}
