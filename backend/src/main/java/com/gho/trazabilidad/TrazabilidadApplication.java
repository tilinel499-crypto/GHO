package com.gho.trazabilidad;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication(scanBasePackages = {"com.gho.trazabilidad", "mx.gho.trazabilidad"})
@EntityScan(basePackages = {"com.gho.trazabilidad", "mx.gho.trazabilidad"})
@EnableJpaRepositories(basePackages = {"com.gho.trazabilidad", "mx.gho.trazabilidad"})
@EnableScheduling
public class TrazabilidadApplication {

    public static void main(String[] args) {
        SpringApplication.run(TrazabilidadApplication.class, args);
    }
}
