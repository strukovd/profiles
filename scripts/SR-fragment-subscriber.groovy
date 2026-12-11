/*
 * ScriptRunner Web Panel — карточка абонента
 * Jira Server 8.x
 * Location: atl.jira.view.issue.right.context
 *
 * Отрисовка полностью на сервере (Groovy): нет ни fetch из браузера, ни CORS, ни mixed content,
 * и не нужно экранировать каждый $ в JS.
 *
 * Раскладка нижней части:
 *   широко:  [ Поля ] [ Заявки ]
 *   узко:    [ Поля ]
 *            [ Заявки ]
 */

import com.atlassian.jira.component.ComponentAccessor
import com.atlassian.jira.config.properties.APKeys
import com.atlassian.jira.issue.Issue
import com.atlassian.jira.issue.MutableIssue
import groovy.json.JsonSlurper
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.text.SimpleDateFormat

// ============================ НАСТРОЙКИ ============================

final boolean USE_API           = true                     // false — заглушка (для отладки вёрстки)
// facility-handler напрямую: ЛС ищутся по ключу задачи (связь задача ↔ ЛС хранит facility-handler).
// Запрос идёт с сервера Jira
final String API_URL            = "http://10.14.188.202:6002/api/v1/info/issue-key/%s"
final String PROFILE_URL        = "/secure/profile/%s"
final int    API_TIMEOUT_MS     = 5000                     // API собирает данные по каждому ЛС задачи — даём запас

// ============================ ДАННЫЕ ============================

def issue = context.issue as Issue
String baseUrl = ComponentAccessor.applicationProperties.getString(APKeys.JIRA_BASEURL) ?: ""

/** Ошибка, которую API вернул осмысленным текстом (4xx): её можно показать пользователю как есть */
class ApiMessageException extends RuntimeException {
    ApiMessageException(String message) { super(message) }
}

/**
 * Абоненты (ЛС), привязанные к задаче. Элемент — в формате, который ждёт рендер:
 * [ name, account, address, district, balance (Number),
 *   lastReading: [ value, date, consumption ] | null,
 *   status: CONNECTED | DISCONNECTED,
 *   applications: [ [ issueKey, summary, status: [name], assignee, created ] ] ]
 */
List<Map> getSubscribers(String issueKey, boolean useApi, String apiUrl, int timeout) {
    if (!useApi) {
        // --- Заглушка ---
        return [[
            name        : "Иванов Иван Иванович",
            account     : "1045678",
            address     : "ул. Ленина, 12, кв. 45",
            district    : "Октябрьский",
            balance     : -320.00,
            lastReading : [value: 12450, date: "2026-11-25", consumption: 186],
            status      : "CONNECTED",
            applications: [
                [issueKey: "SUP-1287", summary: "Перерасчёт за ноябрь", status: [name: "В работе"], assignee: "Петрова А. С.", created: "2026-12-05"],
                [issueKey: "SUP-1150", summary: "Не поступила оплата от 12.11", status: [name: "Архив"], assignee: "Сидоров К. В.", created: "2026-11-14"],
            ],
        ]]
    }

    // --- facility-handler: GET /api/v1/info/issue-key/{issueKey}, ответ { result: FacilityDto[], code } ---
    // Ошибки приходят как { code: 4xx/5xx, result: "текст" }, например «У заявки не найден ЛС»
    def conn = (HttpURLConnection) new URL(String.format(apiUrl, URLEncoder.encode(issueKey, "UTF-8"))).openConnection()
    conn.connectTimeout = timeout
    conn.readTimeout = timeout
    conn.setRequestProperty("Accept", "application/json")

    int httpCode = conn.responseCode
    if (httpCode >= 400) {
        String msg = null
        try { msg = (new JsonSlurper().parse(conn.errorStream, "UTF-8") as Map)?.result?.toString() } catch (ignored) {}
        if (httpCode < 500 && msg) throw new ApiMessageException(msg)
        throw new IOException("HTTP ${httpCode}: ${msg ?: 'нет описания'}")
    }

    def json = new JsonSlurper().parse(conn.inputStream, "UTF-8") as Map
    if (json.code != 200 || !(json.result instanceof List)) throw new IOException("Неожиданный ответ API: code=${json.code}")

    return (json.result as List<Map>).collect { Map r ->
        // Последние показания: самая свежая запись по created
        Map last = (r.readings as List<Map>)?.max { it.created?.toString() ?: "" }
        [
            name        : r.name,
            account     : r.account,
            address     : r.address,
            district    : r.district,
            balance     : r.balance,
            lastReading : last ? [value: last.reading, date: last.created, consumption: last.consumption] : null,
            status      : "CONNECTED",  // статус подключения API пока не отдаёт (на странице профиля тоже «Подключён»)
            applications: (r.applications ?: []) as List<Map>,
        ]
    }
}

