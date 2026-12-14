INSERT INTO roles (nombre)
VALUES
    ('Auxiliar'),
    ('Coordinador'),
    ('Jefe'),
    ('Gerente')
ON CONFLICT (nombre) DO NOTHING;
