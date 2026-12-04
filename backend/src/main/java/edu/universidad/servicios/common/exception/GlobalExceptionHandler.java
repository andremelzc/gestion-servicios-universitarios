package edu.universidad.servicios.common.exception;

import java.net.URI;
import java.sql.SQLException;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.web.server.ResponseStatusException;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail handleIllegalArgumentException(
        IllegalArgumentException ex
    ) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            ex.getMessage()
        );
        pd.setTitle("Petición inválida");
        pd.setType(URI.create("https://api.servicios.edu/errors/bad-request"));
        addCommonProperties(pd);
        return pd;
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ProblemDetail handleInvalidRequestParameter(
        MethodArgumentTypeMismatchException ex
    ) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "Formato inválido para el parámetro '" + ex.getName() + "'."
        );
        pd.setTitle("Petición inválida");
        pd.setType(URI.create("https://api.servicios.edu/errors/bad-request"));
        addCommonProperties(pd);
        return pd;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleValidationExceptions(
        MethodArgumentNotValidException ex
    ) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "Existen errores de validación en la solicitud."
        );
        pd.setTitle("Error de validación");
        pd.setType(
            URI.create("https://api.servicios.edu/errors/validation-error")
        );

        Map<String, String> errors = new HashMap<>();
        ex.getBindingResult()
            .getAllErrors()
            .forEach(error -> {
                String fieldName =
                    error instanceof FieldError fe
                        ? fe.getField()
                        : error.getObjectName();
                String errorMessage = error.getDefaultMessage();
                errors.put(fieldName, errorMessage);
            });
        pd.setProperty("errores", errors);
        addCommonProperties(pd);
        return pd;
    }

    @ExceptionHandler(AuthenticationException.class)
    public ProblemDetail handleAuthenticationException(
        AuthenticationException ex
    ) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.UNAUTHORIZED,
            "No está autenticado o sus credenciales son inválidas."
        );
        pd.setTitle("No Autenticado");
        pd.setType(URI.create("https://api.servicios.edu/errors/unauthorized"));
        addCommonProperties(pd);
        return pd;
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ProblemDetail handleAccessDeniedException(AccessDeniedException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.FORBIDDEN,
            "No tiene permisos suficientes para realizar esta acción."
        );
        pd.setTitle("Acceso Denegado");
        pd.setType(URI.create("https://api.servicios.edu/errors/forbidden"));
        addCommonProperties(pd);
        return pd;
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ProblemDetail handleNoResourceFound(NoResourceFoundException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.NOT_FOUND,
            "El recurso solicitado no existe."
        );
        pd.setTitle("Recurso no encontrado");
        pd.setType(URI.create("https://api.servicios.edu/errors/not-found"));
        addCommonProperties(pd);
        return pd;
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ProblemDetail handleMethodNotSupported(
        HttpRequestMethodNotSupportedException ex
    ) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.METHOD_NOT_ALLOWED,
            "El método " + ex.getMethod() + " no está permitido en este recurso."
        );
        pd.setTitle("Método no permitido");
        pd.setType(URI.create("https://api.servicios.edu/errors/method-not-allowed"));
        addCommonProperties(pd);
        return pd;
    }

    @ExceptionHandler(edu.universidad.servicios.auth.sesion.SesionActivaException.class)
    public ProblemDetail handleSesionActiva(
        edu.universidad.servicios.auth.sesion.SesionActivaException ex
    ) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.CONFLICT,
            edu.universidad.servicios.auth.security.CodigosSesion.detalleActiva(
                ex.getInicioSesion(), ex.getNavegador()
            )
        );
        pd.setTitle("Sesión activa");
        pd.setType(URI.create("https://api.servicios.edu/errors/sesion-activa"));
        pd.setProperty(
            "codigo",
            edu.universidad.servicios.auth.security.CodigosSesion.ACTIVA
        );
        pd.setProperty("inicioSesion", ex.getInicioSesion().toString());
        pd.setProperty("navegador", ex.getNavegador());
        addCommonProperties(pd);
        return pd;
    }

    @ExceptionHandler(RecursoEnConflictoException.class)
    public ProblemDetail handleConflictoException(
        RecursoEnConflictoException ex
    ) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.CONFLICT,
            ex.getMessage()
        );
        pd.setTitle("Recurso en conflicto");
        pd.setType(URI.create("https://api.servicios.edu/errors/conflict"));
        addCommonProperties(pd);
        return pd;
    }

    @ExceptionHandler(
        edu.universidad.servicios.auth.exception.PasswordActualIncorrectaException.class
    )
    public ProblemDetail handlePasswordActualIncorrecta(
        edu.universidad.servicios.auth.exception.PasswordActualIncorrectaException ex
    ) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "La contraseña actual es incorrecta"
        );
        pd.setTitle("Error de validación");
        pd.setType(
            URI.create("https://api.servicios.edu/errors/validation-error")
        );
        pd.setProperty("errores", Map.of("passwordActual", ex.getMessage()));
        addCommonProperties(pd);
        return pd;
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ProblemDetail handleResponseStatusException(
        ResponseStatusException ex
    ) {
        if (ex.getStatusCode().is5xxServerError()) {
            return handleGlobalException(ex);
        }
        HttpStatus status = HttpStatus.valueOf(ex.getStatusCode().value());
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            status,
            ex.getReason()
        );
        pd.setTitle(status.getReasonPhrase());
        pd.setType(
            URI.create("https://api.servicios.edu/errors/" + status.value())
        );
        addCommonProperties(pd);
        return pd;
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ProblemDetail handleDataIntegrityViolation(
        DataIntegrityViolationException ex
    ) {
        for (Throwable cause = ex; cause != null; cause = cause.getCause()) {
            if (
                cause instanceof SQLException sql &&
                sql.getErrorCode() == 1062 &&
                sql.getMessage() != null
            ) {
                String message = sql.getMessage();
                String detail = null;
                if (
                    message.contains("'uq_areas_nombre'") ||
                    message.contains(".uq_areas_nombre'")
                ) {
                    detail = "Ya existe un área con ese nombre";
                } else if (
                    message.contains("'uq_categorias_nombre'") ||
                    message.contains(".uq_categorias_nombre'")
                ) {
                    detail = "Ya existe una categoría con ese nombre";
                } else if (
                    message.contains("'uq_prioridades_nivel'") ||
                    message.contains(".uq_prioridades_nivel'")
                ) {
                    detail = "Ya existe una prioridad con ese nivel";
                }
                if (detail != null) {
                    return handleResponseStatusException(
                        new ResponseStatusException(HttpStatus.CONFLICT, detail)
                    );
                }
            }
        }
        return handleGlobalException(ex);
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail handleGlobalException(Exception ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.INTERNAL_SERVER_ERROR,
            "Ha ocurrido un error inesperado en el servidor."
        );
        pd.setTitle("Error Interno");
        pd.setType(
            URI.create("https://api.servicios.edu/errors/internal-server-error")
        );
        addCommonProperties(pd);

        Object traceId =
            pd.getProperties() != null
                ? pd.getProperties().get("traceId")
                : null;
        log.error(
            "Excepción no controlada [traceId={}]: {}",
            traceId,
            ex.getMessage(),
            ex
        );
        return pd;
    }

    private void addCommonProperties(ProblemDetail pd) {
        pd.setProperty("timestamp", Instant.now());
        String traceId = MDC.get("traceId");
        if (traceId == null || traceId.isBlank()) {
            traceId = UUID.randomUUID().toString().replace("-", "");
        }
        pd.setProperty("traceId", traceId);
    }
}
