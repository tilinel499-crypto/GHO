package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.MetadatoGrabacionRequest;
import mx.gho.trazabilidad.dto.response.MetadatoGrabacionResponse;
import mx.gho.trazabilidad.entity.MetadatoGrabacion;
import mx.gho.trazabilidad.entity.Revision;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.MetadatoGrabacionRepository;
import mx.gho.trazabilidad.repository.RevisionRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class MetadatoGrabacionServiceImpl {
    private final MetadatoGrabacionRepository metadataRepository;
    private final DiscoRepository discoRepository;
    private final UnidadRepository unidadRepository;
    private final RevisionRepository revisionRepository;

    public MetadatoGrabacionServiceImpl(MetadatoGrabacionRepository metadataRepository,
            DiscoRepository discoRepository, UnidadRepository unidadRepository,
            RevisionRepository revisionRepository) {
        this.metadataRepository = metadataRepository;
        this.discoRepository = discoRepository;
        this.unidadRepository = unidadRepository;
        this.revisionRepository = revisionRepository;
    }

    @Transactional(readOnly = true)
    public List<MetadatoGrabacionResponse> findAll(Long discoId) {
        var records = discoId == null
                ? metadataRepository.findAllByOrderByFechaConsultaDescIdDesc()
                : metadataRepository.findByDiscoIdOrderByFechaConsultaDescIdDesc(discoId);
        return records.stream().map(MetadatoGrabacionResponse::from).toList();
    }

    public MetadatoGrabacionResponse create(MetadatoGrabacionRequest request, String authenticatedUser) {
        if (request.fechaInicio() != null && request.fechaFin() != null
                && request.fechaFin().isBefore(request.fechaInicio())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La fecha final de grabación no puede ser anterior a la inicial");
        }

        var disk = discoRepository.findByIdAndEliminadoFalse(request.discoId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
        MetadatoGrabacion metadata = new MetadatoGrabacion();
        metadata.setDisco(disk);
        if (request.unidadId() != null) {
            metadata.setUnidad(unidadRepository.findById(request.unidadId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unidad no encontrada")));
        }
        if (request.revisionId() != null) {
            Revision revision = revisionRepository.findById(request.revisionId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Revisión no encontrada"));
            metadata.setRevision(revision);
        }
        metadata.setFechaInicio(request.fechaInicio());
        metadata.setFechaFin(request.fechaFin());
        metadata.setCamarasDetectadas(request.camarasDetectadas());
        metadata.setEspacioOcupadoGb(request.espacioOcupadoGb());
        metadata.setEspacioDisponibleGb(request.espacioDisponibleGb());
        metadata.setFechaConsulta(LocalDateTime.now());
        metadata.setEstadoGrabacion(request.estadoGrabacion());
        metadata.setObservaciones(request.observaciones() == null ? null : request.observaciones().trim());
        metadata.setResponsable(authenticatedUser);
        return MetadatoGrabacionResponse.from(metadataRepository.saveAndFlush(metadata));
    }
}