/**
 * Заявки абонента (задачи Jira из ответа API), без текущей задачи.
 * Статус, тип и исполнителя берём из самой Jira (актуальнее и есть категория статуса), иначе — из API.
 * Формат элемента: [ key, summary, type, status, statusCategory: new | indeterminate | done, assignee, created ]
 */
List<Map> getRequests(List<Map> applications, String currentKey) {
    def issueManager = ComponentAccessor.issueManager
    return applications
        .findAll { it.issueKey && it.issueKey != currentKey }
        .collect { Map a ->
            MutableIssue jiraIssue = issueManager.getIssueObject(a.issueKey as String)
            String statusName = jiraIssue?.status?.name ?: (a.status as Map)?.name
            [
                key           : a.issueKey,
                summary       : jiraIssue?.summary ?: a.summary,
                type          : jiraIssue?.issueType?.name,
                status        : statusName,
                statusCategory: jiraIssue?.status?.statusCategory?.key ?: guessStatusCategory(statusName),
                assignee      : jiraIssue ? jiraIssue.assignee?.displayName : a.assignee,
                created       : jiraIssue?.created ?: a.created,
            ]
        }
}

// Категория по названию статуса, если задачу в Jira не нашли
String guessStatusCategory(String status) {
    status ==~ /(?iu).*(архив|закры|заверш|выполн|решен|done|closed|resolved).*/ ? "done" : "indeterminate"
}

// ============================ ХЕЛПЕРЫ ============================

String esc(Object v) {
    if (v == null) return ""
    v.toString()
     .replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
     .replace('"', "&quot;").replace("'", "&#39;")
}

DecimalFormat numFormat() {
    def sym = new DecimalFormatSymbols()
    sym.groupingSeparator = ' '   // неразрывный пробел
    sym.decimalSeparator = ','
    new DecimalFormat("#,##0.##", sym)
}

String formatMoney(Number n) {
    String s = numFormat().format(Math.abs(n.doubleValue()))
    (n < 0 ? "−" : "") + s + " сом"
}

String formatNum(Object n) {
    if (n == null || n == "") return "—"
    try { return numFormat().format(new BigDecimal(n.toString())) } catch (ignored) { return n.toString() }
}

String formatDate(Object d) {
    if (!d) return "—"
    if (d instanceof Date) return new SimpleDateFormat("dd.MM.yyyy").format(d)
    try {
        def parsed = new SimpleDateFormat("yyyy-MM-dd").parse(d.toString().take(10))
        return new SimpleDateFormat("dd.MM.yyyy").format(parsed)
    } catch (ignored) {
        return d.toString()
    }
}

String item(String icon, String label, String valueHtml) {
    """<div class="sc__item">${icon}
         <div class="sc__item-body"><span class="sc__label">${label}</span><span class="sc__value">${valueHtml}</span></div>
       </div>"""
}

// ============================ ИКОНКИ (inline SVG) ============================

