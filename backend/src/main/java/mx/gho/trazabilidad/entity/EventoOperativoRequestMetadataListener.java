package mx.gho.trazabilidad.entity;

import jakarta.persistence.PrePersist;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

public class EventoOperativoRequestMetadataListener {
    @PrePersist
    public void captureRequestMetadata(EventoOperativo event) {
        if (!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes)) {
            return;
        }
        HttpServletRequest request = attributes.getRequest();
        if (event.getIpOrigen() == null) {
            event.setIpOrigen(request.getRemoteAddr());
        }
        if (event.getAgenteUsuario() == null) {
            String userAgent = request.getHeader("User-Agent");
            if (userAgent != null && userAgent.length() > 500) {
                userAgent = userAgent.substring(0, 500);
            }
            event.setAgenteUsuario(userAgent);
        }
    }
}
