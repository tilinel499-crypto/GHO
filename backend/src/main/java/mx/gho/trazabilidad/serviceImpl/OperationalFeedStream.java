package mx.gho.trazabilidad.serviceImpl;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class OperationalFeedStream {
    private final Set<SseEmitter> subscribers = ConcurrentHashMap.newKeySet();

    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L);
        subscribers.add(emitter);
        emitter.onCompletion(() -> subscribers.remove(emitter));
        emitter.onTimeout(() -> subscribers.remove(emitter));
        emitter.onError(error -> subscribers.remove(emitter));
        try {
            emitter.send(SseEmitter.event().data("ready"));
        } catch (IOException exception) {
            subscribers.remove(emitter);
            emitter.completeWithError(exception);
        }
        return emitter;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void publish(OperationalFeedChanged ignored) {
        for (SseEmitter subscriber : subscribers) {
            try {
                subscriber.send(SseEmitter.event().data("refresh"));
            } catch (IOException | IllegalStateException exception) {
                subscribers.remove(subscriber);
                subscriber.completeWithError(exception);
            }
        }
    }
}
