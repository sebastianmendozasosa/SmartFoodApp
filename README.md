# SmartFood 🥦

## Instalación

```bash
npm install
```

## Configuración de base de datos

1. Edita el archivo **`.env`** con tus credenciales MySQL:

```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_password
DB_NAME=smartfood
```

2. Crea la base de datos y ejecuta el esquema:

```bash
mysql -u root -p -e "CREATE DATABASE smartfood CHARACTER SET utf8mb4;"
mysql -u root -p smartfood < sql/schema.sql
```

## Ejecutar

```bash
npm run dev    # desarrollo con nodemon
npm start      # producción
```

Abre http://localhost:3000 — credenciales: **admin / root**

## Estructura

```
smartfood/
├── .env                  ← TUS CREDENCIALES AQUÍ
├── server.js             ← Entry point Express
├── db.js                 ← Pool de conexión MySQL
├── routes/
│   ├── alimentos.js      ← CRUD /api/alimentos
│   ├── inventario.js     ← CRUD /api/inventario
│   └── recipes.js        ← POST /api/recipes/generate
├── views/login.html      ← Pantalla de login
├── public/               ← Frontend (sin cambios visuales)
└── sql/schema.sql        ← Esquema relacional completo
```
