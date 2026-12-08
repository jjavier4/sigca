INSERT INTO "Usuarios" (
    "id", "email", "rfc", "numero_control",
    "nombre", "apellidoP", "apellidoM",
    "password", "rol", "activa"
)
VALUES (
    generar_usuario_id('PAJA850101'),    -- identificador = RFC sin homoclave
    'admin@example.com',
    'PAJA850101',
    NULL,
    'Admin',
    'Sistema',
    'Root',
    '$2b$10$GO4o44WD9UShVAZct4JOGeBrmDmO2mN3TG8zNOP7iK0e/V9AouNty',
    'COMITE',
    TRUE
);