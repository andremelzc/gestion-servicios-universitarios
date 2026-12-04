package edu.universidad.servicios.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class LoginRequest {

    @NotBlank(message = "El correo es obligatorio")
    @Email(message = "Debe ser un correo electrónico válido")
    private String correo;

    @NotBlank(message = "La contraseña es obligatoria")
    private String password;

    /** Identificador del navegador (opcional, 8-64 caracteres). Sin él se trata como dispositivo nuevo. */
    @Size(min = 8, max = 64, message = "El identificador de dispositivo debe tener entre 8 y 64 caracteres")
    private String idDispositivo;

    public LoginRequest(String correo, String password) {
        this.correo = correo;
        this.password = password;
    }
}
