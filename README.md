# SIGI-FCEAC - Sistema Integrado de Indicadores (versión 1.0)

Universidad de Cartagena · Facultad de Ciencias Económicas
Proyecto de Gestión de Proyectos Informáticos

## Cómo ejecutarlo
Abra `index.html` en un navegador actual (Chrome, Edge, Firefox o Safari). No requiere instalación ni conexión, salvo para cargar la tipografía.
Alternativa con servidor local: `python3 -m http.server 8000` dentro de esta carpeta y abrir http://localhost:8000.

## Usuarios (contraseña de todos: udc2026)
- admin: Administrador.
- decano: Decano de la Facultad.
- dir.eco, dir.con, dir.emp, dir.ind: directores de Economía, Contaduría Pública, Administración de Empresas y Administración Industrial.
- doc.eco1, doc.eco2, doc.con1, doc.con2, doc.emp1, doc.emp2, doc.ind1, doc.ind2: docentes de cada programa.

## Estructura
- index.html: estructura de la página y login.
- css/styles.css: estilos; el color de cada perfil está en las reglas `body[data-role=...]`.
- js/data.js: 4 programas, 39 indicadores del Plan de Desarrollo y el resultado real del Listado Maestro.
- js/app.js: lógica (roles `ROLES` y `USERS`, permisos `canEditInd`, cálculo, vistas, auditoría).

Los cambios se guardan en el navegador (localStorage, clave `sigi-fceac-v2`). Para reiniciar los datos, borre los datos del sitio.
