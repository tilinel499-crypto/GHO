# Despliegue de pruebas en Render

La aplicación se publica como un solo servicio HTTPS: Spring Boot sirve la interfaz React y la API desde el mismo origen. Render usa una base PostgreSQL separada y un disco persistente para evidencias y respaldos.

## Antes de subir el proyecto

1. Revisa los cambios con `git status` y `git diff --cached`. No subas archivos de entorno, certificados, respaldos ni datos reales.
2. La aplicación ya no define un usuario/contraseña genéricos de acceso en `application.properties`. El primer administrador se crea con una clave temporal de Render.

## Crear el repositorio privado en GitHub

1. En GitHub selecciona **New repository**, asígnale un nombre y marca **Private**. Créalo vacío, sin README ni licencia, porque el proyecto ya tiene esos archivos.
2. En la terminal, dentro de `C:\Residencia\plataforma-trazabilidad-hdo`, revisa cuidadosamente qué archivos están preparados antes de crear el primer commit. No uses `git add .` sin revisar el estado existente.
3. Conecta el remoto que GitHub muestra y publica la rama principal:

   ```powershell
   git remote add origin https://github.com/<tu-usuario>/<tu-repositorio>.git
   git branch -M main
   git push -u origin main
   ```

El repositorio privado controla quién ve el código; no hace privada la URL del servicio de Render.

## Crear los servicios en Render

1. En Render crea un **Blueprint** y conecta GitHub. Autoriza acceso únicamente al repositorio privado del sistema.
2. Selecciona el repositorio y la rama `main`. Render detectará `render.yaml`; revisa los servicios antes de aplicar.
3. Proporciona un valor secreto para `APP_SECURITY_BOOTSTRAP_KEY` cuando Render lo solicite. No lo guardes en Git ni lo compartas por chat.
4. Confirma los planes y cargos que muestre Render antes de crear los recursos. El disco persistente requiere un servicio de pago; la configuración solicita 1 GB para pruebas.
5. Espera el despliegue y verifica que la URL HTTPS responda en `/api/health` con `OK`.

La base PostgreSQL del Blueprint solo acepta conexiones internas de Render y usa PostgreSQL 16 para que las herramientas de respaldo del contenedor sean compatibles. El servicio crea las tablas al iniciar. Las evidencias y respaldos se guardan bajo el disco persistente configurado.

## Crear el administrador inicial

Después de que el servicio esté disponible, desde PowerShell ejecuta:

```powershell
.\backend\scripts\bootstrap-render-admin.ps1 `
  -BaseUrl "https://<tu-servicio>.onrender.com" `
  -Name "Nombre del administrador" `
  -Username "usuario-admin"
```

El script pide la clave temporal y una contraseña de administrador sin mostrarlas en la línea de comandos. Después de crear el usuario, elimina `APP_SECURITY_BOOTSTRAP_KEY` en **Render → Environment** y redepliega; el endpoint de bootstrap quedará deshabilitado. Luego inicia sesión en la URL de Render.

## Límites para la demostración

- La app usa autenticación para las APIs, pero el sitio de Render tiene una URL pública. Comparte el enlace solo con las personas que probarán el sistema y usa datos ficticios.
- La cámara requiere HTTPS; Render entrega HTTPS automáticamente.
- El disco empieza con 1 GB. Revisa su uso y amplíalo antes de guardar muchas evidencias o respaldos.
- No conectes el servicio de pruebas a la base de datos real de Atlacomulco ni migres datos reales hasta revisar permisos, respaldo y costos.
