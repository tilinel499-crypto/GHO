package mx.gho.trazabilidad.repository;

public interface CargaTecnicoProjection {

    String getTecnico();
    Long getPendientes();
    Long getEnProceso();
    Long getVencidas();

}
