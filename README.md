# ParkLab — Estacionamiento Inteligente

Interfaz web del Grupo 03 para configurar y visualizar cuatro escenarios de concurrencia: básico y complejo, con y sin sincronización.

**Avance actual:** frontend en HTML, CSS y JavaScript. La interfaz reproduce un modelo didáctico en el navegador. Todavía no ejecuta los scripts Python ni se conecta a un backend.

## Requisitos

- Un navegador moderno: Edge, Chrome o Firefox.
- Visual Studio Code es opcional para editar o abrir con F5.
- No necesitas instalar Python, Node.js, paquetes npm ni una base de datos para usar esta interfaz.
- Google Fonts carga la tipografía si hay Internet. Sin conexión se utiliza una fuente de respaldo y la simulación local sigue funcionando.

## Preparar los archivos

Si recibiste un ZIP, haz clic derecho y selecciona **Extraer todo**. No abras el HTML desde dentro del archivo comprimido.

```text
estacionamiento-web/
├── README.md
└── dist/
    ├── index.html
    ├── styles.css
    ├── parking.css
    ├── engine.js
    ├── parking.js
    └── app.js
```

Mantén juntos los archivos de `dist`, incluidos `parking.js` y `parking.css` para el mapa animado.

## Opción 1: abrir directamente en el navegador

1. Entra en la carpeta `dist` descomprimida.
2. Haz doble clic en `index.html`.
3. Configura el escenario y pulsa **Iniciar simulación**.

No necesitas un servidor local.

## Opción 2: abrir desde Visual Studio Code con F5

