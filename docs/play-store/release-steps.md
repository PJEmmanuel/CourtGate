# Pasos para publicar CourtGate (los que hace el desarrollador)

Lo que ya está en el repo: applicationId `io.github.pjemmanuel.courtgate`, targetSdk 36, release
con R8, firma leída de `keystore.properties`, reglas de Firestore desplegadas, política de
privacidad (`docs/privacy-policy.md`) y textos de Play (`docs/play-store/`).

## 1. Keystore de subida

Play App Signing guarda la clave con la que se firma la app que reciben los usuarios; tú solo
firmas con una **clave de subida**. Si pierdes la de subida, se puede restablecer desde Play
Console; aun así, guárdala bien.

1. Crea la keystore **fuera del repo** (PowerShell; `keytool` viene con el JDK). Te pedirá las
   contraseñas y tus datos:

   ```powershell
   & "C:\Program Files\Java\jdk-23\bin\keytool.exe" -genkeypair -v -keystore "$HOME\keys\courtgate-upload.jks" -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Guarda las contraseñas en tu gestor de contraseñas, y una copia de la `.jks` fuera del
   ordenador (por ejemplo, en el mismo gestor).
3. Copia `keystore.properties.example` como `keystore.properties` en la raíz del proyecto y
   rellénalo (`storeFile` con la ruta completa de la `.jks`). git lo ignora.
4. Genera el AAB firmado:

   ```powershell
   $env:JAVA_HOME = "C:\Program Files\Java\jdk-23"; .\gradlew.bat :app:bundleRelease
   ```

   Sale en `app/build/outputs/bundle/release/app-release.aab`. Guarda junto a cada versión el
   `app/build/outputs/mapping/release/mapping.txt` (Play lo usa para leer las trazas de errores).
5. Cada versión nueva que subas necesita un `versionCode` mayor en `app/build.gradle.kts`.

## 1b. Restricción de la clave de API (si no, no se puede iniciar sesión)

La clave que usa la app (la primera de `google-services.json`) está limitada a apps Android
concretas: paquete + huella SHA-1 del certificado. Si falta una combinación, Firebase Auth responde
`Permission denied on the service`.

Google Cloud Console → proyecto `courtgate-61729` → APIs y servicios → Credenciales → la clave
Android → Restricciones de aplicaciones → añade `io.github.pjemmanuel.courtgate` con cada SHA-1
con el que se firme la app:

- **Debug** (Android Studio y emulador):

  ```powershell
  & "C:\Program Files\Java\jdk-23\bin\keytool.exe" -list -v -keystore "$HOME\.android\debug.keystore" -alias androiddebugkey -storepass android
  ```

- **Subida** (el AAB o APK que firmas tú): el mismo comando con tu `.jks` y el alias `upload`.
- **Firma de apps de Play** (lo que instalan los testers y usuarios): Play Console → Prueba y
  publicación → Integridad de la app → Firma de apps, "Huella digital del certificado SHA-1".

Cuando ya no uses `com.example.courtgate`, puedes quitarla de la lista.

## 2. Política de privacidad (GitHub Pages)

1. Rellena en `docs/privacy-policy.md` los huecos entre corchetes: fecha, tu nombre y un email de
   contacto (mejor uno creado para la app que el personal).
2. Cuando la rama llegue a `main`: GitHub → Settings → Pages → Source "Deploy from a branch",
   rama `main`, carpeta `/docs`.
3. La política quedará en `https://pjemmanuel.github.io/CourtGate/privacy-policy`. Ábrela y
   comprueba que carga antes de ponerla en Play Console. El repo tiene que ser público (o tener
   un plan que permita Pages en repos privados).

## 3. Play Console

1. Crear la app: nombre, idioma por defecto español, app gratuita.
2. **Configuración de la app** (panel "Configura tu app"):
   - Política de privacidad: la URL de GitHub Pages.
   - Acceso a la app: crea una cuenta de prueba de CourtGate para los revisores de Google y da su
     email y contraseña.
   - Anuncios: no.
   - Clasificación de contenido: cuestionario.
   - Público objetivo: mayores de 13 (o de 18).
   - Seguridad de los datos: respuestas en `docs/play-store/data-safety.md`.
   - Eliminación de la cuenta: la URL de la política (sección "Cómo borrar tu cuenta").
3. **Ficha de la tienda**: textos de `docs/play-store/listing.md`, icono, gráfico destacado y
   capturas.
4. **Prueba cerrada** (si la cuenta de desarrollador es personal y se creó después del
   13-11-2023): sube el AAB a un canal de prueba cerrada, añade al menos **12 testers** por
   email o con un Grupo de Google, y que sigan apuntados **14 días seguidos**. Después se puede
   pedir acceso a producción.
5. **Producción**: con el acceso concedido, promueve la versión probada.

## Probar el build de release sin tocar Firebase real

El build `releaseEmulator` lleva el mismo R8 que `release`, pero se conecta a los emuladores de
Firebase del PC (`10.0.2.2`) y se firma con la clave de debug. Instala con el mismo
`applicationId`, así que sustituye a la versión de release que haya en el emulador.

```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-23"; npx -y firebase-tools@latest emulators:start --only auth,firestore --project courtgate-61729
```

```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-23"; .\gradlew.bat :app:installReleaseEmulator
```

Los emuladores arrancan vacíos: crea las pistas (`courts`) y `settings/schedules` y un usuario de
prueba (contraseña con mayúscula y número). Los datos desaparecen al pararlos.
