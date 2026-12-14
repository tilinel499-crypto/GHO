package mx.gho.trazabilidad.dto.response;

public record ResolucionIdentificadorDiscoResponse(
        boolean encontrado,
        DiscoResponse disco,
        IdentificadorDiscoResponse identificador
) {
    public static ResolucionIdentificadorDiscoResponse noEncontrado() {
        return new ResolucionIdentificadorDiscoResponse(false, null, null);
    }

    public static ResolucionIdentificadorDiscoResponse encontrado(
            DiscoResponse disco, IdentificadorDiscoResponse identificador) {
        return new ResolucionIdentificadorDiscoResponse(true, disco, identificador);
    }
}