def ICONS = [
    address : '<svg viewBox="0 0 24 24"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>',
    district: '<svg viewBox="0 0 24 24"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
    balance : '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><circle cx="16" cy="14.5" r="1.2"/></svg>',
    reading : '<svg viewBox="0 0 24 24"><path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="m12 13 4-4"/><circle cx="12" cy="13" r="1.3"/></svg>',
    chevron : '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
    external: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
]

def STATUSES = [
    CONNECTED   : [text: "Подключён",      cls: "ok"],
    DISCONNECTED: [text: "Отключён",       cls: "off"],
]

// Цвет статуса заявки — по категории статуса Jira (To Do / In Progress / Done)
def STATUS_CAT_CLS = [
    "new"         : "sc__st-new",
    "indeterminate": "sc__st-progress",
    "done"        : "sc__st-done",
]

// ============================ СТИЛИ ============================

def css = '''
<style>
  .sc { font-family: inherit; color: #172b4d; width: 100%; box-sizing: border-box; }
  .sc *, .sc *::before, .sc *::after { box-sizing: border-box; }
  .sc svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8;
            stroke-linecap: round; stroke-linejoin: round; flex-shrink: 0; }

  /* --- Шапка: аватар + ФИО/ЛС/бейдж + кнопка (кнопка уходит вниз на узких экранах) --- */
  .sc__head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px;
              padding-bottom: 12px; border-bottom: 1px solid #ebecf0; }
  .sc__who { display: flex; align-items: center; gap: 14px; flex: 1 1 240px; min-width: 0; }
  .sc__avatar { width: 52px; height: 52px; border-radius: 50%; background: #deebff;
                display: flex; align-items: flex-end; justify-content: center; overflow: hidden; flex-shrink: 0; }
  .sc__avatar svg { width: 42px; height: 42px; fill: #8fa8d1; stroke: none; }
  .sc__name { font-size: 18px; font-weight: 600; line-height: 1.25; word-break: break-word; }
  .sc__sub { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 4px;
             font-size: 13px; color: #6b778c; }
  .sc__sub b { color: #172b4d; font-weight: 600; }

  .sc__badge { display: inline-flex; align-items: center; gap: 5px; padding: 1px 8px;
               border-radius: 10px; font-size: 11px; font-weight: 600; line-height: 18px;
               text-transform: uppercase; letter-spacing: .02em; white-space: nowrap; }
  .sc__badge::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  .sc__badge.ok   { background: #e3fcef; color: #006644; }
  .sc__badge.warn { background: #fffae6; color: #974f0c; }
  .sc__badge.off  { background: #ffebe6; color: #bf2600; }

  .sc__btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px;
             flex: 0 0 auto; padding: 6px 14px; border: 1px solid #0052cc; border-radius: 6px;
             color: #0052cc !important; font-weight: 500; text-decoration: none !important;
             white-space: nowrap; transition: background .15s; }
  .sc__btn:hover { background: #deebff; }

  /* --- Тело: Поля | Заявки. Если ширины мало — Заявки уходят вниз --- */
  .sc__body { display: flex; flex-wrap: wrap; gap: 8px 32px; padding-top: 10px; }
  .sc__fields { flex: 1 1 240px; max-width: 420px; min-width: 0; }
  .sc__requests { flex: 999 1 320px; min-width: 0; }   /* большой grow — забирает всё свободное место */

  .sc__item { display: flex; align-items: flex-start; gap: 10px; padding: 6px 0; min-width: 0; }
  .sc__item > svg { color: #6b778c; margin-top: 2px; }
  .sc__item-body { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .sc__label { color: #6b778c; font-size: 12px; }
  .sc__value { font-weight: 600; word-break: break-word; }
  .sc__hint { display: block; font-weight: 400; font-size: 12px; color: #6b778c; }
  .sc__neg { color: #de350b; }
  .sc__pos { color: #00875a; }

  /* --- Заявки --- */
  .sc__req-head { display: flex; align-items: center; gap: 6px; padding: 6px 8px; margin: 0 -8px;
                  border-radius: 6px; cursor: pointer; user-select: none; list-style: none; }
  .sc__req-head::-webkit-details-marker { display: none; }
  .sc__req-head:hover { background: #f4f5f7; }
  .sc__req-head svg { width: 16px; height: 16px; color: #6b778c; transition: transform .15s; }
  .sc__req-box[open] > .sc__req-head svg { transform: rotate(90deg); }
  .sc__req-title { font-size: 12px; font-weight: 600; color: #6b778c; text-transform: uppercase;
                   letter-spacing: .03em; }
  .sc__req-count { display: inline-block; min-width: 18px; padding: 0 6px; margin-left: 4px;
                   border-radius: 9px; background: #ebecf0; color: #42526e; text-align: center;
                   font-size: 11px; line-height: 18px; }
  .sc__req-all { font-size: 12px; white-space: nowrap; }
  .sc__req-list { max-height: 320px; overflow-y: auto; }
  .sc__req { display: block; padding: 7px 8px; margin: 0 -8px; border-radius: 6px;
             color: inherit !important; text-decoration: none !important; }
  .sc__req + .sc__req { border-top: 1px solid #f4f5f7; }
  .sc__req:hover { background: #f4f5f7; }
  .sc__req-line { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .sc__req-key { color: #0052cc; font-weight: 500; white-space: nowrap; }
  .sc__req-sum { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sc__req-meta { display: flex; justify-content: space-between; gap: 8px; margin-top: 2px;
                  font-size: 12px; color: #6b778c; }
  .sc__req-meta span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sc__st { flex-shrink: 0; padding: 0 6px; border-radius: 3px; font-size: 11px; font-weight: 700;
            line-height: 18px; text-transform: uppercase; white-space: nowrap; max-width: 140px;
            overflow: hidden; text-overflow: ellipsis; }
  .sc__st-new      { background: #dfe1e6; color: #42526e; }
  .sc__st-progress { background: #deebff; color: #0747a6; }
  .sc__st-done     { background: #e3fcef; color: #006644; }
  .sc__empty { padding: 8px 0; color: #6b778c; font-style: italic; }

  /* Совсем узко — кнопка на всю ширину */
  @media (max-width: 480px) {
    .sc__btn { flex: 1 1 100%; }
  }

  .sc__error { padding: 10px 12px; border-radius: 6px; background: #ffebe6; color: #bf2600; }
  .sc__note  { padding: 10px 12px; border-radius: 6px; background: #f4f5f7; color: #42526e; }

  /* Несколько ЛС у задачи — карточки друг под другом */
  .sc + .sc { margin-top: 16px; padding-top: 16px; border-top: 2px solid #dfe1e6; }
</style>
'''

