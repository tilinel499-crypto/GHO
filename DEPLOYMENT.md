# Despliegue temporal de pruebas en Render Free

La aplicación se publica como un servicio HTTPS: Spring Boot sirve la interfaz React y la API desde el mismo origen. El Blueprint usa los planes gratuitos de Render Web Service y PostgreSQL. Está pensado solo para una demostración temporal con datos ficticios, no para producción.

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

## Crear los servicios gratuitos en Render

1. En Render crea un **Blueprint** y conecta GitHub. Autoriza acceso únicamente al repositorio privado del sistema.
2. Selecciona el repositorio y la rama `main`. Render detectará `render.yaml`; revisa los servicios antes de aplicar.
3. Proporciona un valor secreto para `APP_SECURITY_BOOTSTRAP_KEY` cuando Render lo solicite. No lo guardes en Git ni lo compartas por chat.
4. Antes de crear recursos, confirma que el servicio web y PostgreSQL indiquen **Free / US$0**. Este Blueprint no solicita disco persistente. Si Render muestra un plan de pago o un cargo que no esperabas, no confirmes la creación.
5. Espera el despliegue y verifica que la URL HTTPS responda en `/api/health` con `OK`.

La base PostgreSQL solo acepta conexiones internas de Render y usa PostgreSQL 16. El servicio crea las tablas al iniciar. En el plan gratuito los archivos de evidencia están en almacenamiento efímero y los respaldos de base de datos quedan deshabilitados; no hay disco persistente.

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
- El servicio web gratuito se duerme tras 15 minutos sin tráfico y puede tardar alrededor de un minuto en despertar.
- El sistema de archivos es efímero: los archivos de evidencia se pueden perder al dormir/reiniciar el servicio o al desplegar una actualización.
- La base gratuita tiene un límite de 1 GB, expira 30 días después de su creación y no cuenta con respaldos administrados. Render ofrece una ventana de 14 días para actualizar una base vencida antes de eliminarla.
- Los planes gratuitos tienen límites mensuales de ancho de banda y minutos de compilación. Revisa **Billing** antes y durante la prueba; si la cuenta tiene un método de pago, el uso excedente puede generar cargos. No agregues uno ni aceptes un plan de pago sin autorización.
- No subas evidencias importantes ni dependas de que los datos de prueba permanezcan disponibles. Exporta únicamente datos ficticios necesarios antes de terminar el periodo de prueba.
- No conectes el servicio de pruebas a la base de datos real de Atlacomulco ni migres datos reales hasta revisar permisos, respaldo y costos.
