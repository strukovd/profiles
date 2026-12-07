package kg.gazprom.profiles.servlets;

import com.atlassian.jira.component.ComponentAccessor;
import com.atlassian.plugin.spring.scanner.annotation.imports.JiraImport;
import com.atlassian.velocity.VelocityManager;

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

    public ProfilePage(@JiraImport VelocityManager velocityManager) {
        this.velocityManager = velocityManager;
    }


    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException
    {
        // Анонима отправляем на логин, с возвратом на эту же страницу
        if (ComponentAccessor.getJiraAuthenticationContext().getLoggedInUser() == null) {
            String destination = req.getRequestURI() + (req.getQueryString() != null ? "?" + req.getQueryString() : "");
            resp.sendRedirect(req.getContextPath() + "/login.jsp?os_destination=" + URLEncoder.encode(destination, "UTF-8"));
            return;
        }

        try {
            Map<String, Object> pageContext = new HashMap<>();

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
