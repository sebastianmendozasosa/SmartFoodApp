-- ============================================================
--  SmartFood — Esquema SQL Relacional
--  Motor compatible: MySQL 8+ / MariaDB 10.6+ / PostgreSQL 14+
-- ============================================================

-- ------------------------------------------------------------
-- 1. USUARIOS
-- ------------------------------------------------------------
CREATE TABLE usuarios (
    id          INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
    username    VARCHAR(60)     NOT NULL UNIQUE,
    password    VARCHAR(255)    NOT NULL,   -- hash bcrypt en producción
    nombre      VARCHAR(120),
    activo      TINYINT(1)      NOT NULL DEFAULT 1,
    creado_en   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Seed de credenciales hardcodeadas (admin / root)
-- En producción almacenar solo el hash bcrypt, nunca texto plano
INSERT INTO usuarios (username, password, nombre) VALUES ('admin', 'root', 'Administrador');

-- ------------------------------------------------------------
-- 2. CATEGORÍAS DE ALIMENTOS
-- ------------------------------------------------------------
CREATE TABLE categorias (
    id      INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
    nombre  VARCHAR(80)     NOT NULL UNIQUE
);

INSERT INTO categorias (nombre) VALUES
    ('Lácteos'), ('Carnes'), ('Frutas'), ('Verduras'),
    ('Panadería'), ('Bebidas'), ('Abarrotes'), ('Congelados'), ('Otros');

-- ------------------------------------------------------------
-- 3. UNIDADES DE MEDIDA
-- ------------------------------------------------------------
CREATE TABLE unidades (
    id      INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
    nombre  VARCHAR(30)     NOT NULL UNIQUE,    -- kg, g, litro, ml, pieza, paquete
    tipo    ENUM('masa','volumen','unidad')  NOT NULL
);

INSERT INTO unidades (nombre, tipo) VALUES
    ('kg',      'masa'),
    ('g',       'masa'),
    ('litro',   'volumen'),
    ('ml',      'volumen'),
    ('pieza',   'unidad'),
    ('paquete', 'unidad');

-- ------------------------------------------------------------
-- 4. CATÁLOGO DE ALIMENTOS  (tabla maestra / CRUD de alimentos)
-- ------------------------------------------------------------
CREATE TABLE alimentos (
    id                  INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
    nombre              VARCHAR(120)    NOT NULL,
    categoria_id        INT UNSIGNED    NOT NULL,
    unidad_id           INT UNSIGNED    NOT NULL,
    dias_caducidad      SMALLINT        NOT NULL DEFAULT 7,   -- días estimados de vida útil
    activo              TINYINT(1)      NOT NULL DEFAULT 1,
    creado_en           DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP
                                        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_alimentos_categoria   FOREIGN KEY (categoria_id)  REFERENCES categorias (id),
    CONSTRAINT fk_alimentos_unidad      FOREIGN KEY (unidad_id)     REFERENCES unidades (id)
);

-- Seed con los alimentos demo del frontend
INSERT INTO alimentos (nombre, categoria_id, unidad_id, dias_caducidad) VALUES
    ('Leche entera',      1, 3, 5),   -- Lácteos / litro
    ('Pan blanco',        5, 6, 4),   -- Panadería / paquete
    ('Jitomate',          4, 1, 6),   -- Verduras / kg
    ('Lechuga',           4, 5, 4),   -- Verduras / pieza
    ('Huevo',             7, 5, 20),  -- Abarrotes / pieza
    ('Pechuga de pollo',  2, 1, 3),   -- Carnes / kg
    ('Arroz',             7, 1, 180); -- Abarrotes / kg

-- ------------------------------------------------------------
-- 5. UBICACIONES DE ALMACENAMIENTO
-- ------------------------------------------------------------
CREATE TABLE ubicaciones (
    id      INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
    nombre  VARCHAR(80)     NOT NULL UNIQUE
);

INSERT INTO ubicaciones (nombre) VALUES
    ('Refrigerador'), ('Congelador'), ('Alacena'), ('Bodega'), ('Cocina');

-- ------------------------------------------------------------
-- 6. INVENTARIO  (registros individuales por lote/compra)
-- ------------------------------------------------------------
CREATE TABLE inventario (
    id              INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
    alimento_id     INT UNSIGNED    NOT NULL,
    cantidad        DECIMAL(10,3)   NOT NULL,
    unidad_id       INT UNSIGNED    NOT NULL,
    fecha_compra    DATE            NOT NULL,
    fecha_caducidad DATE            NOT NULL,
    ubicacion_id    INT UNSIGNED    NOT NULL,
    estado          ENUM(
                        'Disponible',
                        'Consumido',
                        'Donado',
                        'Desechado',
                        'Caducado'
                    ) NOT NULL DEFAULT 'Disponible',
    origen          ENUM('Manual', 'Ticket IA') NOT NULL DEFAULT 'Manual',
    creado_en       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                             ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_inventario_alimento   FOREIGN KEY (alimento_id)   REFERENCES alimentos (id),
    CONSTRAINT fk_inventario_unidad     FOREIGN KEY (unidad_id)     REFERENCES unidades (id),
    CONSTRAINT fk_inventario_ubicacion  FOREIGN KEY (ubicacion_id)  REFERENCES ubicaciones (id)
);

-- Índices para consultas frecuentes (filtros de dashboard y alertas)
CREATE INDEX idx_inv_estado         ON inventario (estado);
CREATE INDEX idx_inv_caducidad      ON inventario (fecha_caducidad);
CREATE INDEX idx_inv_alimento       ON inventario (alimento_id);

-- ------------------------------------------------------------
-- 7. TICKETS  (imágenes de tickets procesadas con IA)
-- ------------------------------------------------------------
CREATE TABLE tickets (
    id              INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
    usuario_id      INT UNSIGNED    NOT NULL,
    imagen_path     VARCHAR(500),               -- ruta al archivo subido
    procesado_en    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado          ENUM('pendiente','procesado','error') NOT NULL DEFAULT 'pendiente',

    CONSTRAINT fk_tickets_usuario   FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
);

-- ------------------------------------------------------------
-- 8. PRODUCTOS DETECTADOS EN TICKET (resultado del análisis IA)
-- ------------------------------------------------------------
CREATE TABLE ticket_productos (
    id                      INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
    ticket_id               INT UNSIGNED    NOT NULL,
    nombre_detectado        VARCHAR(120)    NOT NULL,
    cantidad                DECIMAL(10,3),
    unidad                  VARCHAR(30),
    categoria_sugerida      VARCHAR(80),
    alimento_id             INT UNSIGNED    NULL,       -- NULL si no existe en catálogo
    caducidad_sugerida      DATE,
    confirmado              TINYINT(1)      NOT NULL DEFAULT 0,
    inventario_id           INT UNSIGNED    NULL,       -- referencia al registro creado

    CONSTRAINT fk_tp_ticket     FOREIGN KEY (ticket_id)     REFERENCES tickets (id)       ON DELETE CASCADE,
    CONSTRAINT fk_tp_alimento   FOREIGN KEY (alimento_id)   REFERENCES alimentos (id),
    CONSTRAINT fk_tp_inventario FOREIGN KEY (inventario_id) REFERENCES inventario (id)
);

-- ------------------------------------------------------------
-- 9. RECETAS GENERADAS POR IA  (historial de generaciones)
-- ------------------------------------------------------------
CREATE TABLE recetas_ia (
    id              INT UNSIGNED    AUTO_INCREMENT PRIMARY KEY,
    usuario_id      INT UNSIGNED    NOT NULL,
    prompt_enviado  TEXT            NOT NULL,
    respuesta_ia    LONGTEXT        NOT NULL,
    generado_en     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_recetas_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
);

-- ------------------------------------------------------------
-- VISTAS ÚTILES
-- ------------------------------------------------------------

-- Inventario con nombres legibles
CREATE OR REPLACE VIEW v_inventario AS
SELECT
    i.id,
    a.nombre                AS alimento,
    c.nombre                AS categoria,
    i.cantidad,
    u.nombre                AS unidad,
    i.fecha_compra,
    i.fecha_caducidad,
    DATEDIFF(i.fecha_caducidad, CURDATE()) AS dias_para_caducar,
    ub.nombre               AS ubicacion,
    i.estado,
    i.origen,
    i.creado_en
FROM inventario i
JOIN alimentos  a   ON a.id  = i.alimento_id
JOIN categorias c   ON c.id  = a.categoria_id
JOIN unidades   u   ON u.id  = i.unidad_id
JOIN ubicaciones ub ON ub.id = i.ubicacion_id;

-- Productos próximos a caducar (≤ 3 días)
CREATE OR REPLACE VIEW v_proximos_caducar AS
SELECT * FROM v_inventario
WHERE estado = 'Disponible'
  AND dias_para_caducar BETWEEN 0 AND 3
ORDER BY dias_para_caducar ASC;

-- Estadísticas por categoría
CREATE OR REPLACE VIEW v_stats_categoria AS
SELECT
    c.nombre    AS categoria,
    COUNT(*)    AS total_registros,
    SUM(CASE WHEN i.estado = 'Disponible' THEN 1 ELSE 0 END)   AS disponibles,
    SUM(CASE WHEN i.estado = 'Consumido'  THEN 1 ELSE 0 END)   AS consumidos,
    SUM(CASE WHEN i.estado = 'Caducado'   THEN 1 ELSE 0 END)   AS caducados,
    SUM(CASE WHEN i.estado = 'Donado'     THEN 1 ELSE 0 END)   AS donados
FROM inventario i
JOIN alimentos  a ON a.id = i.alimento_id
JOIN categorias c ON c.id = a.categoria_id
GROUP BY c.nombre;
