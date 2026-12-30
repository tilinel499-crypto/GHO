package mx.gho.trazabilidad.controller;

import mx.gho.trazabilidad.serviceImpl.OperationalFeedStream;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/actividad-operativa")
@PreAuthorize("isAuthenticated()")
public class OperationalFeedStreamController {
    private final OperationalFeedStream stream;

    public OperationalFeedStreamController(OperationalFeedStream stream) {
        this.stream = stream;
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        return stream.subscribe();
    }
}
