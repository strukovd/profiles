package kg.gazprom.profiles.servlets;

import com.atlassian.jira.component.ComponentAccessor;
import com.atlassian.plugin.spring.scanner.annotation.imports.JiraImport;
import com.atlassian.velocity.VelocityManager;
import com.atlassian.webresource.api.assembler.PageBuilderService;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URLEncoder;
import java.util.HashMap;
import java.util.Map;

/**
 * Страница абонента /secure/profile/{account}
 * Отдаёт собранный Nuxt (templates/profile.vm), лицевой счёт фронт берёт из URL
 */
public class ProfilePage extends HttpServlet {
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
        if (ComponentAccessor.getJiraAuthenticationContext().getLoggedInUser() == null) {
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
            resp.setContentType("text/html;charset=utf-8");
            resp.getWriter().write(content);
            resp.getWriter().close();
        } catch (Exception e) {
            e.printStackTrace();
            resp.getWriter().close();
        }
    }

}