// ============================ РЕНДЕР ============================

List<Map> subs
try {
    subs = getSubscribers(issue.key, USE_API, API_URL, API_TIMEOUT_MS)
} catch (ApiMessageException e) {
    // Штатная ситуация (например, к задаче не привязан ЛС) — показываем текст API, не как ошибку
    writer.write(css + """<div class="sc"><div class="sc__note">${esc(e.message)}</div></div>""")
    return
} catch (Exception e) {
    log.warn("Subscriber panel [${issue.key}]: ${e.class.name}: ${e.message}")
    writer.write(css + """<div class="sc"><div class="sc__error">Не удалось получить данные абонента</div></div>""")
    return
}

if (!subs) {
    writer.write(css + """<div class="sc"><div class="sc__note">Данные по абоненту отсутствуют</div></div>""")
    return
}

// Карточка одного абонента (замыкание — чтобы видеть ICONS, STATUSES, baseUrl и т.д.)
def renderCard = { Map sub ->
    def status = STATUSES[(sub.status ?: "CONNECTED").toString().toUpperCase()] ?: STATUSES.CONNECTED
    String acc = (sub.account ?: "").toString()

    Number balance = (sub.balance ?: 0) as BigDecimal
    String balanceCls = balance < 0 ? "sc__neg" : (balance > 0 ? "sc__pos" : "")
    String cardUrl = baseUrl + String.format(PROFILE_URL, URLEncoder.encode(acc, "UTF-8"))

    // --- Последние показания ---
    def rd = sub.lastReading as Map
    String readingHtml = "—"
    if (rd && rd.value != null) {
        readingHtml = esc(formatNum(rd.value))
        def hint = ["от ${formatDate(rd.date)}"]
        if (rd.consumption != null) hint << "расход ${formatNum(rd.consumption)}"
        readingHtml += "<span class=\"sc__hint\">${esc(hint.join(' · '))}</span>"
    }

    // --- Заявки ---
    String requestsHtml
    try {
        List<Map> reqs = getRequests((sub.applications ?: []) as List<Map>, issue.key)

        String list
        if (!reqs) {
            list = """<div class="sc__empty">Других заявок нет</div>"""
        } else {
            list = reqs.collect { Map r ->
                String stCls = STATUS_CAT_CLS[r.statusCategory ?: "new"] ?: "sc__st-new"
                String type = r.type ? "${esc(r.type)} · " : ""
                """<a class="sc__req" href="${esc(baseUrl)}/browse/${esc(r.key)}" target="_blank" rel="noopener" title="${esc(r.summary)}">
                     <div class="sc__req-line">
                       <span class="sc__req-key">${esc(r.key)}</span>
                       <span class="sc__req-sum">${esc(r.summary)}</span>
                       <span class="sc__st ${stCls}">${esc(r.status)}</span>
                     </div>
                     <div class="sc__req-meta">
                       <span>${type}${esc(r.assignee ?: "Не назначен")}</span>
                       <span>${esc(formatDate(r.created))}</span>
                     </div>
                   </a>"""
            }.join("\n")
        }

        // Свёрнуто по умолчанию: <details> раскрывается по клику без JS
        requestsHtml = """
          <details class="sc__req-box">
            <summary class="sc__req-head">${ICONS.chevron}
              <span class="sc__req-title">Заявки<span class="sc__req-count">${reqs.size()}</span></span>
            </summary>
            <div class="sc__req-list">${list}</div>
          </details>"""
    } catch (Exception e) {
        log.warn("Subscriber panel [${issue.key}], account ${acc}, requests: ${e.class.name}: ${e.message}")
        requestsHtml = """<div class="sc__error">Не удалось загрузить заявки</div>"""
    }

    """
<div class="sc">
  <div class="sc__head">
    <div class="sc__who">
      <div class="sc__avatar">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4.5"/><path d="M3 24c0-5 4-8.5 9-8.5s9 3.5 9 8.5z"/></svg>
      </div>
      <div style="min-width:0">
        <div class="sc__name">${esc(sub.name)}</div>
        <div class="sc__sub">
          <span>Л/с <b>${esc(acc)}</b></span>
          <span class="sc__badge ${status.cls}">${esc(status.text)}</span>
        </div>
      </div>
    </div>
    <a class="sc__btn" href="${esc(cardUrl)}" target="_blank" rel="noopener">${ICONS.external}<span>Открыть карточку</span></a>
  </div>

  <div class="sc__body">
    <div class="sc__fields">
      ${item(ICONS.address,  "Адрес",  esc(sub.address ?: "—"))}
      ${item(ICONS.district, "Район",  esc(sub.district ?: "—"))}
      ${item(ICONS.balance,  "Баланс", "<span class=\"${balanceCls}\">${esc(formatMoney(balance))}</span>")}
      ${item(ICONS.reading,  "Последние показания", readingHtml)}
    </div>
    <div class="sc__requests">
      ${requestsHtml}
    </div>
  </div>
</div>
"""
}

writer.write(css + subs.collect { renderCard(it as Map) }.join("\n"))
