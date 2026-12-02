# Reglas de R8 para el build de release (isMinifyEnabled = true).
# Hilt, Room, Navigation, kotlinx.serialization y Firebase traen sus propias reglas (consumer rules).

# Trazas de errores legibles: se conservan números de línea; el mapping.txt de cada versión
# (app/build/outputs/mapping/release/) se sube a Play Console para descifrarlas.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# DTO de Firestore: toObject() y set() los leen y crean por reflexión (constructor sin
# argumentos, getters/setters y nombres de campo). Si R8 los renombra o quita, los campos
# llegan vacíos o se escriben con otros nombres.
-keepattributes Signature,*Annotation*
-keep class com.example.courtgate.framework.remote.** { *; }
