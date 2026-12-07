-- S7: administración centralizada de actividades sin eliminar historial.
SET @n=(SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='actividades_aula' AND column_name='estado');
SET @ddl=IF(@n=0,"ALTER TABLE actividades_aula ADD COLUMN estado ENUM('DISPONIBLE','CANCELADA') NOT NULL DEFAULT 'DISPONIBLE' AFTER id_educadora",'SELECT 1');
PREPARE s FROM @ddl; EXECUTE s; DEALLOCATE PREPARE s;

-- La edición reemplaza participantes; el usuario de aplicación necesita este DELETE puntual.
GRANT DELETE ON participaciones_actividad TO 'guarderia_app'@'%';

SET @n=(SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='actividades_aula' AND index_name='idx_actividades_aula_grupo_fecha_estado');
SET @ddl=IF(@n=0,'CREATE INDEX idx_actividades_aula_grupo_fecha_estado ON actividades_aula(id_grupo,fecha,estado)','SELECT 1');
PREPARE s FROM @ddl; EXECUTE s; DEALLOCATE PREPARE s;

INSERT INTO auditoria_eventos(id_usuario,entidad,entidad_id,accion,detalle)
SELECT NULL,'migraciones',15,'APLICAR',JSON_OBJECT('archivo','015_actividades_administradas.sql')
WHERE NOT EXISTS (SELECT 1 FROM auditoria_eventos WHERE entidad='migraciones' AND entidad_id=15 AND accion='APLICAR');
