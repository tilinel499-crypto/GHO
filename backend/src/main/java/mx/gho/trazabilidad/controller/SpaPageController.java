package mx.gho.trazabilidad.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class SpaPageController {
    @GetMapping({
            "/",
            "/{path:^(?!api$|assets$)[^.]+}",
            "/{path:^(?!api$|assets$)[^.]+}/**"
    })
    public String forwardToApplication() {
        return "forward:/index.html";
    }
}
