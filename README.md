# Clean Code Book Practice

Repositorio de práctica basado en el libro **Clean Code** de Robert C. Martin. Cada capítulo del libro se trabaja como un ejercicio independiente en JavaScript (`.mjs`), con su propia implementación y batería de pruebas.

El objetivo es practicar los principios del código limpio mediante refactorizaciones guiadas: cada ejercicio parte de una implementación funcional pero con problemas de diseño (nombres poco claros, estado global oculto, funciones largas, mutación de entradas, etc.) y una suite de tests que define el contrato esperado.

## Estructura del repositorio

```text
.
├── EXERCISE_STRUCTURE.md   # Reglas y flujo de trabajo para crear/resolver ejercicios
├── chapter-01/
│   ├── exercise.mjs        # Implementación del ejercicio
│   └── test.mjs            # Pruebas con node:test y node:assert/strict
├── chapter-02/
│   └── ...
└── chapter-10/
    ├── exercise.mjs
    └── test.mjs
```

Cada `exercise.mjs` incluye un encabezado con:

- **Título** y tema del capítulo.
- **Idea**: principio de Clean Code que se practica.
- **Qué hacer**: checklist de objetivos a completar.
- **Contrato de API**: exports y comportamiento esperado por los tests.

## Capítulos

| Capítulo | Tema |
| --- | --- |
| 01 | Clean Code: coste de mantenimiento, responsabilidad y código legible |
| 02 | Nombres con significado: intención, dominio y consistencia |
| 03 | Funciones: pequeñas, de un solo propósito y un nivel de abstracción |
| 04 | Comentarios: explicar con código y conservar solo los que aportan valor |
| 05 | Formato: hacer visible la estructura del código |
| 06 | Objetos y estructuras de datos: ocultar datos tras comportamiento |
| 07 | Manejo de errores: excepciones con contexto y flujo normal limpio |
| 08 | Fronteras: aislar código de terceros detrás de un adaptador |
| 09 | Tests unitarios: código de producción determinista y fácil de testear |
| 10 | Clases: clases pequeñas, cohesivas y con una sola responsabilidad |

## Requisitos

- [Node.js](https://nodejs.org/) 18 o superior (se usa el runner `node:test` y módulos ESM `.mjs`).
- No hay dependencias externas ni `package.json`.

## Cómo ejecutar las pruebas

Ejecuta las pruebas de un capítulo concreto:

```bash
node --test chapter-01/test.mjs
```

O todas las pruebas del repositorio:

```bash
for chapter in chapter-*/; do node --test "${chapter}test.mjs"; done
```

## Flujo de trabajo

1. Lee el encabezado de `exercise.mjs` y `test.mjs` del capítulo.
2. Refactoriza `exercise.mjs` aplicando el principio del capítulo sin cambiar el contrato de los tests.
3. Marca los objetivos completados en el checklist (`[x]` o `OK`).
4. Verifica que todas las pruebas pasen.

### Resolver un ejercicio vs. crear uno nuevo

- Para **resolver** un ejercicio, refactoriza solo `exercise.mjs` del capítulo correspondiente y mantén `test.mjs` intacto.
- Para **crear un ejercicio nuevo**, sigue las reglas documentadas en [`EXERCISE_STRUCTURE.md`](./EXERCISE_STRUCTURE.md): un dominio nuevo, una implementación base con el problema de diseño del capítulo y tests que definan el objetivo.

## Estado actual

Los capítulos 1 al 10 tienen su implementación y pruebas. Las pruebas pasan en todos los capítulos excepto el **capítulo 5**, que actualmente tiene casos fallando (orden de resultados y no mutación de entradas). Los checklists de los capítulos 3 al 10 aún aparecen como pendientes aunque parte del trabajo ya esté resuelto.
