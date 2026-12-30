package kg.gazprom.profiles.servlets;

import com.atlassian.jira.component.ComponentAccessor;
import com.atlassian.jira.security.groups.GroupManager;
import com.atlassian.jira.user.ApplicationUser;
import com.atlassian.plugin.spring.scanner.annotation.imports.JiraImport;
import com.atlassian.velocity.VelocityManager;
import com.atlassian.webresource.api.assembler.PageBuilderService;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URLEncoder;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;

/**
 * Страница абонента /secure/profile/{account}
 * Отдаёт собранный Nuxt (templates/profile.vm), лицевой счёт фронт берёт из URL
 */
public class ProfilePage extends HttpServlet {
    // Группы с правом удаления. admin2 может всё
    private static final String GROUP_ADMIN = "admin2";
    private static final List<String> READINGS_GROUPS = Arrays.asList(GROUP_ADMIN, "readings-manager");
    private static final List<String> PAYMENTS_GROUPS = Arrays.asList(GROUP_ADMIN, "payments-manager");
    // Редактирование данных юр. лица (наименование, адрес, ИНН)
    private static final List<String> COUNTERPARTY_GROUPS = Arrays.asList(GROUP_ADMIN);

    private final VelocityManager velocityManager;
    private final PageBuilderService pageBuilderService;

    public ProfilePage(@JiraImport VelocityManager velocityManager, @JiraImport PageBuilderService pageBuilderService) {
        this.velocityManager = velocityManager;
        this.pageBuilderService = pageBuilderService;
    }


    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException
    {
        // Анонима отправляем на логин, с возвратом на эту же страницу
        ApplicationUser user = ComponentAccessor.getJiraAuthenticationContext().getLoggedInUser();
        if (user == null) {
            // Сюда приходим через routing (/secure/profile/{account}), исходный URL лежит в атрибуте forward
            String uri = (String) req.getAttribute("javax.servlet.forward.request_uri");
            if (uri == null) uri = req.getRequestURI();
            String destination = uri.substring(req.getContextPath().length()) + (req.getQueryString() != null ? "?" + req.getQueryString() : "");
            resp.sendRedirect(req.getContextPath() + "/login.jsp?os_destination=" + URLEncoder.encode(destination, "UTF-8"));
            return;
        }

        try {
            Map<String, Object> pageContext = new HashMap<>();

            // Флаги Jira (AJS.flag), через них фронт показывает уведомления ($flags)
            pageBuilderService.assembler().resources().requireWebResource("com.atlassian.auiplugin:aui-flag");

            // Отправляем страницу
            String content = this.velocityManager.getEncodedBody("/templates/", "profile.vm", "UTF-8", pageContext);
            // Пользователь и его права для фронта (window.PROFILE_USER). Шаблон собирается из Nuxt, поэтому вставляем тут
            content = content.replaceFirst("</head>", Matcher.quoteReplacement(userScript(user) + "</head>"));
            resp.setContentType("text/html;charset=utf-8");
            resp.getWriter().write(content);
            resp.getWriter().close();
        } catch (Exception e) {
            e.printStackTrace();
            resp.getWriter().close();
        }
    }

    /**
     * {@code <script>window.PROFILE_USER = {...}</script>}: логин (для removedBy) и права на удаление и редактирование.
     * Кнопки удаления на фронте показываются по этим флагам, сам бэк (facility-handler, шлюз) права не проверяет
     */
    private String userScript(ApplicationUser user) {
        GroupManager groupManager = ComponentAccessor.getGroupManager();
        boolean canDeleteReadings = READINGS_GROUPS.stream().anyMatch(g -> groupManager.isUserInGroup(user, g));
        boolean canDeletePayments = PAYMENTS_GROUPS.stream().anyMatch(g -> groupManager.isUserInGroup(user, g));
        boolean canEditCounterparty = COUNTERPARTY_GROUPS.stream().anyMatch(g -> groupManager.isUserInGroup(user, g));

        return "<script>window.PROFILE_USER={"
            + "\"login\":\"" + jsString(user.getUsername()) + "\","
            + "\"canDeleteReadings\":" + canDeleteReadings + ","
            + "\"canDeletePayments\":" + canDeletePayments + ","
            + "\"canEditCounterparty\":" + canEditCounterparty
            + "};</script>";
    }

    /** Экранирование строки для JS внутри <script>: кавычки, слеши и всё, что может закрыть тег */
    private static String jsString(String value) {
        StringBuilder sb = new StringBuilder();
        for (char c : value.toCharArray()) {
            if (c < 0x20 || c == '"' || c == '\\' || c == '<' || c == '>' || c == '&' || c == '\'' || c == 0x2028 || c == 0x2029) {
                sb.append(String.format("\\u%04x", (int) c));
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

}
