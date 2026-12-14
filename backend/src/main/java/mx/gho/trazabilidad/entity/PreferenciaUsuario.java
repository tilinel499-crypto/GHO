package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

@Entity
@Table(name = "preferencias_usuario", uniqueConstraints = @UniqueConstraint(
		name = "uk_preferencia_usuario_tipo_clave", columnNames = {"usuario", "tipo", "clave"}))
public class PreferenciaUsuario {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 100)
	private String usuario;

	@Column(nullable = false, length = 30)
	private String tipo;

	@Column(nullable = false, length = 120)
	private String clave;

	@Column(nullable = false, columnDefinition = "text")
	private String valor;

	@Column(nullable = false)
	private LocalDateTime actualizado;

	public Long getId() { return id; }
	public String getUsuario() { return usuario; }
	public void setUsuario(String usuario) { this.usuario = usuario; }
	public String getTipo() { return tipo; }
	public void setTipo(String tipo) { this.tipo = tipo; }
	public String getClave() { return clave; }
	public void setClave(String clave) { this.clave = clave; }
	public String getValor() { return valor; }
	public void setValor(String valor) { this.valor = valor; }
	public LocalDateTime getActualizado() { return actualizado; }
	public void setActualizado(LocalDateTime actualizado) { this.actualizado = actualizado; }
}
