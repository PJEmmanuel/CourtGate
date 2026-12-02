# Formulario "Seguridad de los datos" (Play Console)

Respuestas para CourtGate v1.0, según lo que hace la app en la rama `feature/phase4-release`:
Firebase Authentication (email y contraseña) y Cloud Firestore; **sin** Firebase Analytics.
Fuente de lo que recoge cada SDK de Firebase:
<https://firebase.google.com/docs/android/play-data-disclosure>

Si se añade un SDK (Crashlytics, Analytics, notificaciones…), hay que revisar este formulario.

## Recogida y seguridad

| Pregunta | Respuesta |
|---|---|
| ¿Tu app recoge o comparte alguno de los tipos de datos de usuario obligatorios? | **Sí** |
| ¿Todos los datos de usuario se cifran en tránsito? | **Sí** (Firebase usa HTTPS) |
| ¿Ofreces una forma de que los usuarios soliciten que se eliminen sus datos? | **Sí**: en la app (Ajustes → Borrar cuenta) y por email (URL de la política de privacidad, sección "Cómo borrar tu cuenta") |

## Tipos de datos

Ninguno se **comparte** (Play no cuenta como compartir lo que trata un proveedor de servicios, como
Google/Firebase, en nombre del desarrollador). Ninguno es efímero.

| Categoría → tipo | ¿Recogido? | ¿Obligatorio u opcional? | Fines |
|---|---|---|---|
| Información personal → **Dirección de correo electrónico** | Sí | Obligatorio | Funciones de la app, Gestión de la cuenta |
| Información personal → **ID de usuario** (UID de Firebase Auth) | Sí | Obligatorio | Funciones de la app, Gestión de la cuenta |
| Actividad en la app → **Otras acciones** (reservas: pista, día, hora) | Sí | Obligatorio para reservar | Funciones de la app |

No se declaran:

- **Resultados de partidos**: se quedan en el dispositivo y no se envían a ningún servidor; Play
  no considera "recogidos" los datos que solo se tratan en el dispositivo.
- **Contraseña**: la trata Firebase Authentication solo para autenticar; la app no la guarda.
- **IP y datos del dispositivo** que Firebase recibe en cada petición: Play no tiene un tipo
  "dirección IP"; solo habría que declararla como ubicación si se usara para obtener la
  ubicación, y no es el caso. El "Firebase user agent" (modelo, versión de Android, versiones de
  los SDK) no está ligado a un usuario ni a un dispositivo.
- **ID de dispositivo**: sin Analytics, la app ya no incluye Firebase Installations (comprobado
  con `gradlew :app:dependencies`), así que no hay identificador de instalación.

## Otras secciones de Play Console relacionadas

- **Eliminación de la cuenta**: Play pide una URL donde se pueda pedir el borrado sin la app.
  Sirve la de la política de privacidad (sección "Cómo borrar tu cuenta y tus datos").
- **Acceso a la app**: la app necesita iniciar sesión. Crea una cuenta de prueba para la revisión
  de Google y pon su email y contraseña en "Acceso a la app → Todas o algunas funciones están
  restringidas".
- **Anuncios**: No.