1. Selecciona **Archivo > Abrir carpeta** y abre `estacionamiento-web`, la carpeta que contiene `dist`.
2. Crea una carpeta `.vscode` junto a `dist`.
3. Dentro crea `launch.json` con este contenido:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Abrir ParkLab",
      "type": "msedge",
      "request": "launch",
      "file": "${workspaceFolder}/dist/index.html"
    }
  ]
}
```

4. Guarda el archivo.
5. Ve a **Ejecutar y depurar**, selecciona **Abrir ParkLab** y pulsa **F5** o el botón de reproducción.
6. Microsoft Edge abrirá la página. Pulsa **Iniciar simulación** dentro de ella.

Esta configuración requiere Microsoft Edge instalado. Si abriste solamente `dist` como raíz de VS Code, utiliza `${workspaceFolder}/index.html` en el campo `file`. No ejecutes `app.js` o `engine.js` individualmente para abrir la interfaz.

## Cómo usar la interfaz

1. Selecciona una versión: básico sin sincronización, básico con mutex, complejo sin sincronización o complejo con mutex.
2. Configura entre **1 y 12 puestos** y entre **1 y 30 vehículos**.
3. Inicia la reproducción o pulsa **Avanzar un paso** para revisar cada operación.
4. Puedes pausar, continuar, ajustar la velocidad y activar o desactivar el resaltado de la sección crítica.
5. Sigue el mapa animado desde arriba. Los vehículos avanzan por el carril, ocupan un puesto y salen. Los que esperan aparecen en amarillo en la fila exterior. El mensaje debajo del mapa explica cada movimiento.
6. Revisa el registro: hilo, operación, estado anterior, resultado y estado posterior.
7. Al terminar, consulta el estado final y el resultado guardado para comparar ejecuciones.
8. Pulsa **Exportar CSV** para descargar los eventos registrados hasta ese momento.

Para cambiar los parámetros mediante los controles principales después de comenzar, pulsa **Reiniciar**. Con la reproducción detenida también puedes seleccionar otra versión mediante sus tarjetas; esta acción reinicia el escenario. El historial se conserva mientras la página esté abierta y se pierde al recargarla.

## Prueba sugerida para la sustentación

Pulsa **Probar 1 puesto y 2 vehículos** para cargar esos valores en la versión seleccionada. Usa **Avanzar un paso** para observar la fila o detenerte en el conflicto.

| Versión | Qué muestra el modelo |
| --- | --- |
| Básico sin sincronización | Ambos observan disponibilidad y entran; el contador llega a -1 y se registra sobrecupo. |
| Básico con mutex | Ingresa el primero. El segundo espera y entra cuando se libera el espacio. |
| Complejo sin sincronización | Ambos reciben P1; una asignación sobrescribe a la otra y se registra un error al validar una salida. |
| Complejo con mutex | P1 se asigna al primero y, tras su salida, al segundo. |

Los dos conflictos se muestran con vehículos superpuestos sobre el puesto resaltado. En el caso básico, el puesto es una representación visual del sobrecupo del contador. En el complejo, el carro naranja identifica la asignación vigente y el anterior se ve detrás. Si coinciden más de dos vehículos, el puesto muestra la cantidad y la lista de hilos conserva sus identificadores.

En estos escenarios el recurso termina libre. Ese estado final no descarta errores anteriores: revisa también las incidencias y la bitácora.

## Alcance y limitaciones

- Los resultados provienen de `engine.js`, no de una ejecución real de Python. No se crean hilos Python ni se usa un mutex del sistema operativo desde la interfaz.
- El modelo con mutex agrupa la validación y actualización como una operación indivisible.
- Sin sincronización se representa una intercalación posible: todos consultan antes de registrar sus ingresos. Esto permite demostrar el conflicto; no reproduce todas las secuencias posibles del programa Python.
- Con mutex, cuando se llena el estacionamiento los vehículos permanecen visibles en estado **En espera**. Al salir un vehículo, el siguiente de la cola entra automáticamente, en orden de llegada. Las variantes sin sincronización conservan su secuencia de demostración.
- En el modelo básico el mapa es ilustrativo; el recurso es un contador. En el complejo representa el diccionario de puestos y vehículos.
- Las incidencias cuentan sobrecupos, sobrescrituras y errores de salida.
- La velocidad cambia la reproducción visual; no mide el rendimiento de Python.
- El historial permanece solo durante la sesión. No hay almacenamiento en servidor.
- La comparación con paso de mensajes y la integración con los scripts Python están pendientes.

## Archivos

| Archivo | Función |
| --- | --- |
| `dist/index.html` | Estructura y controles de la página. |
| `dist/styles.css` | Apariencia y adaptación a distintos tamaños de pantalla. |
| `dist/parking.css` | Apariencia del mapa, los carriles y la fila exterior. |
| `dist/parking.js` | Ubicación y animación de vehículos, puestos y conflictos. |
| `dist/engine.js` | Generación de eventos del modelo didáctico. |
| `dist/app.js` | Reproducción, visualización, registro, comparación y exportación CSV. |

## Solución de problemas

**Aparece sin estilos:** extrae todo el ZIP y verifica que `styles.css` esté junto al HTML. No copies únicamente `index.html`.

**Los botones no responden:** comprueba que `app.js`, `engine.js` y `parking.js` estén junto al HTML, recarga la página y verifica los rangos de capacidad y vehículos.

**F5 no encuentra el archivo:** revisa qué carpeta abriste en VS Code y ajusta la ruta `file` como indica la opción 2.

**Los parámetros están bloqueados:** pulsa **Reiniciar** para cambiarlos.

## Verificación del avance

Se comprobó la sintaxis de JavaScript y se realizaron pruebas automatizadas del modelo y los controladores: cuatro versiones, estado final, reinicio y reproducción/pausa. La revisión visual desde el entorno de desarrollo no pudo completarse por restricciones de conexión.

Proyecto base: https://github.com/XACP2806/-Proyectos-Proyecto_Estacionamiento_Inteligente

## Video de demostración
https://drive.google.com/file/d/1FMljuigTRDZTp4Ms_33azNHYWf7e-hdP/view?usp=drive_link
