package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.PoliticaPreventiva;
import mx.gho.trazabilidad.entity.Revision;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.PoliticaPreventivaRepository;
import mx.gho.trazabilidad.repository.RevisionRepository;
import mx.gho.trazabilidad.service.EvaluadorPreventivo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class MantenimientoPreventivoServiceImplTest {
    private DiscoRepository discoRepository;
    private RevisionRepository revisionRepository;
    private PoliticaPreventivaRepository politicaRepository;
    private MantenimientoPreventivoServiceImpl service;

    @BeforeEach
    void setUp() {
        discoRepository = mock(DiscoRepository.class);
        revisionRepository = mock(RevisionRepository.class);
        politicaRepository = mock(PoliticaPreventivaRepository.class);
        service = new MantenimientoPreventivoServiceImpl(discoRepository, revisionRepository,
                politicaRepository, mock(EventoOperativoRepository.class), new EvaluadorPreventivo());
    }

    @Test
    void noAplicaUmbralesNumericosSinPoliticaActiva() {
        Disco disk = crearDisco();
        disk.setTemperaturaC(60);
        disk.setSectoresDanados(10);
        disk.setHorasUso(20000L);
        when(discoRepository.findByActivoTrueAndEliminadoFalse()).thenReturn(List.of(disk));
        when(revisionRepository.findUltimaPorDisco(List.of(1L))).thenReturn(List.of());
        when(politicaRepository.findById(PoliticaPreventiva.SINGLETON_ID)).thenReturn(Optional.empty());

        var result = service.analizarDiscos().get(0);

        assertTrue(result.alertas().isEmpty());
        assertEquals("SIN_ALERTA", result.nivel());
    }

    @Test
    void aplicaUmbralConfiguradoEnSuValorLimite() {
        Disco disk = crearDisco();
        disk.setTemperaturaC(60);
        when(discoRepository.findByActivoTrueAndEliminadoFalse()).thenReturn(List.of(disk));
        when(revisionRepository.findUltimaPorDisco(List.of(1L))).thenReturn(List.of());
        PoliticaPreventiva policy = new PoliticaPreventiva();
        policy.setActivo(true);
        policy.setTemperaturaMaximaC(60);
        policy.setSectoresDanadosDesde(10);
        policy.setHorasUsoDesde(5000L);
        when(politicaRepository.findById(PoliticaPreventiva.SINGLETON_ID)).thenReturn(Optional.of(policy));

        var result = service.analizarDiscos().get(0);

        assertTrue(result.alertas().contains("Temperatura elevada"));
        assertEquals("ATENCION", result.nivel());
    }

    @Test
    void detectaTendenciaAdversaUsandoLaRevisionMasReciente() {
        Disco disk = crearDisco();
        when(discoRepository.findByActivoTrueAndEliminadoFalse()).thenReturn(List.of(disk));
        Revision review = new Revision();
        review.setDisco(disk);
        review.setEstadoAnterior("Temp=35; sectores=0; horas=1000; SMART=Bueno");
        review.setEstadoNuevo("Temp=40; sectores=2; horas=2000; SMART=Advertencia");
        when(revisionRepository.findUltimaPorDisco(List.of(1L))).thenReturn(List.of(review));
        when(politicaRepository.findById(PoliticaPreventiva.SINGLETON_ID)).thenReturn(Optional.empty());

        var result = service.analizarDiscos().get(0);

        assertTrue(result.tendenciaDisponible());
        assertTrue(result.tendenciaAdversa());
        assertEquals("ATENCION", result.nivel());
        assertTrue(result.tendencias().stream().anyMatch(value -> value.contains("Temperatura subió")));
        assertTrue(result.tendencias().stream().anyMatch(value -> value.contains("Sectores dañados aumentaron")));
        assertTrue(result.tendencias().stream().anyMatch(value -> value.contains("SMART se deterioró")));
        assertFalse(result.tendencias().isEmpty());
    }

    private Disco crearDisco() {
        Disco disk = new Disco();
        disk.setId(1L);
        disk.setClave("HDO-TEST-1");
        disk.setEstado("Operativo");
        disk.setActivo(true);
        disk.setEstadoSmart("Bueno");
        disk.setTemperaturaC(35);
        disk.setSectoresDanados(0);
        disk.setHorasUso(1000L);
        disk.setFechaUltimaRevision(LocalDate.now());
        disk.setFechaProximaRevision(LocalDate.now().plusDays(7));
        return disk;
    }
}
