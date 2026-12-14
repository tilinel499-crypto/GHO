package mx.gho.trazabilidad.serviceImpl;


import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.service.DiscoService;
import org.springframework.stereotype.Service;


import java.util.List;
import java.util.Optional;
@Service 

public class DiscoServiceImpl implements DiscoService {
    
    private final DiscoRepository discoRepository;

    public DiscoServiceImpl(DiscoRepository discoRepository) {
        this.discoRepository = discoRepository;

    }

    @Override 
    public List<Disco> findAll() {
        return discoRepository.findByEliminadoFalse();

    }

    @Override 
    public Disco findById(Long id) {
        return discoRepository.findByIdAndEliminadoFalse(id).orElse(null);

    }

    @Override 
    public Disco save(Disco disco) {
        if (disco.getUbicacionResguardo() != null && disco.getUbicacionResguardo().isBlank()) {
            disco.setUbicacionResguardo(null);
        }
        return discoRepository.save(disco);


    }

    @Override 
    public Disco update(Long id, Disco disco) {
        Disco discoActual = discoRepository.findByIdAndEliminadoFalse(id).orElseThrow(() -> new RuntimeException("Disco no encontrado"));

        discoActual.setClave(disco.getClave());
        discoActual.setNumeroSerie(disco.getNumeroSerie());
        discoActual.setMarca(disco.getMarca());
        discoActual.setModelo(disco.getModelo());
        discoActual.setCapacidadGb(disco.getCapacidadGb());
        discoActual.setTipoDisco(disco.getTipoDisco());
        discoActual.setGrabadorActual(disco.getGrabadorActual());
        discoActual.setEstado(disco.getEstado());
        discoActual.setActivo(disco.isActivo());
        discoActual.setObservaciones(disco.getObservaciones());
        discoActual.setFechaInstalacion(disco.getFechaInstalacion());
        discoActual.setUnidadClave(disco.getUnidadClave());
        discoActual.setTerminalNombre(disco.getTerminalNombre());
        if (disco.getUbicacionResguardo() != null) {
            String storageLocation = disco.getUbicacionResguardo().trim();
            discoActual.setUbicacionResguardo(storageLocation.isEmpty() ? null : storageLocation);
        }
        discoActual.setEdificio(disco.getEdificio());
        discoActual.setCuarto(disco.getCuarto());
        discoActual.setRack(disco.getRack());
        discoActual.setGrabador(disco.getGrabador());
        discoActual.setBahia(disco.getBahia());
        discoActual.setFechaCompra(disco.getFechaCompra());
        discoActual.setFechaGarantia(disco.getFechaGarantia());
        discoActual.setVidaUtilAnios(disco.getVidaUtilAnios());
        discoActual.setFechaRetiro(disco.getFechaRetiro());
        discoActual.setMotivoRetiro(disco.getMotivoRetiro());
        discoActual.setTemperaturaC(disco.getTemperaturaC());
        discoActual.setHorasUso(disco.getHorasUso());
        discoActual.setEstadoSmart(disco.getEstadoSmart());
        discoActual.setSectoresDanados(disco.getSectoresDanados());
        discoActual.setFechaUltimaRevision(disco.getFechaUltimaRevision());
        discoActual.setFechaProximaRevision(disco.getFechaProximaRevision());
        discoActual.setPeriodoRevisionDias(disco.getPeriodoRevisionDias());
        discoActual.setResponsableRevision(disco.getResponsableRevision());
        discoActual.setResultadoRevision(disco.getResultadoRevision());
        discoActual.setProveedor(disco.getProveedor());
        discoActual.setFactura(disco.getFactura());
        discoActual.setCostoCompra(disco.getCostoCompra());
        if (disco.getEtapaCicloVida() != null) {
            discoActual.setEtapaCicloVida(disco.getEtapaCicloVida());
        }
        if (disco.getFechaInicioEtapa() != null) {
            discoActual.setFechaInicioEtapa(disco.getFechaInicioEtapa());
        }
        if (disco.getDiscoSustitutoId() != null) {
            discoActual.setDiscoSustitutoId(disco.getDiscoSustitutoId());
        }

        return discoRepository.save(discoActual);




    }


    @Override 
    public void delete(Long id) {
        discoRepository.deleteById(id);

    }

    @Override 
    public List<Disco> findByEstado(String estado) {
        return discoRepository.findByEstadoAndEliminadoFalse(estado);

    }

    @Override 
    public Disco findByClave(String clave) {
        return discoRepository.findByClave(clave).orElse(null);
    }

    @Override
    public Optional<Disco> findByNumeroSerie(String numeroSerie) {
        return discoRepository.findByNumeroSerie(numeroSerie);
    }





}
