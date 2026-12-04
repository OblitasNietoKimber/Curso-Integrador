CREATE TABLE actualizaciones_catalogo (
    version INTEGER PRIMARY KEY,
    aplicado BOOLEAN NOT NULL DEFAULT FALSE
);

INSERT INTO actualizaciones_catalogo (version) VALUES (1);
