package mx.gho.trazabilidad.serviceImpl;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

@Component
public class OperationalFeedNotifier {
    private final ApplicationEventPublisher eventPublisher;

    public OperationalFeedNotifier(ApplicationEventPublisher eventPublisher) {
        this.eventPublisher = eventPublisher;
    }

    public void publishAfterCommit() {
        eventPublisher.publishEvent(new OperationalFeedChanged());
    }
}
